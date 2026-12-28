// Mede a identificação em tests/corpus.ts com vários limites. Uso: npm run calibrate
import { identify } from '../src/core/identify/identify';
import { AUTO, MARGIN } from '../src/core/identify/score';
import { mockPopular, mockTmdb } from '../tests/catalog';
import { CORPUS, HOLDOUT, TRANSCRIPTS } from '../tests/corpus';

const tmdb = mockTmdb();
const popular = await mockPopular(tmdb);
const rows = [];
for (const c of [...CORPUS, ...HOLDOUT, ...TRANSCRIPTS]) {
  const sources = [{ kind: c.kind ?? ('text' as const), text: c.text }, ...(c.also ? [c.also] : [])];
  const r = await identify(sources, tmdb, { popular });
  const main = r.matches.filter((m) => !m.incidental);
  rows.push({ c, r, first: main[0], second: main[1] });
  const hit = r.kind === c.want && (!c.ids || c.ids.every((id) => r.matches.some((m) => m.title.tmdbId === id))) && (c.want === 'list' || !c.ids || r.matches[0]?.title.tmdbId === c.ids[0]);
  console.log(`${hit ? '  ok ' : 'ERRO '} ${c.name.padEnd(30)} ${c.want} -> ${r.kind}  ${r.matches.slice(0, 5).map((m) => `${m.title.title} ${m.title.year} ${m.confidence.toFixed(2)}${m.incidental ? '*' : ''}`).join(' | ')}`);
}
console.log(`\nLimite  certos  errados  (casos de um título só; atual: ${AUTO}, folga ${MARGIN})`);
const single = rows.filter((x) => x.r.kind !== 'list');
for (let limit = 0.6; limit <= 0.961; limit += 0.04) {
  const auto = single.filter((x) => x.first && x.first.confidence >= limit && (x.first.confidence - (x.second?.confidence ?? 0) >= MARGIN || (x.first.confirmed && !x.second?.confirmed)));
  const right = auto.filter((x) => x.c.want === 'auto' && x.first!.title.tmdbId === x.c.ids![0]).length;
  console.log(`${limit.toFixed(2)}    ${String(right).padStart(4)}    ${String(auto.length - right).padStart(4)}`);
}
