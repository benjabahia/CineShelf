import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanScreenText, readClues } from '../src/core/identify/clues';
import { identify } from '../src/core/identify/identify';
import { applyCorrections, contextOverlap, type Correction } from '../src/core/identify/learning';
import { AUTO, scoreTitle } from '../src/core/identify/score';
import { cleanTranscript } from '../src/core/identify/transcript';
import type { TitleSummary } from '../src/core/types';
import { mockPopular, mockTmdb } from './catalog';
import { CORPUS, HOLDOUT, TRANSCRIPTS } from './corpus';

const tmdb = mockTmdb();
const popular = mockPopular(tmdb);
const read = async (text: string, corrections: Correction[] = []) =>
  identify([{ kind: 'text', text }], tmdb, { popular: await popular, corrections });

for (const c of [...CORPUS, ...HOLDOUT, ...TRANSCRIPTS]) {
  test(`identifica: ${c.name}`, async () => {
    const r = await identify([{ kind: c.kind ?? 'text', text: c.text }, ...(c.also ? [c.also] : [])], tmdb, { popular: await popular });
    assert.equal(r.kind, c.want, JSON.stringify(r.matches.map((m) => [m.title.title, m.confidence, m.incidental])));
    if (c.want === 'list') {
      const found = r.matches.filter((m) => !m.incidental).map((m) => m.title.tmdbId);
      assert.deepEqual([...found].sort(), [...c.ids!].sort());
    } else if (c.ids) assert.equal(r.matches[0]!.title.tmdbId, c.ids[0]);
  });
}

test('texto vazio não consulta o TMDB', async () => {
  const silent = mockTmdb(() => assert.fail('não deveria consultar'));
  assert.deepEqual(await identify([], silent), { kind: 'none', complete: false, matches: [], suggestedQuery: '' });
});

test('o número de consultas ao TMDB é limitado, mesmo com texto longo', async () => {
  let calls = 0;
  const counted = mockTmdb(() => calls++);
  const long = CORPUS.map((c) => c.text).join('\n');
  await identify([{ kind: 'text', text: long }], counted, { popular: await popular });
  assert.ok(calls <= 60, `${calls} consultas`);
});

test('"do" no lugar de "de", como se fala, ainda acha o título; outro nome parecido não serve', async () => {
  const said = (text: string) => identify([{ kind: 'speech', text }], tmdb, {});
  for (const name of ['em nome do outro', 'em nome da outro', 'em nome de outro']) {
    const r = await said(`Gente, que filme. Ele se chama ${name}, está na Netflix.`);
    assert.deepEqual([r.kind, r.matches[0]?.title.tmdbId], ['auto', 1623160], name);
  }
  assert.notEqual((await said('Ele se chama em nome do pai, está na Netflix.')).kind, 'auto');
});

test('lançamento ainda sem votos pode entrar sozinho; título antigo sem votos, não', async () => {
  const film = await get(1623160);
  const clue = { text: 'em nome do outro', year: null, mediaType: null, strength: 0.9, sources: ['speech' as const], incidental: false };
  const score = (year: number) => scoreTitle(clue, { ...film, voteCount: 3, year }, 'movie');
  assert.ok(score(new Date().getFullYear()) >= AUTO);
  assert.ok(score(1990) < AUTO);
});

test('temporada e episódio são lidos e não atrapalham o nome', async () => {
  const clues = readClues([{ kind: 'text', text: 'Série: Dark T2 E5' }]);
  assert.deepEqual([clues.season, clues.episode, clues.mediaType], [2, 5, 'tv']);
  assert.equal((await read('Série: Dark T2 E5')).matches[0]?.title.tmdbId, 70523);
});

test('print perde os rótulos do Instagram e mantém a legenda', () => {
  assert.equal(cleanScreenText('21:47\nReels\ncinefilo.br\nSeguir\n12,4 mil\nFilme: Matrix\nFilme: Matrix\nCurtir'), 'Filme: Matrix');
});

test('transcrição perde marcas de som e frases inventadas', () => {
  assert.equal(cleanTranscript(' [Música] ♪ Legendas pela comunidade Amara.org'), '');
  assert.equal(cleanTranscript('Obrigado por assistir!'), '');
  assert.equal(cleanTranscript('Veja o filme Matrix. Veja o filme Matrix. [risos] É ótimo.'), 'Veja o filme Matrix. É ótimo.');
});

const get = async (id: number): Promise<TitleSummary> => (await tmdb.discover('movie', {})).find((t) => t.tmdbId === id)!;
const correction = async (linkId: string, text: string, right: number, extra: Partial<Correction> = {}): Promise<Correction> => ({
  id: linkId, linkId, text, kind: 'missed', wrongKey: null, wrongTitle: null, right: await get(right), createdAt: 1, ...extra,
});

test('uma correção vira sugestão; duas, de Reels diferentes, permitem salvar', async () => {
  const text = 'Aquele astronauta esquecido plantando batatas vermelhas sozinho #batatas';
  const one = await correction('a', 'O astronauta esquecido plantando batatas vermelhas #batatas', 286217);
  const two = await correction('b', 'astronauta sozinho plantando batatas vermelhas #batatas', 286217);
  assert.notEqual((await read(text)).kind, 'auto');
  const once = await read(text, [one]);
  assert.equal(once.kind, 'review');
  assert.equal(once.matches[0]!.title.tmdbId, 286217);
  assert.ok(once.matches[0]!.confidence < AUTO);
  assert.equal((await read(text, [one, two])).kind, 'auto');
  assert.equal((await read(text, [one, { ...two, linkId: 'a' }])).kind, 'review', 'o mesmo Reel não conta duas vezes');
});

test('correção não contamina textos de outro contexto', async () => {
  const c = await correction('a', 'Origem explicada: quem sonha dentro de outro sonho profundo', 77, { kind: 'wrong', wrongKey: 'movie:27205', wrongTitle: 'A Origem' });
  assert.equal(contextOverlap('Filme: A Origem', c.text), 0);
  const r = await read('Filme: A Origem', [c]);
  assert.deepEqual([r.kind, r.matches[0]!.title.tmdbId], ['auto', 27205]);
  assert.deepEqual(applyCorrections('nada a ver com isso', r.matches, [c]), r.matches);
});
