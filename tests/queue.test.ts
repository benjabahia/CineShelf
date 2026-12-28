import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Store } from '../src/core/db/store';
import { resultMessage } from '../src/core/identify/messages';
import { IdentificationQueue, MAX_ATTEMPTS, type QueueDeps, type QueueResult } from '../src/core/identify/queue';
import { TmdbError } from '../src/core/tmdb/client';
import type { LinkPhase, SharedMedia } from '../src/core/types';
import { mockPopular, mockTmdb } from './catalog';
import { nodeDb, openStore } from './helpers';

const REEL = 'https://www.instagram.com/reel/abc/';
const VIDEO: SharedMedia = { uri: 'v.mp4', kind: 'video' };
const IMAGE: SharedMedia = { uri: 'p.png', kind: 'image' };

async function setup(over: Partial<QueueDeps> = {}, store?: Store) {
  const s = store ?? (await openStore());
  const tmdb = mockTmdb();
  const results: QueueResult[] = [];
  const phases: LinkPhase[] = [];
  const discarded: string[] = [];
  let clock = 1_000_000;
  const queue = new IdentificationQueue({
    store: s,
    catalog: tmdb,
    media: { ocr: async () => null, speech: async () => null, discard: async (m) => void discarded.push(m.uri) },
    popular: () => mockPopular(tmdb),
    save: async (keys, link) => {
      let outcome: 'added' | 'exists' = 'exists';
      for (const key of keys) {
        const [media, id] = key.split(':') as ['movie' | 'tv', string];
        if ((await s.addItem(link.libraryId, await tmdb.details(media, Number(id)), { reelUrl: link.url })) === 'added') outcome = 'added';
      }
      return outcome;
    },
    onChange: async () => {
      for (const l of await s.links('pending')) if (phases.at(-1) !== l.phase) phases.push(l.phase);
    },
    onResult: (r) => void results.push(r),
    now: () => clock,
    ...over,
  });
  return { s, queue, results, phases, discarded, advance: (ms: number) => (clock += ms) };
}

test('texto claro: salva sozinho, guarda o link e avisa', async () => {
  const { s, queue, results, phases } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.status, link.phase, link.titleKeys, link.methods], ['linked', 'done', ['movie:27205'], ['text']]);
  const [item] = await s.items('personal');
  assert.equal(item!.reelUrl, REEL);
  assert.deepEqual([item!.state.watched, item!.state.favorite, item!.state.rating], [false, false, null]);
  assert.equal(resultMessage(results[0]!, 'à sua estante'), 'Identificamos A Origem e adicionamos à sua estante.');
  assert.deepEqual(phases, ['text', 'tmdb'], 'só etapas que aconteceram');
});

test('só o link: não inventa etapas, preserva o endereço e pede ajuda', async () => {
  const { s, queue, results, phases } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.status, link.phase, link.url, link.methods, link.speech, link.ocr], ['pending', 'unknown', REEL, [], null, null]);
  assert.equal(results[0]!.outcome, 'unknown');
  assert.deepEqual(phases, ['text', 'unknown']);
});

test('lista: nada entra sem confirmação, e o aviso diz quantos são', async () => {
  const { s, queue, results } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: '1. A Origem (2010)\n2. Amnésia (2000)\n3. A Chegada (2016)' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.phase, link.isList, link.suggestions.length], ['review', true, 3]);
  assert.equal((await s.items('personal')).length, 0);
  assert.equal(resultMessage(results[0]!, ''), 'Encontramos 3 títulos neste Reel. Toque para revisar.');
});

test('vídeo: lê a tela e só depois ouve; para quando já tem certeza', async () => {
  const calls: string[] = [];
  const media = (ocr: string, speech: string | null): QueueDeps['media'] => ({
    ocr: async () => (calls.push('ocr'), ocr),
    speech: async () => (calls.push('speech'), speech),
    discard: async () => undefined,
  });
  const byScreen = await setup({ media: media('Filme: Ilha do Medo (2010)', 'não deveria ouvir') });
  await byScreen.s.recordLink({ id: 'a', url: null, text: '', media: VIDEO });
  await byScreen.queue.run();
  assert.deepEqual(calls, ['ocr']);
  assert.deepEqual((await byScreen.s.link('a'))!.methods, ['ocr']);

  calls.length = 0;
  const byVoice = await setup({ media: media('', 'Gente, assistam o filme Clube da Luta, é incrível.') });
  await byVoice.s.recordLink({ id: 'a', url: null, text: '', media: VIDEO });
  await byVoice.queue.run();
  const link = (await byVoice.s.link('a'))!;
  assert.deepEqual([calls, link.titleKeys, link.methods, link.media], [['ocr', 'speech'], ['movie:550'], ['ocr', 'speech'], null]);
  assert.ok(byVoice.phases.includes('speech'));
});

test('mídia ilegível, áudio inacessível e modelo ausente não travam a análise', async () => {
  const { s, queue } = await setup({
    media: { ocr: async () => Promise.reject(new Error('arquivo inválido')), speech: async () => null, discard: async () => undefined },
  });
  await s.recordLink({ id: 'a', url: REEL, text: '', media: VIDEO });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.phase, link.methods, link.media], ['unknown', [], VIDEO], 'o vídeo fica para uma nova tentativa');
});

test('título já salvo: não duplica e preserva nota, favorito e assistido', async () => {
  const { s, queue, results } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await queue.run();
  await s.setState('movie:27205', { watched: true, favorite: true, rating: 5 });
  await s.recordLink({ id: 'b', url: 'https://www.instagram.com/reel/outro/', text: 'Filme: Inception' });
  await s.recordLink({ id: 'c', url: REEL, text: '' });
  await queue.run();
  const items = await s.items('personal');
  assert.equal(items.length, 1);
  assert.deepEqual([items[0]!.state.watched, items[0]!.state.favorite, items[0]!.state.rating], [true, true, 5]);
  assert.equal((await s.linksFor('movie:27205')).length, 3, 'o novo Reel vira outra origem');
  assert.deepEqual(results.slice(1).map((r) => r.outcome), ['exists', 'exists']);
  assert.deepEqual((await s.link('c'))!.methods, ['link']);
});

test('sem internet espera sem gastar tentativas; com erro do servidor desiste no limite', async () => {
  let error: Error | null = new TmdbError('offline');
  const real = mockTmdb();
  const catalog = new Proxy(real, {
    get: (t, p) => (p === 'search' ? async (q: string) => (error ? Promise.reject(error) : real.search(q)) : (Reflect.get(t, p) as unknown as (...a: unknown[]) => unknown)?.bind(t)),
  });
  const { s, queue, results, advance } = await setup({ catalog });
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  for (let i = 0; i < 6; i++) {
    await queue.run();
    advance(61_000);
  }
  let link = (await s.link('a'))!;
  assert.deepEqual([link.phase, link.attempts, results.length], ['queued', 0, 0]);
  assert.match(link.error!, /Sem conexão/);

  error = new TmdbError('server');
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    await queue.run();
    advance(400_000);
  }
  link = (await s.link('a'))!;
  assert.deepEqual([link.phase, link.attempts, results.at(-1)!.outcome], ['failed', MAX_ATTEMPTS, 'failed']);

  error = null;
  await s.updateLink('a', { phase: 'queued', attempts: 0, nextTryAt: 0 });
  await queue.run();
  assert.equal((await s.link('a'))!.status, 'linked');
  queue.stop();
});

test('sem chave: espera até ela ser salva', async () => {
  let key = false;
  const real = mockTmdb();
  const catalog = new Proxy(real, {
    get: (t, p) => (p === 'search' && !key ? async () => Promise.reject(new TmdbError('no-key')) : (Reflect.get(t, p) as unknown as (...a: unknown[]) => unknown)?.bind(t)),
  });
  const { s, queue, advance } = await setup({ catalog });
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await queue.run();
  advance(1e9);
  await queue.run();
  assert.equal((await s.link('a'))!.phase, 'queued');
  key = true;
  await s.wakeLinks();
  await queue.run();
  assert.equal((await s.link('a'))!.status, 'linked');
});

test('app fechado no meio: a fila retoma, e desiste do que sempre derruba o app', async () => {
  const { s, queue } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' }, 1);
  await s.recordLink({ id: 'b', url: null, text: 'Filme: Matrix' }, 2);
  await s.claimLink(10);
  await s.updateLink('b', { phase: 'speech', attempts: MAX_ATTEMPTS });
  await queue.recover();
  assert.deepEqual([(await s.link('a'))!.phase, (await s.link('b'))!.phase], ['queued', 'failed']);
  await queue.run();
  assert.equal((await s.link('a'))!.status, 'linked');
});

test('não processa a mesma partilha duas vezes', async () => {
  const { s, queue, results } = await setup();
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await Promise.all([queue.run(), queue.run(), queue.run()]);
  assert.equal(results.length, 1);
  await s.recordLink({ id: 'b', url: null, text: 'x' });
  const claims = await Promise.all([s.claimLink(), s.claimLink()]);
  assert.equal(claims.filter(Boolean).length, 1);
});

test('decisão da pessoa durante a análise prevalece', async () => {
  const ctx = await setup({
    media: {
      ocr: async () => {
        await ctx.s.resolveLink('a', 'dismissed');
        return 'Filme: A Origem';
      },
      speech: async () => null,
      discard: async () => undefined,
    },
  });
  await ctx.s.recordLink({ id: 'a', url: null, text: '', media: IMAGE });
  await ctx.queue.run();
  assert.equal((await ctx.s.link('a'))!.status, 'dismissed');
  assert.equal((await ctx.s.items('personal')).length, 0);
});

test('biblioteca compartilhada: o título entra na que estava ativa e é marcado para envio', async () => {
  const { s, queue } = await setup();
  await s.saveSharedLibrary('casa', 'Casa', 'editor');
  await s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem', libraryId: 'casa' });
  await queue.run();
  assert.equal((await s.items('personal')).length, 0);
  assert.equal((await s.dirtyItems('casa')).length, 1);
});

test('banco da versão anterior migra sem perder Reels nem estante', async () => {
  const db = nodeDb();
  await Store.open(db);
  // Volta o banco à versão 1, com os dados que ela gravava.
  await db.exec(`
    DROP TABLE corrections; DROP TABLE link_titles; DROP TABLE links;
    CREATE TABLE links (id TEXT PRIMARY KEY NOT NULL, url TEXT, text TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, title_key TEXT, received_at INTEGER NOT NULL);
    CREATE INDEX links_by_title ON links(title_key); CREATE INDEX links_by_url ON links(url);
    INSERT INTO links VALUES ('p', 'u1', '', 'pending', NULL, 1), ('l', 'u2', 'x', 'linked', 'movie:1', 2), ('d', 'u3', '', 'dismissed', NULL, 3);
    PRAGMA user_version = 1;`);
  const s = await Store.open(db);
  const by = Object.fromEntries((await s.links()).map((l) => [l.id, l]));
  assert.deepEqual([by.p!.phase, by.l!.phase, by.l!.titleKeys, by.d!.status], ['unknown', 'done', ['movie:1'], 'dismissed']);
  assert.deepEqual(await s.titlesForUrl('u2'), ['movie:1']);
  assert.equal(await s.claimLink(), null, 'pendências antigas não geram uma leva de avisos');
});

test('correções: grava, lista, apaga uma ou todas; não vão para o backup', async () => {
  const s = await openStore();
  const [right] = await mockTmdb().search('Matrix');
  for (const id of ['a', 'b', 'c']) {
    await s.addCorrection({ id, linkId: id, text: 'texto secreto', kind: 'missed', wrongKey: null, wrongTitle: null, right: right!, createdAt: 1 });
  }
  await s.recordLink({ id: 'a', url: REEL, text: '', ocr: 'texto secreto' });
  assert.equal((await s.corrections())[0]!.right.title, 'Matrix');
  assert.ok(!JSON.stringify(await s.exportBackup()).includes('texto secreto'));
  await s.deleteCorrections('a');
  assert.equal((await s.corrections()).length, 2);
  await s.deleteCorrections();
  assert.equal((await s.corrections()).length, 0);
});

test('backup antigo, com um título por Reel, continua aceito', async () => {
  const from = await setup();
  await from.s.recordLink({ id: 'a', url: REEL, text: 'Filme: A Origem' });
  await from.queue.run();
  const backup = await from.s.exportBackup();
  const old = { ...backup, links: backup.links.map(({ titleKeys: _t, methods: _m, ...l }) => l) };
  const to = await openStore();
  assert.equal(await to.importBackup(old), 1);
  assert.deepEqual((await to.link('a'))!.titleKeys, ['movie:27205']);
});
