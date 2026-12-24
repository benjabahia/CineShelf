import { DatabaseSync } from 'node:sqlite';
import type { Db } from '../src/core/db/db';
import { Store } from '../src/core/db/store';
import { makeKey, type MediaType, type Title, type TitleSummary } from '../src/core/types';

export function nodeDb(path = ':memory:'): Db & { close(): void } {
  const db = new DatabaseSync(path);
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params = []) => Number(db.prepare(sql).run(...params).changes),
    all: async <T>(sql: string, params: (string | number | null)[] = []) => db.prepare(sql).all(...params) as T[],
    close: () => db.close(),
  };
}

export const openStore = () => Store.open(nodeDb());

export function title(id: number, name: string, extra: Partial<Title> = {}): Title {
  const mediaType: MediaType = extra.mediaType ?? 'movie';
  return {
    key: makeKey(mediaType, id), mediaType, tmdbId: id, title: name, originalTitle: name, year: 2010,
    overview: '', tagline: '', poster: '/p.jpg', backdrop: null, art: null, runtime: 100, seasons: null, episodes: null,
    genres: [], cast: [], directors: [], keywords: [], voteAverage: 8, voteCount: 1000, providers: null,
    refreshedAt: 1, ...extra,
  };
}

export function summary(id: number, name: string, extra: Partial<TitleSummary> = {}): TitleSummary {
  const mediaType: MediaType = extra.mediaType ?? 'movie';
  return {
    key: makeKey(mediaType, id), mediaType, tmdbId: id, title: name, originalTitle: name, year: 2010,
    overview: '', poster: '/p.jpg', backdrop: null, genreIds: [], voteAverage: 7.5, voteCount: 2000,
    popularity: 10, ...extra,
  };
}
