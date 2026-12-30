import type { SharedMedia } from '../types';

/** Leitura da página que o Instagram oferece para incorporar um Reel público em outros sites. */

export interface ReelPage {
  caption: string;
  /** Endereço temporário do vídeo. null = foto, ou vídeo que o Instagram só mostra no app dele. */
  videoUrl: string | null;
  /** Capa do Reel ou a própria foto. */
  imageUrl: string | null;
  isVideo: boolean;
  seconds: number | null;
  author?: string | null;
}

export const DOWNLOAD_PREFIX = 'reel-';
/** Vídeo que o próprio app baixou, e não um arquivo escolhido pela pessoa. */
export const isDownloaded = (media: SharedMedia): boolean => media.uri.startsWith(DOWNLOAD_PREFIX);

export interface ReelReader {
  /** null = o Instagram não mostra este Reel a visitantes. */
  open(url: string): Promise<ReelPage | null>;
  /** Baixa o vídeo ou, na falta dele, a capa. */
  download(page: ReelPage): Promise<SharedMedia | null>;
}

export class ReelError extends Error {
  constructor(
    readonly kind: 'offline' | 'busy',
    message: string,
  ) {
    super(message);
  }
}

// Em "/share/reel/…" o código é outro, válido só para redirecionar.
const CODE = /instagram\.com\/(?!share\/)(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]{5,})/i;

export const reelCode = (url: string | null): string | null => (url && CODE.exec(url)?.[1]) || null;
export const embedUrl = (code: string): string => `https://www.instagram.com/reel/${code}/embed/captioned/`;

type Json = { [key: string]: Json } | Json[] | string | number | boolean | null | undefined;
const at = (value: Json, ...path: (string | number)[]): Json =>
  path.reduce<Json>((v, key) => (v && typeof v === 'object' ? (v as Record<string | number, Json>)[key] : undefined), value);

// Só os servidores de mídia do próprio Instagram.
const ownMedia = (url: unknown): string | null =>
  typeof url === 'string' && /^https:\/\/[\w.-]+\.(?:cdninstagram\.com|fbcdn\.net)\//.test(url) ? url : null;
const cover = (html: string): string | null => {
  const tag = /<img[^>]*class="EmbeddedMediaImage"[^>]*>/.exec(html)?.[0];
  return ownMedia(tag && /\ssrc="([^"]+)"/.exec(tag)?.[1]?.replace(/&amp;/g, '&'));
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };

/** Foto, ou vídeo não liberado: a legenda e a imagem vêm no próprio HTML. */
function parsePhoto(html: string): ReelPage | null {
  const block = /class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments/.exec(html)?.[1];
  const imageUrl = cover(html);
  const caption = (block ?? '')
    .replace(/<a class="CaptionUsername"[\s\S]*?<\/a>/, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(x?)([\da-f]+);/gi, (_, hex: string, n: string) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (all, name: string) => ENTITIES[name] ?? all)
    .trim();
  const isVideo = /data-media-type="GraphVideo"/.test(html);
  return caption || imageUrl ? { caption, videoUrl: null, imageUrl, isVideo, seconds: null } : null;
}

/** null = a página não traz o conteúdo: perfil privado, Reel apagado, pedido de login ou mudança no Instagram. */
export function parseReelPage(html: string): ReelPage | null {
  const raw = /"contextJSON":("(?:[^"\\]|\\.)*")/.exec(html)?.[1];
  if (!raw) return parsePhoto(html);
  let media: Json;
  try {
    media = at(JSON.parse(JSON.parse(raw) as string) as Json, 'gql_data', 'shortcode_media');
  } catch {
    return null;
  }
  if (!media) return parsePhoto(html);
  const caption = at(media, 'edge_media_to_caption', 'edges', 0, 'node', 'text');
  // Em um carrossel, vale o primeiro vídeo.
  const children = at(media, 'edge_sidecar_to_children', 'edges');
  const video = [media, ...(Array.isArray(children) ? children.map((c) => at(c, 'node')) : [])].find((m) => typeof at(m, 'video_url') === 'string');
  const url = at(video, 'video_url');
  const seconds = at(video, 'video_duration');
  const author = at(media, 'owner', 'username');
  return {
    caption: typeof caption === 'string' ? caption.trim() : '',
    videoUrl: ownMedia(url),
    imageUrl: cover(html) ?? ownMedia(at(media, 'display_url')),
    isVideo: !!url || /data-media-type="GraphVideo"/.test(html),
    seconds: typeof seconds === 'number' ? seconds : null,
    author: typeof author === 'string' ? author : null,
  };
}
