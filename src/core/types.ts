export type MediaType = 'movie' | 'tv';

/** Chave única e estável de um título: "movie:27205" ou "tv:1396". */
export type TitleKey = `${MediaType}:${number}`;

export interface Named {
  id: number;
  name: string;
}

export interface CastMember extends Named {
  character: string;
  photo: string | null;
}

export type ProviderKind = 'flatrate' | 'free' | 'ads' | 'rent' | 'buy';

export interface Provider extends Named {
  logo: string | null;
  kind: ProviderKind;
}

export interface Providers {
  link: string | null;
  list: Provider[];
}

/** Metadados completos de um título, independentes de biblioteca. */
export interface Title {
  key: TitleKey;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  originalTitle: string;
  year: number | null;
  overview: string;
  tagline: string;
  poster: string | null;
  backdrop: string | null;
  /** Pôster sem texto, para fundos em tela cheia. */
  art: string | null;
  runtime: number | null;
  seasons: number | null;
  episodes: number | null;
  genres: Named[];
  cast: CastMember[];
  /** Direção (filmes) ou criação (séries). */
  directors: Named[];
  keywords: Named[];
  voteAverage: number;
  voteCount: number;
  /** null = ainda não consultado; list vazia = sem oferta conhecida no Brasil. */
  providers: Providers | null;
  /** Epoch ms da última consulta ao TMDB. 0 = snapshot recebido por sincronização. */
  refreshedAt: number;
}

/** Resultado resumido de busca ou recomendação. */
export interface TitleSummary {
  key: TitleKey;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  originalTitle: string;
  year: number | null;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  genreIds: number[];
  voteAverage: number;
  voteCount: number;
  popularity: number;
}

/** Estado individual: nunca sai do aparelho, nem em bibliotecas compartilhadas. */
export interface PersonalState {
  watched: boolean;
  watchedAt: number | null;
  favorite: boolean;
  /** 1 a 5, ou null. */
  rating: number | null;
}

export interface ShelfItem {
  title: Title;
  libraryId: string;
  addedAt: number;
  addedByName: string | null;
  reelUrl: string | null;
  state: PersonalState;
}

export type Role = 'owner' | 'editor' | 'viewer';

export interface Library {
  id: string;
  name: string;
  role: Role;
  shared: boolean;
}

export type LinkStatus = 'pending' | 'linked' | 'dismissed';

/**
 * Onde a partilha está na fila. text, ocr, speech e tmdb só aparecem enquanto
 * a etapa roda de verdade; os demais são estados de espera ou de chegada.
 */
export type LinkPhase = 'queued' | 'reel' | 'text' | 'video' | 'ocr' | 'model' | 'speech' | 'tmdb' | 'review' | 'unknown' | 'failed' | 'done';

/** Etapas que de fato contribuíram ou foram executadas. */
export type LinkMethod = 'link' | 'caption' | 'text' | 'ocr' | 'speech' | 'context' | 'learned' | 'manual';

export interface SharedMedia {
  uri: string;
  kind: 'image' | 'video';
}

export interface Suggestion {
  title: TitleSummary;
  level: 'high' | 'medium' | 'low';
  /** Citado só como comparação. */
  incidental: boolean;
  reasons: string[];
}

export interface SharedLink {
  id: string;
  url: string | null;
  text: string;
  status: LinkStatus;
  /** Primeiro título associado. Um Reel com vários títulos tem todos em titleKeys. */
  titleKey: TitleKey | null;
  titleKeys: TitleKey[];
  receivedAt: number;
  phase: LinkPhase;
  attempts: number;
  /** Só tenta de novo a partir deste instante. */
  nextTryAt: number;
  error: string | null;
  methods: LinkMethod[];
  /** Veio como lista: os títulos muito prováveis já aparecem marcados. */
  isList: boolean;
  suggestions: Suggestion[];
  media: SharedMedia | null;
  /** Texto lido na imagem ou no vídeo. null = não houve leitura. */
  ocr: string | null;
  /** Transcrição. null = não houve; "" = áudio sem fala. */
  speech: string | null;
  /** Biblioteca ativa na hora da partilha. */
  libraryId: string;
}

export const PERSONAL_LIBRARY = 'personal';

export const EMPTY_STATE: PersonalState = {
  watched: false,
  watchedAt: null,
  favorite: false,
  rating: null,
};

export function makeKey(mediaType: MediaType, id: number): TitleKey {
  return `${mediaType}:${id}`;
}

export function parseKey(key: string): { mediaType: MediaType; tmdbId: number } | null {
  const m = /^(movie|tv):(\d+)$/.exec(key);
  return m ? { mediaType: m[1] as MediaType, tmdbId: Number(m[2]) } : null;
}

/** Confere a forma de um título vindo de fora (sincronização ou backup). */
export function isTitle(value: unknown): value is Title {
  const t = value as Partial<Title> | null;
  return (
    typeof t === 'object' &&
    t !== null &&
    typeof t.title === 'string' &&
    typeof t.overview === 'string' &&
    typeof t.voteAverage === 'number' &&
    typeof t.refreshedAt === 'number' &&
    t.key === `${t.mediaType}:${t.tmdbId}` &&
    parseKey(t.key) !== null &&
    [t.genres, t.cast, t.directors, t.keywords].every(Array.isArray) &&
    (t.providers === null || Array.isArray(t.providers?.list))
  );
}
