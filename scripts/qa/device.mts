// Refaz a identificação com as pistas lidas pelo próprio iPhone (exportação de Ajustes → Comparar com a IA).
// Uso: npx tsx scripts/qa/device.mts <gabarito.json> <comparacao.json>... [--pistas] [--so código]
// O gabarito é { código: [{ name, year }] }. Os dois ficam em qa-local/, que o Git ignora.
import { readFileSync } from 'node:fs';
import { checkReading, withAi } from '../../src/core/identify/ai';
import { matchPopular, readClues } from '../../src/core/identify/clues';
import { decide, identify } from '../../src/core/identify/identify';
import type { LabReport } from '../../src/core/identify/lab';
import type { Match } from '../../src/core/identify/score';
import { normalize } from '../../src/core/text';
import { cachedTmdb } from './cached-tmdb';

const args = process.argv.slice(2);
const only = args.includes('--so') ? args[args.indexOf('--so') + 1] : null;
const [answers, ...files] = args.filter((a) => a.endsWith('.json'));
const truth = JSON.parse(readFileSync(answers!, 'utf8')) as Record<string, { name: string; year: number | null }[]>;
let calls = 0;
const { client, popular } = cachedTmdb(() => calls++);
const known = await popular();
const seen = new Set<string>();
const total = { one: 0, first: 0, saved: 0, wrong: 0, items: 0, found: 0, tickedWrong: 0, aiFirst: 0, aiSaved: 0, aiWrong: 0, aiFound: 0, aiTickedWrong: 0 };

for (const file of files) {
  for (const row of (JSON.parse(readFileSync(file, 'utf8')) as LabReport).rows) {
    const code = /\/(?:reel|p)\/([\w-]+)/.exec(row.url ?? '')?.[1] ?? '?';
    if (seen.has(code) || !truth[code] || (only && only !== code)) continue;
    seen.add(code);
    const want = truth[code]!;
    const right = (m: Match) => want.some((w) => [m.title.title, m.title.originalTitle].some((t) => normalize(t) === normalize(w.name)) && (!w.year || !m.title.year || Math.abs(w.year - m.title.year) <= 1));
    const result = await identify(row.sources, client, { popular: known, corrections: [], bySound: true });
    const verdict = row.ai.verdict && (await checkReading({ works: [...row.ai.verdict.works, ...row.ai.verdict.rejected.map((r) => ({ title: r.title, quote: '', role: 'recommended' as const, kind: 'unknown' as const, year: '', people: [] }))], isList: row.ai.verdict.isList, plotGuess: '' }, row.sources, client));
    const mixed = verdict ? withAi(result.matches, verdict) : result.matches;
    const judge = (kind: string, all: Match[]) => {
      const main = all.filter((m) => !m.incidental);
      return { kind, main, first: !!main[0] && right(main[0]), found: want.filter((w) => main.some((m) => right(m) && [m.title.title, m.title.originalTitle].some((t) => normalize(t) === normalize(w.name)))).length, ticked: kind === 'list' ? main.filter((m) => m.level === 'high' && !right(m)).length : 0 };
    };
    const a = judge(result.kind, result.matches);
    const b = judge(decide(mixed, result.kind === 'list'), mixed);
    if (want.length === 1) {
      total.one++;
      total.first += Number(a.first);
      total.aiFirst += Number(b.first);
      total.saved += Number(a.kind === 'auto' && a.first);
      total.aiSaved += Number(b.kind === 'auto' && b.first);
    } else if (want.length) {
      total.items += want.length;
      total.found += a.found;
      total.aiFound += b.found;
    }
    total.wrong += Number(a.kind === 'auto' && !a.first);
    total.aiWrong += Number(b.kind === 'auto' && !b.first);
    total.tickedWrong += a.ticked;
    total.aiTickedWrong += b.ticked;
    const show = (j: ReturnType<typeof judge>) => `${j.kind.padEnd(6)} ${j.main.slice(0, want.length > 4 ? 14 : 6).map((m) => `${right(m) ? '✔' : ''}${m.title.title} (${m.title.year ?? '?'}) ${m.confidence.toFixed(2)}`).join(' ; ') || '—'}`;
    console.log(`\n${code} quer ${want.length}: ${want.slice(0, 3).map((w) => w.name).join(', ')}\n  regras ${show(a)}\n  com IA ${show(b)}`);
    if (args.includes('--pistas')) {
      const c = matchPopular(readClues(row.sources), row.sources, known, true);
      console.log(`  lista=${JSON.stringify(c.announced)} uma=${c.single} tipo=${c.mediaType} fora=${c.offTopic}`);
      for (const t of c.titles.slice(0, 24)) console.log(`   ${t.strength.toFixed(2)} ${t.sources.join('+')}${t.named ? ' NOME' : ''}${t.incidental ? ' comparação' : ''}${t.position ? ` #${t.position}` : ''} ${t.text}`);
    }
  }
}
console.log(`\num título: certo em 1º ${total.first}/${total.one}, salvou certo ${total.saved}, salvou errado ${total.wrong} | listas: ${total.found}/${total.items}, marcados errados ${total.tickedWrong}`);
console.log(`com a IA:  certo em 1º ${total.aiFirst}/${total.one}, salvou certo ${total.aiSaved}, salvou errado ${total.aiWrong} | listas: ${total.aiFound}/${total.items}, marcados errados ${total.aiTickedWrong}`);
if (calls) console.log('consultas novas ao TMDB:', calls);
