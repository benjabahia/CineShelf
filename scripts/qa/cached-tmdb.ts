import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { PopularTitle } from '../../src/core/identify/clues';
import { popularTitles } from '../../src/core/identify/popular';
import { TmdbClient } from '../../src/core/tmdb/client';

/** TMDB real, com a chave de .env.local. As respostas ficam em qa-local/tmdb-cache, que o Git ignora. */
export function cachedTmdb(onCall: () => void = () => undefined): { client: TmdbClient; popular(): Promise<PopularTitle[]> } {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const token = process.env.TMDB_TOKEN ?? process.env.EXPO_PUBLIC_TMDB_TOKEN;
  if (!token) throw new Error('Falta a chave do TMDB em .env.local (TMDB_TOKEN=...).');
  mkdirSync('qa-local/tmdb-cache', { recursive: true });
  const client = new TmdbClient({
    credential: () => token,
    fetch: (async (url: string, init: RequestInit) => {
      // O nome do arquivo não pode conter a chave.
      const id = createHash('sha256').update(url.replace(/api_key=[^&]*/, '')).digest('hex').slice(0, 24);
      const path = `qa-local/tmdb-cache/${id}.json`;
      if (existsSync(path)) return new Response(readFileSync(path, 'utf8'));
      onCall();
      const response = await fetch(url, init);
      if (!response.ok) return response;
      const body = await response.text();
      writeFileSync(path, body);
      return new Response(body);
    }) as unknown as typeof fetch,
  });
  return { client, popular: () => popularTitles(client) };
}
