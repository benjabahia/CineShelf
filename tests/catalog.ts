import type { PopularTitle } from '../src/core/identify/clues';
import { TmdbClient } from '../src/core/tmdb/client';
import { respond } from '../scripts/mock-tmdb.mjs';

/** Cliente real do TMDB respondido pelo catálogo de mentira, sem rede. */
export function mockTmdb(onCall: (url: string) => void = () => undefined): TmdbClient {
  return new TmdbClient({
    credential: () => 'mock',
    baseUrl: 'http://mock/3',
    fetch: (async (url: string) => {
      onCall(url);
      const { status, body } = respond(url, 'Bearer mock');
      return new Response(JSON.stringify(body), { status });
    }) as unknown as typeof fetch,
  });
}

export async function mockPopular(tmdb = mockTmdb()): Promise<PopularTitle[]> {
  const lists = await Promise.all([tmdb.discover('movie', {}), tmdb.discover('tv', {})]);
  return lists.flat().map((t) => ({ title: t.title, original: t.originalTitle, mediaType: t.mediaType, year: t.year }));
}
