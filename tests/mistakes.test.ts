import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Correction } from '../src/core/identify/learning';
import { describeMistake, mistakePatterns, type MistakeDetail, type MistakeType } from '../src/core/identify/mistakes';
import type { TracedCandidate } from '../src/core/identify/trace';
import type { SharedLink } from '../src/core/types';
import { openStore, summary } from './helpers';
import { REEL } from './queue-setup';

const RIGHT = summary(3, 'Nosferatu');
const candidate = (extra: Partial<TracedCandidate>): TracedCandidate => ({ key: 'movie:9', title: 'Outro', year: 2000, confidence: 0.9, level: 'high', clue: '', incidental: false, via: 'title', named: false, confirmed: false, reasons: [], ...extra });
async function kind(link: Partial<SharedLink>, candidates: TracedCandidate[] = []): Promise<MistakeDetail> {
  const s = await openStore();
  const base = await s.recordLink({ id: 'a', url: REEL, text: '' });
  return describeMistake({ ...base, ...link }, { algorithm: 'v1', profile: 'perfil', stages: [{ sources: [], kind: 'review', complete: false, why: '', candidates, queries: [], ms: 0 }] }, RIGHT, null);
}

test('erros: cada correção é classificada pela causa', async () => {
  assert.equal((await kind({}, [candidate({}), candidate({ key: RIGHT.key, title: 'Nosferatu', incidental: true })])).type, 'comparison');
  const ranking = await kind({}, [candidate({}), candidate({ key: RIGHT.key, title: 'Nosferatu', confidence: 0.7 })]);
  assert.deepEqual([ranking.type, ranking.initial, ranking.profile, ranking.algorithm], ['ranking', { title: 'Outro', confidence: 0.9 }, 'perfil', 'v1']);
  assert.equal((await kind({ text: 'vi Nosferatu ontem' })).type, 'not-searched');
  assert.equal((await kind({ speech: 'ontem eu vi no esferato' })).type, 'transcription');
  assert.equal((await kind({ text: 'que filme é esse?' })).type, 'absent');
});

const fix = (id: string, type: MistakeType, algorithm: string): Correction => ({ id, linkId: id, text: '', kind: 'missed', wrongKey: null, wrongTitle: null, right: RIGHT, createdAt: 1, detail: { type, initial: null, evidence: [], profile: 'p', algorithm } });

test('erros: diz o que continua, o que parou e o que voltou', () => {
  const found = mistakePatterns([fix('a', 'ranking', 'v1'), fix('b', 'ranking', 'v3'), fix('c', 'absent', 'v1'), fix('d', 'absent', 'v2'), fix('e', 'comparison', 'v3')], 'v3');
  assert.deepEqual(Object.fromEntries(found.map((p) => [p.type, [p.count, p.state]])), { ranking: [2, 'returned'], absent: [2, 'fixed'], comparison: [1, 'open'] });
});

test('erros: o detalhe é gravado com a correção e apagado com ela', async () => {
  const s = await openStore();
  await s.addCorrection(fix('a', 'ranking', 'v1'));
  assert.equal((await s.corrections())[0]!.detail!.type, 'ranking');
  await s.addCorrection({ ...fix('b', 'ranking', 'v1'), detail: undefined });
  assert.equal((await s.corrections()).find((c) => c.id === 'b')!.detail, null);
  await s.deleteCorrections();
  assert.deepEqual(await s.corrections(), []);
});
