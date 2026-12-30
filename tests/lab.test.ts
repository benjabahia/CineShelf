import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AiReader } from '../src/core/identify/ai';
import { labLinks, runLab, scoreLab } from '../src/core/identify/lab';
import { mockPopular, mockTmdb } from './catalog';
import { REEL, setup } from './queue-setup';

const reader = (title: string): AiReader => ({
  status: async () => 'available',
  read: async () => ({ works: [{ title, quote: '', role: 'recommended', kind: 'movie', year: '', people: [] }], isList: false, plotGuess: '' }),
});

async function received() {
  const { s, queue } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await s.recordLink({ id: 'vazio', url: `${REEL}2`, text: '' });
  await queue.run();
  return s;
}

test('teste da IA: usa as mesmas pistas dos dois lados e não muda a estante', async () => {
  const s = await received();
  const before = JSON.stringify([await s.items('personal'), await s.links()]);
  const links = labLinks(await s.links());
  assert.deepEqual(links.map((l) => l.id), ['a'], 'sem pistas não há o que comparar');
  const tmdb = mockTmdb();
  const report = await runLab(links, { catalog: tmdb, ai: reader('A Origem'), popular: await mockPopular(tmdb) });
  assert.deepEqual([report.rows[0]!.ai.agreement, report.rows[0]!.rules.first, report.rows[0]!.withAi!.first], ['agree', true, true]);
  assert.deepEqual(scoreLab(report.rows), { rules: { compared: 1, first: 1, saved: 1, savedWrong: 0 }, other: { compared: 1, first: 1, saved: 1, savedWrong: 0 }, failed: 0 });
  assert.equal(JSON.stringify([await s.items('personal'), await s.links()]), before);
});

test('teste da IA: sem suporte, o Reel sai da conta dos dois lados', async () => {
  const s = await received();
  const tmdb = mockTmdb();
  const none: AiReader = { status: async () => 'not-eligible', read: async () => Promise.reject(new Error('não devia chamar')) };
  const report = await runLab(labLinks(await s.links()), { catalog: tmdb, ai: none, popular: [] });
  assert.equal(report.rows[0]!.ai.error, 'not-eligible');
  assert.deepEqual([scoreLab(report.rows).rules.compared, scoreLab(report.rows).failed], [0, 1]);
});

test('teste da IA: pode ser interrompido', async () => {
  const s = await received();
  const report = await runLab(labLinks(await s.links()), { catalog: mockTmdb(), ai: reader('A Origem'), popular: [], stopped: () => true });
  assert.equal(report.rows.length, 0);
});
