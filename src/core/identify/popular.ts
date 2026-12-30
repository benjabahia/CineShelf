import type { Catalog } from './identify';
import type { PopularTitle } from './clues';

/**
 * Nomes que o app reconhece sem perguntar ao TMDB: os mais votados de sempre e os mais procurados agora.
 * Sem os lançamentos, "vingadores doutor de steam" não teria com o que ser comparado.
 */
export async function popularTitles(tmdb: Pick<Catalog, 'discover'>): Promise<PopularTitle[]> {
  const pages = await Promise.all(
    (['movie', 'tv'] as const).flatMap((media) => [
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((page) => tmdb.discover(media, { sort_by: 'vote_count.desc', page })),
      ...[1, 2, 3, 4, 5].map((page) => tmdb.discover(media, { sort_by: 'popularity.desc', 'vote_count.gte': 30, page })),
    ]),
  );
  const unique = new Map(pages.flat().map((t) => [t.key, t]));
  return [...unique.values()].map((t) => ({ title: t.title, original: t.originalTitle, mediaType: t.mediaType, year: t.year }));
}
