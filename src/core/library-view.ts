import type { Named, ShelfItem } from './types';
import { normalize } from './text';

export type Section = 'all' | 'movies' | 'series' | 'unwatched' | 'watched' | 'favorites';
export type Sort = 'added' | 'year' | 'title' | 'rating';

export const SECTIONS: { id: Section; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'movies', label: 'Filmes' },
  { id: 'series', label: 'Séries' },
  { id: 'unwatched', label: 'Para assistir' },
  { id: 'watched', label: 'Assistidos' },
  { id: 'favorites', label: 'Favoritos' },
];

export const SORTS: { id: Sort; label: string }[] = [
  { id: 'added', label: 'Adicionados' },
  { id: 'year', label: 'Ano' },
  { id: 'rating', label: 'Minha nota' },
  { id: 'title', label: 'A–Z' },
];

export interface ViewOptions {
  section: Section;
  sort: Sort;
  /** Direção natural de cada ordenação (recentes primeiro, A–Z) quando false. */
  reversed: boolean;
  genreId: number | null;
  query: string;
}

const inSection: Record<Section, (i: ShelfItem) => boolean> = {
  all: () => true,
  movies: (i) => i.title.mediaType === 'movie',
  series: (i) => i.title.mediaType === 'tv',
  unwatched: (i) => !i.state.watched,
  watched: (i) => i.state.watched,
  favorites: (i) => i.state.favorite,
};

const byAdded = (a: ShelfItem, b: ShelfItem) => b.addedAt - a.addedAt;
const comparators: Record<Sort, (a: ShelfItem, b: ShelfItem) => number> = {
  added: byAdded,
  year: (a, b) => (b.title.year ?? 0) - (a.title.year ?? 0) || byAdded(a, b),
  rating: (a, b) => (b.state.rating ?? 0) - (a.state.rating ?? 0) || byAdded(a, b),
  title: (a, b) => a.title.title.localeCompare(b.title.title, 'pt-BR'),
};

export function viewItems(items: ShelfItem[], o: ViewOptions): ShelfItem[] {
  const q = normalize(o.query);
  const result = items
    .filter(inSection[o.section])
    .filter((i) => o.genreId === null || i.title.genres.some((g) => g.id === o.genreId))
    .filter((i) => !q || normalize(`${i.title.title} ${i.title.originalTitle}`).includes(q))
    .sort(comparators[o.sort]);
  return o.reversed ? result.reverse() : result;
}

/** Gêneros presentes, do mais ao menos frequente. */
export function genresOf(items: ShelfItem[]): Named[] {
  const count = new Map<number, { genre: Named; n: number }>();
  for (const g of items.flatMap((i) => i.title.genres)) {
    const entry = count.get(g.id) ?? { genre: g, n: 0 };
    entry.n++;
    count.set(g.id, entry);
  }
  return [...count.values()].sort((a, b) => b.n - a.n).map((e) => e.genre);
}

export function formatRuntime(minutes: number | null): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function lengthLabel(t: {
  mediaType: string;
  runtime: number | null;
  seasons: number | null;
  episodes: number | null;
}): string | null {
  if (t.mediaType === 'movie') return formatRuntime(t.runtime);
  return (
    [
      t.seasons ? plural(t.seasons, 'temporada', 'temporadas') : null,
      t.episodes ? plural(t.episodes, 'episódio', 'episódios') : null,
    ]
      .filter(Boolean)
      .join(' · ') || null
  );
}
