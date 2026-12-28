// Confere a integração com o TMDB real. TMDB_TOKEN=... npm run test:tmdb
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { identify } from '../../src/core/identify/identify';
import { TmdbClient } from '../../src/core/tmdb/client';

const token = process.env.TMDB_TOKEN ?? process.env.EXPO_PUBLIC_TMDB_TOKEN ?? null;
const tmdb = new TmdbClient({ credential: () => token });

test('TMDB real', { skip: !token, timeout: 60_000 }, async () => {
  const top = async (text: string) => {
    const r = await identify([{ kind: 'text', text }], tmdb);
    console.log(`${text}\n   ${r.kind}: ${r.matches.slice(0, 3).map((m) => `${m.title.title} (${m.title.year}) ${m.confidence.toFixed(2)}`).join(' | ')}`);
    return { kind: r.kind, id: r.matches[0]?.title.tmdbId };
  };
  assert.deepEqual(await top('Filme: Interestelar (2014)'), { kind: 'auto', id: 157336 });
  assert.deepEqual(await top('Minha série favorita é Breaking Bad.'), { kind: 'auto', id: 1396 });
  // Descrições sem nome dependem das palavras-chave do TMDB: o título certo precisa ao menos ser sugerido em primeiro.
  assert.equal((await top('Esse filme do Leonardo DiCaprio em que ele entra nos sonhos das pessoas é incrível.')).id, 27205);
  assert.equal((await top('Aquela série em que um professor começa a fabricar metanfetamina.')).id, 1396);
  const movie = await tmdb.details('movie', 157336);
  assert.ok(movie.poster && movie.overview && movie.runtime && movie.directors.length && movie.cast.length);
  const show = await tmdb.details('tv', 70523);
  assert.ok(show.seasons === 3 && show.episodes && show.directors.length);
  assert.ok((await tmdb.recommendations('movie', 157336)).length);
  console.log('Pôster:', movie.poster, '| Streaming BR:', movie.providers!.list.map((p) => `${p.name} (${p.kind})`).join(', ') || 'nenhum');
});
