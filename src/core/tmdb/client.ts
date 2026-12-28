import type { Evidence } from '../identify/score';
import {
  makeKey,
  type CastMember,
  type MediaType,
  type Named,
  type Provider,
  type ProviderKind,
  type Providers,
  type Title,
  type TitleSummary,
} from '../types';

export type TmdbErrorKind = 'no-key' | 'bad-key' | 'offline' | 'rate-limit' | 'not-found' | 'server';

const MESSAGES: Record<TmdbErrorKind, string> = {
  'no-key': 'Configure sua chave gratuita do TMDB em Ajustes.',
  'bad-key': 'O TMDB recusou a chave. Confira em Ajustes.',
  offline: 'Sem conexão com o TMDB. Verifique a internet.',
  'rate-limit': 'Muitas buscas seguidas. Aguarde alguns segundos.',
  'not-found': 'Título não encontrado no TMDB.',
  server: 'O TMDB está instável. Tente de novo em instantes.',
};

export class TmdbError extends Error {
  constructor(readonly kind: TmdbErrorKind) {
    super(MESSAGES[kind]);
    this.name = 'TmdbError';
  }
}

const IMAGE_BASE = 'https://image.tmdb.org/t/p/';
export type ImageSize = 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original';

export function imageUrl(path: string | null | undefined, size: ImageSize): string | null {
  return path ? `${IMAGE_BASE}${size}${path}` : null;
}

// Formatos parciais da API: só os campos usados, todos tratados como opcionais.
interface RawSummary {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
}
interface RawPerson {
  id: number;
  name: string;
  character?: string;
  job?: string;
  profile_path?: string | null;
}
interface RawProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
  display_priority?: number;
}
type RawRegion = { link?: string } & Partial<Record<ProviderKind, RawProvider[]>>;
interface RawImage {
  file_path: string;
  iso_639_1: string | null;
  vote_average?: number;
  vote_count?: number;
}
interface RawDetails extends RawSummary {
  tagline?: string;
  runtime?: number | null;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  genres?: { id: number; name: string }[];
  created_by?: RawPerson[];
  credits?: { cast?: RawPerson[]; crew?: RawPerson[] };
  keywords?: { keywords?: { id: number; name: string }[]; results?: { id: number; name: string }[] };
  images?: { posters?: RawImage[] };
  alternative_titles?: { titles?: { title: string }[]; results?: { title: string }[] };
  'watch/providers'?: { results?: Record<string, RawRegion> };
}

const yearOf = (date?: string) => (date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null);

export function toSummary(raw: RawSummary, fallback?: MediaType): TitleSummary | null {
  const mediaType = (raw.media_type ?? fallback) as MediaType;
  const title = raw.title ?? raw.name;
  if ((mediaType !== 'movie' && mediaType !== 'tv') || !title) return null;
  return {
    key: makeKey(mediaType, raw.id),
    mediaType,
    tmdbId: raw.id,
    title,
    originalTitle: raw.original_title ?? raw.original_name ?? title,
    year: yearOf(raw.release_date ?? raw.first_air_date),
    overview: raw.overview ?? '',
    poster: raw.poster_path ?? null,
    backdrop: raw.backdrop_path ?? null,
    genreIds: raw.genre_ids ?? [],
    voteAverage: raw.vote_average ?? 0,
    voteCount: raw.vote_count ?? 0,
    popularity: raw.popularity ?? 0,
  };
}

/** Pôster mais bem votado em um idioma; null significa sem texto. */
function bestPoster(raw: RawDetails, language: string | null): string | null {
  const [best] = (raw.images?.posters ?? [])
    .filter((p) => p.iso_639_1 === language)
    .sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0) || (b.vote_count ?? 0) - (a.vote_count ?? 0));
  return best?.file_path ?? null;
}

export function toProviders(raw: RawDetails['watch/providers'], region: string): Providers {
  const br = raw?.results?.[region];
  const list: Provider[] = [];
  const seen = new Set<number>();
  for (const kind of ['flatrate', 'free', 'ads', 'rent', 'buy'] as const) {
    for (const p of [...(br?.[kind] ?? [])].sort((a, b) => (a.display_priority ?? 0) - (b.display_priority ?? 0))) {
      if (seen.has(p.provider_id)) continue;
      seen.add(p.provider_id);
      list.push({ id: p.provider_id, name: p.provider_name, logo: p.logo_path ?? null, kind });
    }
  }
  return { link: br?.link ?? null, list };
}

const named = ({ id, name }: { id: number; name: string }) => ({ id, name });

export function toTitle(raw: RawDetails, mediaType: MediaType, region: string, now: number): Title {
  const summary = toSummary(raw, mediaType);
  if (!summary) throw new TmdbError('not-found');
  const cast: CastMember[] = (raw.credits?.cast ?? []).slice(0, 12).map((p) => ({
    ...named(p),
    character: p.character ?? '',
    photo: p.profile_path ?? null,
  }));
  const directors =
    mediaType === 'movie'
      ? (raw.credits?.crew ?? []).filter((p) => p.job === 'Director').map(named)
      : (raw.created_by ?? []).map(named);
  return {
    key: summary.key,
    mediaType,
    tmdbId: raw.id,
    title: summary.title,
    originalTitle: summary.originalTitle,
    year: summary.year,
    overview: summary.overview,
    tagline: raw.tagline ?? '',
    // Prefere o pôster em português; sem ele, o padrão do TMDB.
    poster: bestPoster(raw, 'pt') ?? summary.poster,
    backdrop: summary.backdrop,
    art: bestPoster(raw, null),
    runtime: raw.runtime || null,
    seasons: raw.number_of_seasons ?? null,
    episodes: raw.number_of_episodes ?? null,
    genres: (raw.genres ?? []).map(named),
    cast,
    directors,
    keywords: (raw.keywords?.keywords ?? raw.keywords?.results ?? []).slice(0, 25).map(named),
    voteAverage: summary.voteAverage,
    voteCount: summary.voteCount,
    providers: toProviders(raw['watch/providers'], region),
    refreshedAt: now,
  };
}

export interface TmdbOptions {
  /** Token de leitura (v4) ou chave v3. Lido a cada chamada, pois pode mudar em Ajustes. */
  credential: () => string | null;
  baseUrl?: string;
  fetch?: typeof fetch;
  language?: string;
  region?: string;
  retryDelayMs?: number;
}

export type DiscoverParams = Record<string, string | number>;

export class TmdbClient {
  private readonly o: Required<TmdbOptions>;

  constructor(options: TmdbOptions) {
    this.o = {
      fetch: (...args) => fetch(...args),
      language: 'pt-BR',
      region: 'BR',
      retryDelayMs: 1200,
      ...options,
      // Depois do spread: o build passa `undefined` quando não há endereço próprio.
      baseUrl: options.baseUrl ?? 'https://api.themoviedb.org/3',
    };
  }

  private async get<T>(path: string, params: DiscoverParams = {}, attempt = 0): Promise<T> {
    const credential = this.o.credential()?.trim();
    if (!credential) throw new TmdbError('no-key');
    const isV3 = /^[a-f0-9]{32}$/i.test(credential);
    const query = Object.entries({ language: this.o.language, ...params, ...(isV3 && { api_key: credential }) })
      .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
      .join('&');
    let response: Response;
    try {
      response = await this.o.fetch(`${this.o.baseUrl}${path}?${query}`, {
        headers: { accept: 'application/json', ...(!isV3 && { authorization: `Bearer ${credential}` }) },
      });
    } catch {
      throw new TmdbError('offline');
    }
    if (response.ok) return (await response.json()) as T;
    if (response.status === 429 && attempt === 0) {
      await new Promise((r) => setTimeout(r, this.o.retryDelayMs));
      return this.get(path, params, 1);
    }
    if (response.status === 401 || response.status === 403) throw new TmdbError('bad-key');
    if (response.status === 404) throw new TmdbError('not-found');
    throw new TmdbError(response.status === 429 ? 'rate-limit' : 'server');
  }

  private async list(path: string, params: DiscoverParams, media?: MediaType): Promise<TitleSummary[]> {
    const raw = await this.get<{ results?: RawSummary[] }>(path, params);
    return (raw.results ?? []).map((r) => toSummary(r, media)).filter((t): t is TitleSummary => t !== null);
  }

  /** Confere a credencial com uma chamada leve. */
  async validate(): Promise<void> {
    await this.get('/configuration');
  }

  /** Filmes e séries juntos; pessoas são descartadas. */
  async search(query: string): Promise<TitleSummary[]> {
    const q = query.trim();
    return q ? this.list('/search/multi', { query: q, include_adult: 'false' }) : [];
  }

  async details(mediaType: MediaType, id: number, now = Date.now()): Promise<Title> {
    const raw = await this.get<RawDetails>(`/${mediaType}/${id}`, {
      append_to_response: 'credits,keywords,images,watch/providers',
      include_image_language: 'pt,en,null',
    });
    return toTitle(raw, mediaType, this.o.region, now);
  }

  /** Dados para conferir uma hipótese de identificação. */
  async evidence(mediaType: MediaType, id: number): Promise<Evidence> {
    const raw = await this.get<RawDetails>(`/${mediaType}/${id}`, { append_to_response: 'credits,keywords,alternative_titles' });
    return {
      overview: raw.overview ?? '',
      keywords: (raw.keywords?.keywords ?? raw.keywords?.results ?? []).map((k) => k.name),
      cast: (raw.credits?.cast ?? []).slice(0, 40).map((p) => ({ name: p.name, character: p.character ?? '' })),
      crew: [...(raw.credits?.crew ?? []).filter((p) => p.job === 'Director'), ...(raw.created_by ?? [])].map((p) => p.name),
      otherTitles: (raw.alternative_titles?.titles ?? raw.alternative_titles?.results ?? []).map((t) => t.title),
    };
  }

  async searchPeople(name: string): Promise<(Named & { popularity: number })[]> {
    const raw = await this.get<{ results?: { id: number; name: string; popularity?: number }[] }>('/search/person', { query: name, include_adult: 'false' });
    return (raw.results ?? []).map((p) => ({ id: p.id, name: p.name, popularity: p.popularity ?? 0 }));
  }

  async searchKeywords(name: string): Promise<Named[]> {
    const raw = await this.get<{ results?: Named[] }>('/search/keyword', { query: name });
    return (raw.results ?? []).map(named);
  }

  /** Obras em que a pessoa atuou, dirigiu ou criou. */
  async personTitles(personId: number): Promise<TitleSummary[]> {
    const raw = await this.get<{ cast?: RawSummary[]; crew?: (RawSummary & { job?: string })[] }>(`/person/${personId}/combined_credits`);
    const crew = (raw.crew ?? []).filter((c) => c.job === 'Director' || c.job === 'Creator');
    return [...(raw.cast ?? []), ...crew].map((r) => toSummary(r)).filter((t): t is TitleSummary => t !== null);
  }

  recommendations(mediaType: MediaType, id: number): Promise<TitleSummary[]> {
    return this.list(`/${mediaType}/${id}/recommendations`, {}, mediaType);
  }

  discover(mediaType: MediaType, params: DiscoverParams): Promise<TitleSummary[]> {
    return this.list(
      `/discover/${mediaType}`,
      { include_adult: 'false', sort_by: 'vote_average.desc', 'vote_count.gte': 300, ...params },
      mediaType,
    );
  }
}
