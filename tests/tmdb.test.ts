import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TmdbClient, TmdbError } from '../src/core/tmdb/client';

type Call = { url: URL; auth: string | undefined };
function mock(respond: (url: URL, n: number) => [number, unknown]) {
  const calls: Call[] = [];
  const fetchMock = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, auth: (init?.headers as Record<string, string>)?.authorization });
    const [status, body] = respond(url, calls.length);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { calls, fetch: fetchMock };
}
const client = (fetchMock: typeof fetch, credential: string | null = 'jwt.token') =>
  new TmdbClient({ credential: () => credential, fetch: fetchMock, retryDelayMs: 1 });
const kind = (k: string) => (e: unknown) => e instanceof TmdbError && e.kind === k;

test('busca em português, descarta pessoas e usa Bearer', async () => {
  const m = mock(() => [200, { results: [
    { id: 1, media_type: 'movie', title: 'A Origem', original_title: 'Inception', release_date: '2010-07-15', vote_average: 8.4 },
    { id: 2, media_type: 'person', name: 'Alguém' },
    { id: 3, media_type: 'tv', name: 'Dark', first_air_date: '' },
  ] }]);
  const r = await client(m.fetch).search(' origem & cia ');
  assert.deepEqual(r.map((t) => [t.key, t.year]), [['movie:1', 2010], ['tv:3', null]]);
  assert.equal(m.calls[0]!.url.searchParams.get('query'), 'origem & cia');
  assert.equal(m.calls[0]!.url.searchParams.get('language'), 'pt-BR');
  assert.equal(m.calls[0]!.auth, 'Bearer jwt.token');
});

test('chave v3 vai na query, sem cabeçalho', async () => {
  const m = mock(() => [200, { results: [] }]);
  await client(m.fetch, 'a'.repeat(32)).search('x');
  assert.equal(m.calls[0]!.url.searchParams.get('api_key'), 'a'.repeat(32));
  assert.equal(m.calls[0]!.auth, undefined);
});

test('detalhes de filme: pôster pt, direção e provedores do Brasil', async () => {
  const m = mock(() => [200, {
    id: 1, title: 'A Origem', original_title: 'Inception', release_date: '2010-07-15', runtime: 148, poster_path: '/en.jpg',
    genres: [{ id: 28, name: 'Ação' }],
    credits: { cast: [{ id: 6, name: 'Leo', character: 'Cobb', profile_path: null }], crew: [{ id: 525, name: 'Nolan', job: 'Director' }, { id: 9, name: 'X', job: 'Editor' }] },
    keywords: { keywords: [{ id: 1, name: 'sonho' }] },
    images: { posters: [{ file_path: '/pt1.jpg', iso_639_1: 'pt', vote_average: 5 }, { file_path: '/pt2.jpg', iso_639_1: 'pt', vote_average: 6 }, { file_path: '/en2.jpg', iso_639_1: 'en', vote_average: 9 }, { file_path: '/limpo.jpg', iso_639_1: null, vote_average: 4 }] },
    'watch/providers': { results: {
      US: { flatrate: [{ provider_id: 99, provider_name: 'Hulu' }] },
      BR: { link: 'l', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 1 }], rent: [{ provider_id: 8, provider_name: 'Netflix' }, { provider_id: 2, provider_name: 'Apple TV' }] },
    } },
  }]);
  const t = await client(m.fetch).details('movie', 1, 42);
  assert.match(m.calls[0]!.url.searchParams.get('append_to_response')!, /watch\/providers/);
  assert.equal(t.poster, '/pt2.jpg');
  assert.equal(t.art, '/limpo.jpg');
  assert.deepEqual(t.directors, [{ id: 525, name: 'Nolan' }]);
  assert.deepEqual(t.providers!.list.map((p) => [p.name, p.kind]), [['Netflix', 'flatrate'], ['Apple TV', 'rent']]);
  assert.equal(t.runtime, 148);
  assert.equal(t.refreshedAt, 42);
});

test('detalhes de série: temporadas, criadores e ausência de streaming', async () => {
  const m = mock(() => [200, {
    id: 9, name: 'Dark', first_air_date: '2017-12-01', number_of_seasons: 3, number_of_episodes: 26, poster_path: '/d.jpg',
    created_by: [{ id: 5, name: 'Baran' }], keywords: { results: [{ id: 2, name: 'tempo' }] }, 'watch/providers': { results: {} },
  }]);
  const t = await client(m.fetch).details('tv', 9);
  assert.deepEqual([t.seasons, t.episodes, t.poster, t.directors[0]!.name, t.keywords[0]!.name], [3, 26, '/d.jpg', 'Baran', 'tempo']);
  assert.deepEqual(t.providers, { link: null, list: [] });
});

test('erros têm causa clara; 429 é repetido uma vez', async () => {
  await assert.rejects(client(mock(() => [200, {}]).fetch, null).search('x'), kind('no-key'));
  await assert.rejects(client(mock(() => [401, {}]).fetch).search('x'), kind('bad-key'));
  await assert.rejects(client(mock(() => [500, {}]).fetch).search('x'), kind('server'));
  await assert.rejects(client((async () => { throw new TypeError('rede'); }) as unknown as typeof fetch).search('x'), kind('offline'));
  const flaky = mock((_, n) => (n === 1 ? [429, {}] : [200, { results: [] }]));
  assert.deepEqual(await client(flaky.fetch).search('x'), []);
  await assert.rejects(client(mock(() => [429, {}]).fetch).search('x'), kind('rate-limit'));
});

test('sem endereço configurado no build, usa o TMDB oficial', async () => {
  let called = '';
  const client = new TmdbClient({
    credential: () => 'token',
    baseUrl: undefined,
    fetch: async (url) => {
      called = String(url);
      return new Response('{}');
    },
  });
  await client.validate();
  assert.ok(called.startsWith('https://api.themoviedb.org/3/configuration?'), called);
});
