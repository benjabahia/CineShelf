// Confere a integração com o TMDB real. TMDB_TOKEN=... npm run test:tmdb
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { identify } from '../../src/core/share/identify';
import { TmdbClient } from '../../src/core/tmdb/client';

const token = process.env.TMDB_TOKEN ?? process.env.EXPO_PUBLIC_TMDB_TOKEN ?? null;
const tmdb = new TmdbClient({ credential: () => token });

test('TMDB real', { skip: !token, timeout: 30_000 }, async () => {
  assert.equal((await identify('Filme: Interestelar (2014)', tmdb)).certain?.tmdbId, 157336);
  const movie = await tmdb.details('movie', 157336);
  assert.ok(movie.poster && movie.overview && movie.runtime && movie.directors.length && movie.cast.length);
  const show = await tmdb.details('tv', 70523);
  assert.ok(show.seasons === 3 && show.episodes && show.directors.length);
  assert.ok((await tmdb.recommendations('movie', 157336)).length);
  console.log('Pôster:', movie.poster, '| Streaming BR:', movie.providers!.list.map((p) => `${p.name} (${p.kind})`).join(', ') || 'nenhum');
});
