import { normalize } from '../text';
import type { MediaType } from '../types';

export interface Candidate {
  text: string;
  year: number | null;
  mediaType: MediaType | null;
  /** 0 a 1: quão explícita é a menção no texto. */
  strength: number;
}

const GENERIC = new Set(
  (
    'filme filmes serie series cinema movie movies film films tvshow tvseries netflix primevideo prime amazonprime ' +
    'amazonprimevideo disney disneyplus disneymais hbo hbomax max appletv appletvplus globoplay paramount paramountplus ' +
    'star starplus hulu streaming reels reel reelsinstagram reelsbrasil instagram insta instagood explore explorar fyp ' +
    'foryou foryoupage viral viralreels trending trend dica dicas dicadefilme dicasdefilmes dicadeserie dicasdeseries ' +
    'indicacao indicacoes recomendacao recomendacoes filmesparaassistir seriesparaassistir oqueassistir assistir ' +
    'suspense terror horror drama comedia romance acao aventura ficcao ficcaocientifica scifi thriller misterio anime ' +
    'documentario dorama kdrama cinefilo cinefilos cinefilia cinephile filmmaker filmlovers movielover movienight ' +
    'filmaco top lancamento lancamentos estreia trailer trailers cena cenas scene brasil love amor edit edits humor meme memes'
  ).split(' '),
);

const STOP_LINE =
  /\b(segue|siga|salva|salve|salvar|curte|curta|coment|compartilh|link na bio|marca|marque|assista|assistam|assistir|voc[eê]s?|qual|quais|melhor(es)?|filmes|s[eé]ries|recomend|indica|follow|save|share|like|watch|movies)\b/i;

const LABEL =
  /(?:^|[\s•·|\-–—])(nome d[oa] (?:filme|s[eé]rie)|nome|t[ií]tulo|filme|s[eé]rie|movie|film|series|tv show|title)\s*[:：]\s*([^\n|•]+)/gi;
const AFTER_LABEL = /(?<=\p{L}{3}|\d{4}\)?)[.!?]\s+|,\s+(?=(?:com|d[oae]|dirigid|estrelad|que|uma?|with|by|from|starring)\b)|\s+com\s+(?=\p{Lu})/u;
const EMOJI_LINE = /^\s*(?:🎬|🎥|📽️?|🍿|🎞️?|📺)\s*(.+)$/gmu;
const QUOTED = /[“"«‘]([^“”"«»‘’\n]{2,70})[”"»’]/g;
const WITH_YEAR = /([\p{Lu}\p{N}][^\n()[\]:;!?"“”•|]{0,70}?)\s*[([]\s*((?:19|20)\d{2})\s*[)\]]/gu;
const NUMBERED = /^\s*(?:\d{1,2}\s*[.)\-–ºª]|\d️⃣|[•\-–▪️✅👉]+)\s*(.+)$/gmu;
/** "da série #harrypotter" */
const KIND_TAG = /(filme|s[eé]rie|movie|series)\s+#([\p{L}\p{N}_]+)/giu;
const HASHTAG = /#([\p{L}\p{N}_]+)/gu;

function mediaHint(s: string): MediaType | null {
  if (/s[eé]rie|tv show/i.test(s)) return 'tv';
  if (/filme|movie|film/i.test(s)) return 'movie';
  return null;
}

function clean(raw: string): { text: string; year: number | null } {
  let s = raw
    .replace(/[@#][\p{L}\p{N}_.]+/gu, ' ')
    .replace(/\p{Extended_Pictographic}|[\uFE0F\u200D\u20E3]/gu, ' ');
  const y = /[([]?\b((?:19|20)\d{2})\b[)\]]?\s*$/.exec(s.trim());
  let year: number | null = null;
  // "1917" ou "2012" sozinhos são títulos, não anos.
  if (y && s.trim().length > y[0].length) {
    year = Number(y[1]);
    s = s.trim().slice(0, -y[0].length);
  }
  const text = s
    .replace(/\s+/g, ' ')
    .replace(/^[\s"“”'‘’«»*_\-–—:.,|]+|[\s"“”'‘’«»*_\-–—:.,|]+$/g, '')
    // Descarta complementos comuns: "Título - Netflix", "Título | Suspense".
    .replace(/\s+[-–—|]\s+.*$/, '')
    .trim();
  return { text, year };
}

function splitHashtag(tag: string): string {
  return tag
    .replace(/_/g, ' ')
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .trim();
}

/**
 * Procura títulos citados em uma legenda usando apenas padrões de texto.
 * Devolve candidatos sem repetição, do mais ao menos explícito.
 */
export function extractTitles(text: string, limit = 6): Candidate[] {
  const found = new Map<string, Candidate>();
  const add = (raw: string, strength: number, mediaType: MediaType | null = null, forcedYear?: number) => {
    const { text: title, year } = clean(raw);
    const key = normalize(title);
    if (!key || key.length > 70 || GENERIC.has(key.replace(/ /g, '')) || key.split(' ').length > 10) return;
    if (key.length < 2 && !/\d/.test(key)) return;
    const next: Candidate = { text: title, year: forcedYear ?? year, mediaType, strength };
    const previous = found.get(key);
    if (!previous) found.set(key, next);
    else {
      found.set(key, {
        text: previous.text,
        year: previous.year ?? next.year,
        mediaType: previous.mediaType ?? next.mediaType,
        strength: Math.min(1, Math.max(previous.strength, strength) + 0.05),
      });
    }
  };

  // "Filme: Duna, com Fulano. Assista!" termina no nome, não no fim da linha.
  for (const m of text.matchAll(LABEL)) add(m[2]!.split(AFTER_LABEL)[0]!, 0.95, mediaHint(m[1]!));
  for (const m of text.matchAll(WITH_YEAR)) {
    const last = m[1]!.split(/\s[-–—]\s|:\s|\d\s*[.)]\s+/).pop()!;
    add(last, 0.9, null, Number(m[2]));
  }
  for (const m of text.matchAll(QUOTED)) add(m[1]!, 0.85);
  for (const m of text.matchAll(EMOJI_LINE)) {
    // "🎬 Em Nome do Outro, do mesmo diretor de Um Contratempo"
    const name = m[1]!.split(AFTER_LABEL)[0]!.split(/,\s+(?=\p{Ll})/u)[0]!.replace(/\s*\([^)\d]*\)\s*$/, '');
    if (!STOP_LINE.test(name)) add(name, name === m[1] ? 0.75 : 0.88);
  }
  for (const m of text.matchAll(KIND_TAG)) add(splitHashtag(m[2]!), 0.7, mediaHint(m[1]!));
  for (const m of text.matchAll(NUMBERED)) if (!STOP_LINE.test(m[1]!)) add(m[1]!, 0.65);
  for (const m of text.matchAll(HASHTAG)) add(splitHashtag(m[1]!), 0.45);

  const firstLine = text.split('\n').map((l) => l.trim()).find(Boolean);
  if (firstLine && firstLine.split(/\s+/).length <= 7 && !STOP_LINE.test(firstLine)) add(firstLine, 0.6);

  return [...found.values()].sort((a, b) => b.strength - a.strength).slice(0, limit);
}
