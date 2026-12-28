import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Store } from '../src/core/db/store';
import { viewItems, genresOf, lengthLabel } from '../src/core/library-view';
import { PERSONAL_LIBRARY as P } from '../src/core/types';
import { nodeDb, openStore, title } from './helpers';

test('persiste após fechar e reabrir o banco', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cineshelf-'));
  const file = join(dir, 'a.db');
  try {
    let db = nodeDb(file);
    let store = await Store.open(db);
    await store.addItem(P, title(1, 'A Origem'), { reelUrl: 'https://www.instagram.com/reel/x/' });
    await store.setState('movie:1', { watched: true, rating: 5, favorite: true }, 99);
    db.close();
    db = nodeDb(file);
    store = await Store.open(db);
    const [item] = await store.items(P);
    assert.equal(item!.title.title, 'A Origem');
    assert.equal(item!.reelUrl, 'https://www.instagram.com/reel/x/');
    assert.deepEqual(item!.state, { watched: true, watchedAt: 99, favorite: true, rating: 5 });
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('não duplica títulos, mesmo com adições simultâneas', async () => {
  const s = await openStore();
  const results = await Promise.all([1, 2, 3, 4].map(() => s.addItem(P, title(1, 'Matrix'))));
  assert.deepEqual(results.sort(), ['added', 'exists', 'exists', 'exists']);
  assert.equal((await s.items(P)).length, 1);
});

test('filme e série com o mesmo id são títulos distintos', async () => {
  const s = await openStore();
  await s.addItem(P, title(1, 'Filme'));
  await s.addItem(P, title(1, 'Série', { mediaType: 'tv' }));
  assert.equal((await s.items(P)).length, 2);
});

test('repetir a adição preenche o Reel que faltava', async () => {
  const s = await openStore();
  await s.addItem(P, title(1, 'Matrix'));
  await s.addItem(P, title(1, 'Matrix'), { reelUrl: 'u1' });
  await s.addItem(P, title(1, 'Matrix'), { reelUrl: 'u2' });
  assert.equal((await s.items(P))[0]!.reelUrl, 'u1');
});

test('remover e adicionar de novo preserva a avaliação pessoal', async () => {
  const s = await openStore();
  await s.addItem(P, title(1, 'Matrix'));
  await s.setState('movie:1', { rating: 4 });
  await s.removeItem(P, 'movie:1');
  assert.equal((await s.items(P)).length, 0);
  await s.addItem(P, title(1, 'Matrix'));
  assert.equal((await s.items(P))[0]!.state.rating, 4);
});

test('rejeita avaliação fora de 1 a 5 e mantém o banco utilizável', async () => {
  const s = await openStore();
  await assert.rejects(s.setState('movie:1', { rating: 6 }));
  await s.addItem(P, title(1, 'Matrix'));
  assert.equal((await s.items(P)).length, 1);
});

test('atualiza metadados, mas snapshot antigo não sobrescreve', async () => {
  const s = await openStore();
  await s.addItem(P, title(1, 'Velho', { refreshedAt: 10 }));
  await s.upsertTitle(title(1, 'Novo', { refreshedAt: 20 }));
  await s.upsertTitle(title(1, 'Snapshot', { refreshedAt: 0 }));
  assert.equal((await s.getTitle('movie:1'))!.title, 'Novo');
  assert.deepEqual(await s.staleTitles(21, 5), ['movie:1']);
  assert.deepEqual(await s.staleTitles(20, 5), []);
});

test('histórico de links é idempotente e reconhece o mesmo Reel', async () => {
  const s = await openStore();
  await s.recordLink({ id: 'a', url: 'u', text: 't' }, 1);
  await s.recordLink({ id: 'a', url: 'u', text: 't' }, 2);
  assert.equal((await s.links('pending')).length, 1);
  assert.deepEqual(await s.titlesForUrl('u'), []);
  await s.resolveLink('a', 'linked', ['movie:1']);
  assert.deepEqual(await s.titlesForUrl('u'), ['movie:1']);
  assert.equal((await s.linksFor('movie:1')).length, 1);
});

test('backup: exporta, importa em outro aparelho e recusa arquivo estranho', async () => {
  const a = await openStore();
  await a.addItem(P, title(1, 'Matrix'), { now: 5, reelUrl: 'u' });
  await a.setState('movie:1', { rating: 5, watched: true }, 7);
  await a.recordLink({ id: 'l', url: 'u', text: '' }, 3);
  await a.setSetting('tmdb', 'segredo');
  const json = JSON.stringify(await a.exportBackup());
  assert.ok(!json.includes('segredo'));
  const b = await openStore();
  assert.equal(await b.importBackup(JSON.parse(json)), 1);
  assert.equal(await b.importBackup(JSON.parse(json)), 0);
  assert.deepEqual(await b.items(P), await a.items(P));
  await assert.rejects(b.importBackup({ app: 'outro' }), /não é um backup/);
});

test('seções, filtros, busca sem acento e ordenação', async () => {
  const s = await openStore();
  const drama = { id: 18, name: 'Drama' };
  await s.addItem(P, title(1, 'Ação Total', { year: 2000 }), { now: 1 });
  await s.addItem(P, title(2, 'Bacurau', { year: 2019, genres: [drama] }), { now: 2 });
  await s.addItem(P, title(3, 'Dark', { mediaType: 'tv', year: 2017, genres: [drama] }), { now: 3 });
  await s.setState('movie:2', { watched: true, favorite: true, rating: 5 });
  const items = await s.items(P);
  const base = { section: 'all', sort: 'added', reversed: false, genreId: null, query: '' } as const;
  const names = (o: object) => viewItems(items, { ...base, ...o }).map((i) => i.title.title);
  assert.deepEqual(names({}), ['Dark', 'Bacurau', 'Ação Total']);
  assert.deepEqual(names({ section: 'movies' }), ['Bacurau', 'Ação Total']);
  assert.deepEqual(names({ section: 'series' }), ['Dark']);
  assert.deepEqual(names({ section: 'unwatched' }), ['Dark', 'Ação Total']);
  assert.deepEqual(names({ section: 'watched' }), ['Bacurau']);
  assert.deepEqual(names({ section: 'favorites' }), ['Bacurau']);
  assert.deepEqual(names({ sort: 'year' }), ['Bacurau', 'Dark', 'Ação Total']);
  assert.deepEqual(names({ sort: 'year', reversed: true }), ['Ação Total', 'Dark', 'Bacurau']);
  assert.deepEqual(names({ sort: 'title' }), ['Ação Total', 'Bacurau', 'Dark']);
  assert.deepEqual(names({ query: 'acao' }), ['Ação Total']);
  assert.deepEqual(names({ genreId: 18, section: 'movies' }), ['Bacurau']);
  assert.deepEqual(genresOf(items), [drama]);
  assert.equal(lengthLabel({ mediaType: 'movie', runtime: 148, seasons: null, episodes: null }), '2h 28min');
  assert.equal(lengthLabel({ mediaType: 'tv', runtime: null, seasons: 1, episodes: 8 }), '1 temporada · 8 episódios');
});
