import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AI_ALONE, AI_BUDGET, aiPrompt, checkReading, compareWithRules, readWithAi, withAi, type AiReader, type AiReading, type AiWork } from '../src/core/identify/ai';
import type { Source } from '../src/core/identify/clues';
import { heardNames, soundLikeness, soundOf } from '../src/core/identify/phonetic';
import { AUTO, levelOf, type Match } from '../src/core/identify/score';
import { summary } from './helpers';

const NOS = summary(1, 'Nós', { originalTitle: 'Us', year: 2019 });
const CORRA = summary(2, 'Corra!', { originalTitle: 'Get Out', year: 2017 });
const NOSFERATU = summary(3, 'Nosferatu', { year: 2024 });
const tmdb = { search: async (q: string) => [NOS, CORRA, NOSFERATU].filter((t) => [t.title, t.originalTitle].some((n) => n.toLowerCase().includes(q.toLowerCase().replace('!', '')))) };
const speech = (text: string): Source[] => [{ kind: 'speech', text }];
const work = (title: string, extra: Partial<AiWork> = {}): AiWork => ({ title, quote: '', role: 'recommended', kind: 'movie', year: '', people: [], ...extra });
const reading = (works: AiWork[], extra: Partial<AiReading> = {}): AiReading => ({ works, isList: false, plotGuess: '', ...extra });
const match = (title: Match['title'], confidence: number, extra: Partial<Match> = {}): Match => ({ title, confidence, level: levelOf(confidence), clue: title.title, incidental: false, reasons: [], via: 'title', ...extra });
const fake = (answer: AiReading | Error, status: Awaited<ReturnType<AiReader['status']>> = 'available') => {
  const prompts: string[] = [];
  const ai: AiReader = { status: async () => status, read: async (_, p) => { prompts.push(p); if (answer instanceof Error) throw answer; return answer; } };
  return { ai, prompts };
};

const EXAMPLE = speech('Se você gostou de Corra!, precisa assistir a esse filme. O nome é Nós.');

test('IA: separa a recomendação da comparação', async () => {
  const v = await checkReading(reading([work('Nós'), work('Corra!', { role: 'compared' })]), EXAMPLE, tmdb);
  assert.deepEqual(v.works.map((w) => [w.match.title, w.role]), [['Nós', 'recommended'], ['Corra!', 'compared']]);
  const next = withAi([match(CORRA, 0.9), match(NOS, 0.8)], v);
  assert.equal(next.filter((m) => !m.incidental)[0]!.title.title, 'Nós');
  assert.equal(next.find((m) => m.title.title === 'Corra!')!.incidental, true);
});

test('IA: nome que não está no Reel, ou que o TMDB não conhece, é descartado', async () => {
  const v = await checkReading(reading([work('Nosferatu'), work('Esse Filme')]), EXAMPLE, tmdb);
  assert.deepEqual(v.works, []);
  assert.deepEqual(v.rejected, [{ title: 'Nosferatu', why: 'not-in-reel' }, { title: 'Esse Filme', why: 'not-in-tmdb' }]);
});

test('IA: aceita o nome corrigido quando a transcrição o escreveu errado', async () => {
  const v = await checkReading(reading([work('Nosferatu')]), speech('hoje eu vi no esferato no cinema'), tmdb);
  assert.deepEqual(v.works.map((w) => w.match.title), ['Nosferatu']);
});

test('IA: sozinha nunca salva, nem pela história nem pelo nome', async () => {
  const plot = await checkReading(reading([], { plotGuess: 'Nosferatu' }), speech('um vampiro chega de navio'), tmdb);
  assert.equal(plot.works[0]!.basis, 'plot');
  for (const m of withAi([], plot)) assert.ok(m.confidence < 0.6);
  const named = await checkReading(reading([work('Nós')]), EXAMPLE, tmdb);
  assert.ok(AI_ALONE < AUTO);
  assert.ok(withAi([], named).every((m) => m.level !== 'high'));
});

test('IA: discordar das regras tira a certeza; concordar ajuda pouco', async () => {
  const v = await checkReading(reading([work('Nós')]), EXAMPLE, tmdb);
  assert.equal(compareWithRules([match(CORRA, 0.95)], v), 'conflict');
  assert.ok(withAi([match(CORRA, 0.95)], v).every((m) => m.level !== 'high'));
  assert.equal(compareWithRules([match(NOS, 0.7)], v), 'agree');
  assert.notEqual(withAi([match(NOS, 0.7)], v)[0]!.level, 'high');
  assert.equal(withAi([match(NOS, 0.82)], v)[0]!.level, 'high');
});

test('IA: aparelho sem suporte, erro ou demora não quebram nada', async () => {
  for (const status of ['old-system', 'not-eligible', 'turned-off', 'not-ready', 'no-portuguese', 'unavailable'] as const) {
    const { ai, prompts } = fake(reading([]), status);
    assert.deepEqual(await readWithAi(EXAMPLE, ai, tmdb, () => 0), { verdict: null, error: status, ms: 0 });
    assert.equal(prompts.length, 0);
  }
  assert.match((await readWithAi(EXAMPLE, fake(new Error('refusal: x')).ai, tmdb)).error!, /^refusal/);
  assert.equal((await readWithAi([], fake(reading([])).ai, tmdb)).error, 'sem pistas');
});

test('IA: texto grande demais é tentado de novo com a metade', async () => {
  const long = speech(`${'palavra solta aqui. '.repeat(900)} O nome do filme é Nós.`);
  const { ai, prompts } = fake(new Error('context: limite'));
  assert.match((await readWithAi(long, ai, tmdb)).error!, /^context/);
  assert.equal(prompts.length, 2);
  assert.ok(prompts[0]!.length <= AI_BUDGET + 200 && prompts[1]!.length <= AI_BUDGET / 2 + 200);
  assert.ok(prompts.every((p) => p.includes('O nome do filme é Nós')), 'a frase com o nome fica');
});

test('IA: só as pistas do Reel vão no pedido', () => {
  const p = aiPrompt([{ kind: 'text', text: 'legenda' }, { kind: 'speech', text: 'fala' }]);
  assert.equal(p, 'PISTAS\n[LEGENDA]\nlegenda\n\n[FALA]\nfala');
});

test('som: reconhece nomes partidos pela transcrição', () => {
  assert.ok(soundLikeness(soundOf('no esferato'), soundOf('Nosferatu')) >= 0.8);
  assert.deepEqual(heardNames('ontem eu vi no esferato e gostei', ['Nosferatu', 'Parasita', 'O Predestinado']).map((h) => [h.name, h.heard]), [['Nosferatu', 'no esferato']]);
});

test('som: conversa comum e nomes curtos não viram título', () => {
  assert.deepEqual(heardNames('hoje eu fiz um bolo de cenoura com cobertura e chamei a família para comer', ['Nosferatu', 'Nós', 'Parasita', 'Interestelar', 'O Poderoso Chefão']), []);
});
