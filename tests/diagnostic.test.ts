import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Store } from '../src/core/db/store';
import { ALGORITHM, buildDiagnostic } from '../src/core/identify/trace';
import { mockTmdb } from './catalog';
import { nodeDb, summary } from './helpers';
import { REEL, setup } from './queue-setup';

test('diagnóstico: guarda cada etapa, as consultas e o motivo da escolha', async () => {
  const { s, queue } = await setup({
    media: { ocr: async () => 'FILME DO DIA', speech: async () => 'o nome do filme é A Origem', discard: async () => undefined },
  });
  await s.recordLink({ id: 'a', url: REEL, text: 'assista hoje', media: { uri: 'v.mp4', kind: 'video' } });
  await queue.run();
  const link = (await s.link('a'))!;
  const d = buildDiagnostic(link, await s.trace('a'), null, 5);
  assert.deepEqual([d.app, d.algorithm, d.exportedAt], ['cineshelf-diagnostico', ALGORITHM, 5]);
  assert.deepEqual([d.reel.caption, d.reel.screen, d.reel.speech], ['assista hoje', 'FILME DO DIA', 'o nome do filme é A Origem']);
  assert.deepEqual(d.stages.map((x) => x.sources), [['text'], ['text', 'ocr'], ['text', 'ocr', 'speech']]);
  const last = d.stages.at(-1)!;
  assert.equal(last.candidates[0]!.title, 'A Origem');
  assert.ok(last.candidates[0]!.confidence >= 0.86);
  assert.ok(last.queries.some((q) => q.kind === 'title' && q.results > 0));
  assert.match(d.decision.why, /A Origem com \d+%, acima do limite/);
  assert.deepEqual(d.decision.savedKeys, ['movie:27205']);
});

test('diagnóstico: anotar as consultas não muda a resposta nem perde o contexto do catálogo', async () => {
  const tmdb = mockTmdb();
  const { s, queue } = await setup({ catalog: tmdb });
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await queue.run();
  assert.deepEqual((await s.link('a'))!.titleKeys, ['movie:27205']);
});

test('diagnóstico: leva a correção, e nada de chave, conta, biblioteca ou avaliação', async () => {
  const { s, queue } = await setup();
  await s.setSetting('tmdb', 'CHAVE-SECRETA');
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await queue.run();
  await s.setState('movie:27205', { rating: 5, favorite: true });
  const correction = { id: 'a', linkId: 'a', text: 't', kind: 'wrong' as const, wrongKey: null, wrongTitle: 'A Origem', right: summary(1, 'Nós'), createdAt: 1 };
  const json = JSON.stringify(buildDiagnostic((await s.link('a'))!, await s.trace('a'), correction));
  assert.match(json, /"right":"Nós"/);
  assert.doesNotMatch(json, /CHAVE-SECRETA|rating|favorite|libraryId/);
});

test('diagnóstico: um Reel de uma versão antiga ainda pode ser exportado, e o backup não leva o registro', async () => {
  const { s, queue } = await setup();
  await s.recordLink({ id: 'velho', url: REEL, text: 'x' });
  assert.match(buildDiagnostic((await s.link('velho'))!, null, null).decision.why, /versão anterior/);
  await queue.run();
  assert.doesNotMatch(JSON.stringify(await s.exportBackup()), /stages|algorithm/);
});

test('banco: quem já usa a versão anterior recebe as colunas novas sem perder nada', async () => {
  const db = nodeDb();
  const first = await Store.open(db);
  await first.recordLink({ id: 'a', url: REEL, text: 'antes' });
  await db.exec('ALTER TABLE links DROP COLUMN trace; ALTER TABLE corrections DROP COLUMN detail; PRAGMA user_version = 2');
  const again = await Store.open(db);
  assert.equal((await again.link('a'))!.text, 'antes');
  assert.equal(await again.trace('a'), null);
});
