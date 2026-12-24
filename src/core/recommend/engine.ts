import type { DiscoverParams } from '../tmdb/client';
import type { MediaType, Named, ShelfItem, TitleKey, TitleSummary } from '../types';

export interface Source {
  recommendations(mediaType: MediaType, id: number): Promise<TitleSummary[]>;
  discover(mediaType: MediaType, params: DiscoverParams): Promise<TitleSummary[]>;
}

export interface Recommendation {
  title: TitleSummary;
  score: number;
  reason: string;
}

type Weights = Map<number, { name: string; weight: number }>;

export interface Taste {
  genres: Weights;
  directors: Weights;
  cast: Weights;
  keywords: Weights;
  media: Record<MediaType, number>;
}

/** Quanto cada título diz sobre o gosto da pessoa; notas baixas pesam contra. */
export function affinity(item: ShelfItem): number {
  const { favorite, rating } = item.state;
  if (rating !== null) return (rating - 2.5) * 0.8 + (favorite ? 1 : 0);
  return favorite ? 2 : 1;
}

export function buildTaste(items: ShelfItem[]): Taste {
  const taste: Taste = {
    genres: new Map(),
    directors: new Map(),
    cast: new Map(),
    keywords: new Map(),
    media: { movie: 0, tv: 0 },
  };
  const bump = (map: Weights, list: Named[], amount: number) => {
    for (const { id, name } of list) {
      map.set(id, { name, weight: (map.get(id)?.weight ?? 0) + amount });
    }
  };
  for (const item of items) {
    const w = affinity(item);
    const t = item.title;
    bump(taste.genres, t.genres, w / Math.sqrt(t.genres.length || 1));
    bump(taste.directors, t.directors, w);
    bump(taste.cast, t.cast.slice(0, 5), w);
    bump(taste.keywords, t.keywords, w);
    if (w > 0) taste.media[t.mediaType] += w;
  }
  return taste;
}

export const top = (map: Weights, n: number, min = 0) =>
  [...map.entries()]
    .map(([id, v]) => ({ id, ...v }))
    .filter((e) => e.weight > min)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n);

/** Similaridade de cosseno entre os gêneros do candidato e o gosto. */
export function genreFit(genreIds: number[], genres: Weights): number {
  if (!genreIds.length) return 0;
  let dot = 0;
  let norm = 0;
  for (const { weight } of genres.values()) norm += weight * weight;
  for (const id of genreIds) dot += genres.get(id)?.weight ?? 0;
  return norm ? dot / (Math.sqrt(norm) * Math.sqrt(genreIds.length)) : 0;
}

/** Média ponderada: poucos votos puxam a nota para a média geral. */
const quality = (t: TitleSummary) => (t.voteAverage * t.voteCount + 6.5 * 300) / (t.voteCount + 300) / 10;

type Signal = 'similar' | 'director' | 'keyword' | 'cast' | 'genre';
const SIGNAL: Record<Signal, number> = { similar: 0.2, director: 0.3, keyword: 0.16, cast: 0.14, genre: 0.05 };

export async function recommend(items: ShelfItem[], source: Source, limit = 30): Promise<Recommendation[]> {
  if (!items.length) return [];
  const taste = buildTaste(items);
  const owned = new Set<TitleKey>(items.map((i) => i.title.key));
  const seeds = items
    .filter((i) => affinity(i) > 0)
    .sort((a, b) => affinity(b) - affinity(a) || b.addedAt - a.addedAt)
    .slice(0, 6);
  const mainMedia: MediaType = taste.media.tv > taste.media.movie ? 'tv' : 'movie';

  const queries: { signal: Signal; reason: string; run: () => Promise<TitleSummary[]> }[] = [];
  for (const { title } of seeds) {
    queries.push({
      signal: 'similar',
      reason: `Porque você salvou ${title.title}`,
      run: () => source.recommendations(title.mediaType, title.tmdbId),
    });
  }
  for (const d of top(taste.directors, 2)) {
    queries.push({
      signal: 'director',
      reason: `Da filmografia de ${d.name}`,
      run: () => source.discover('movie', { with_crew: d.id, 'vote_count.gte': 100 }),
    });
  }
  // Atores e temas só contam quando se repetem em mais de um título.
  for (const a of top(taste.cast, 2, 1.5)) {
    queries.push({
      signal: 'cast',
      reason: `Com ${a.name}`,
      run: () => source.discover('movie', { with_cast: a.id }),
    });
  }
  const themes = top(taste.keywords, 4, 1.5);
  if (themes.length) {
    queries.push({
      signal: 'keyword',
      reason: 'Temas que se repetem na sua estante',
      run: () => source.discover(mainMedia, { with_keywords: themes.map((k) => k.id).join('|') }),
    });
  }
  const genres = top(taste.genres, 2);
  if (genres.length) {
    queries.push({
      signal: 'genre',
      reason: `Bem avaliado em ${genres.map((g) => g.name).join(' e ')}`,
      run: () => source.discover(mainMedia, { with_genres: genres.map((g) => g.id).join(',') }),
    });
  }

  const settled = await Promise.allSettled(queries.map((q) => q.run()));
  if (settled.every((r) => r.status === 'rejected')) throw (settled[0] as PromiseRejectedResult).reason;

  const pool = new Map<TitleKey, { title: TitleSummary; boost: number; reason: string; best: number }>();
  settled.forEach((result, qi) => {
    if (result.status === 'rejected') return;
    const { signal, reason } = queries[qi]!;
    result.value.forEach((title, rank) => {
      if (owned.has(title.key) || !title.poster) return;
      const gain = SIGNAL[signal] * (1 - 0.5 * (rank / Math.max(1, result.value.length)));
      const entry = pool.get(title.key) ?? { title, boost: 0, reason, best: 0 };
      entry.boost += gain;
      if (gain > entry.best) {
        entry.best = gain;
        entry.reason = reason;
      }
      pool.set(title.key, entry);
    });
  });

  const ranked = [...pool.values()]
    .map(({ title, boost, reason }) => ({
      title,
      reason,
      score: 0.45 * genreFit(title.genreIds, taste.genres) + Math.min(0.5, boost) + 0.3 * quality(title),
    }))
    .sort((a, b) => b.score - a.score);

  // Diversidade: cada repetição do mesmo motivo perde força.
  const used = new Map<string, number>();
  const picked: Recommendation[] = [];
  while (ranked.length && picked.length < limit) {
    let bestIndex = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < ranked.length; i++) {
      const adjusted = ranked[i]!.score - 0.04 * (used.get(ranked[i]!.reason) ?? 0);
      if (adjusted > bestScore) {
        bestScore = adjusted;
        bestIndex = i;
      }
    }
    const [next] = ranked.splice(bestIndex, 1);
    used.set(next!.reason, (used.get(next!.reason) ?? 0) + 1);
    picked.push(next!);
  }
  return picked;
}
