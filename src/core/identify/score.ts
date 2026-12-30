import { normalize, similarity } from '../text';
import type { MediaType, TitleSummary } from '../types';
import { stemsOf, type Clues, type TitleClue } from './clues';

/**
 * Limites escolhidos com `npm run calibrate`, que mede acertos e erros em tests/corpus.ts.
 * AUTO: acima disso o título entra sozinho na estante. REVIEW: abaixo disso nem é sugerido.
 */
export const AUTO = 0.86;
export const REVIEW = 0.5;
/** Distância mínima até o segundo colocado para não haver dúvida. */
export const MARGIN = 0.08;

export type Level = 'high' | 'medium' | 'low';
export const levelOf = (confidence: number): Level => (confidence >= AUTO ? 'high' : confidence >= 0.68 ? 'medium' : 'low');

/** Dados usados só para conferir uma hipótese; não são guardados na estante. */
export interface Evidence {
  overview: string;
  keywords: string[];
  cast: { name: string; character: string }[];
  crew: string[];
  otherTitles: string[];
}

export interface Match {
  title: TitleSummary;
  confidence: number;
  level: Level;
  /** Trecho que levou a este resultado. */
  clue: string;
  incidental: boolean;
  /** Frases curtas que explicam a escolha. */
  reasons: string[];
  via: 'title' | 'context' | 'learned';
  /** Elenco, direção ou personagem citados conferem com a ficha. */
  confirmed?: boolean;
  /** O Reel apresenta esta obra: "ele se chama…", "assista…". */
  named?: boolean;
}

const ABBREVIATED = /(\p{L}{2,})\.(?=\s|$)/gu;
/** O que buscar quando a tela corta o nome: "Rastros de Seq." → "Rastros de". */
export function searchable(text: string): string {
  const rest = text.replace(ABBREVIATED, ' ').replace(/\s+/g, ' ').trim();
  return normalize(rest).length >= 4 ? rest : text;
}
/** "Cav. dos 7 Reinos" → "O Cavaleiro dos Sete Reinos". */
function shortens(short: string, full: string): boolean {
  if (short.search(ABBREVIATED) < 0) return false;
  const digits: Record<string, string> = { '2': 'dois', '3': 'tres', '4': 'quatro', '5': 'cinco', '6': 'seis', '7': 'sete', '8': 'oito', '9': 'nove' };
  const words = (s: string) => normalize(s).split(' ').map((w) => digits[w] ?? w).filter((w) => !/^(?:o|a|os|as|um|uma|de|do|da|dos|das)$/.test(w));
  const a = words(short);
  const b = words(full);
  return a.length >= 2 && a.length === b.length && a.every((w, i) => b[i]!.startsWith(w));
}

const LINKING = /^(?:o|a|os|as|e|d[eoa]s?|n[oa]s?|em)$/;
const contentWords = (s: string) => normalize(s).split(' ').filter((w) => !LINKING.test(w));
/** "Em Nome do Outro", como se fala, e "Em Nome de Outro", como está no TMDB. */
function sameButLinking(a: string, b: string): boolean {
  const x = contentWords(a);
  return x.length >= 2 && normalize(a) !== normalize(b) && x.join(' ') === contentWords(b).join(' ');
}

const NUMBERS: Record<string, string> = { dois: '2', duas: '2', two: '2', ii: '2', tres: '3', three: '3', iii: '3', quatro: '4', four: '4', iv: '4', cinco: '5', five: '5', v: '5', seis: '6', six: '6', vi: '6', sete: '7', seven: '7', vii: '7', oito: '8', eight: '8', viii: '8', nove: '9', nine: '9', ix: '9', dez: '10', ten: '10' };
/** "Parte 3", "Parte Três" e "Part III" são o mesmo número. */
export const canon = (s: string) => normalize(s).split(' ').map((w) => NUMBERS[w] ?? w);
const numbersOf = (words: string[]) => words.filter((w) => /^\d+$/.test(w)).join(' ');

function likeness(asked: string, title: string): number {
  if (shortens(asked, title) || sameButLinking(asked, title)) return 0.97;
  const a = canon(asked);
  const b = canon(title);
  const score = similarity(a.join(' '), b.join(' '));
  // "Mortal Kombat" e "Mortal Kombat 2" diferem numa letra, mas são filmes diferentes.
  return numbersOf(a) === numbersOf(b) ? score : score * 0.85;
}

/** "Vingadores: Doomsday": metade do nome em português, metade no original. */
export function blends(asked: string, title: TitleSummary): boolean {
  const words = contentWords(asked);
  const pt = new Set(contentWords(title.title));
  const other = new Set(contentWords(title.originalTitle));
  return words.length >= 2 && words.every((w) => w.length >= 4 && (pt.has(w) || other.has(w))) && words.some((w) => !pt.has(w)) && words.some((w) => !other.has(w));
}

export function scoreTitle(clue: TitleClue, result: TitleSummary, hint: MediaType | null, otherTitles: string[] = []): number {
  const name = Math.max(blends(clue.text, result) ? 0.95 : 0, ...[result.title, result.originalTitle, ...otherTitles].map((t) => likeness(clue.text, t)));
  // Nomes diferentes demais não são o mesmo título, por mais explícita que seja a menção.
  let score = name < 0.6 ? name * 0.5 : name * (0.55 + 0.45 * clue.strength);
  if (clue.original) {
    // "OBSESSÃO (Obsession)": o nome original separa obras com o mesmo título e vale até se a tradução mudou.
    const same = Math.max(...[result.originalTitle, result.title, ...otherTitles].map((t) => similarity(clue.original!, t)));
    score = same >= 0.8 ? Math.max(score + 0.06, 0.93 * same) : score - 0.08;
  }
  if (clue.year !== null && result.year !== null) {
    const gap = Math.abs(clue.year - result.year);
    score += gap === 0 ? 0.12 : gap === 1 ? 0.03 : -0.25;
  }
  const media = clue.mediaType ?? hint;
  if (media && media !== result.mediaType) score -= 0.12;
  // Títulos quase sem votos raramente são o assunto de um Reel.
  // Um lançamento, porém, ainda não teve tempo de receber votos.
  if (result.voteCount < 20) score -= (result.year ?? 0) >= new Date().getFullYear() - 1 ? 0.03 : 0.15;
  // O mesmo nome na legenda e na tela, por exemplo, é um sinal forte.
  if (clue.sources.length > 1) score += 0.06 * (clue.sources.length - 1);
  return clamp(score);
}

export const clamp = (n: number) => Math.max(0, Math.min(0.99, n));

export interface Support {
  people: string[];
  characters: string[];
  concepts: string[];
  /** Quantas palavras de conteúdo aparecem também na sinopse. */
  overlap: number;
}

const samePerson = (a: string, b: string) => {
  const x = normalize(a);
  const y = normalize(b);
  return x === y || (x.includes(' ') && similarity(x, y) >= 0.85);
};

/** O que o texto diz e a ficha do título confirma. */
export function supportOf(clues: Clues, people: string[], evidence: Evidence): Support {
  const credits = [...evidence.cast.map((c) => c.name), ...evidence.crew];
  const keywords = new Set(evidence.keywords.map((k) => k.toLowerCase()));
  const overview = ` ${normalize(evidence.overview)} `;
  const own = stemsOf(evidence.overview);
  let overlap = 0;
  for (const s of clues.stems) if (own.has(s)) overlap++;
  return {
    people: people.filter((p) => credits.some((c) => samePerson(p, c))),
    characters: clues.names.filter((n) =>
      normalize(n).length >= 4 &&
      evidence.cast.some((c) => c.character.split('/').some((x) => normalize(x) === normalize(n) || normalize(x).split(' ')[0] === normalize(n))),
    ),
    concepts: clues.concepts
      .filter((c) => c.keywords.some((k) => keywords.has(k)) || c.words.some((w) => overview.includes(w.endsWith('*') ? ` ${w.slice(0, -1)}` : ` ${w} `)))
      .map((c) => c.id),
    overlap,
  };
}

/** Soma confirmações a um título que já foi citado pelo nome. */
export function withSupport(score: number, s: Support, askedPeople: number): number {
  let next = score + 0.1 * Math.min(2, s.people.length) + 0.08 * Math.min(1, s.characters.length) + 0.05 * Math.min(2, s.concepts.length);
  if (s.overlap >= 2) next += 0.04;
  // O texto fala de alguém que não participou desta obra.
  if (askedPeople > 0 && s.people.length === 0) next -= 0.05;
  return clamp(next);
}

/** Pontua uma obra que não foi citada pelo nome, só descrita. Pistas independentes se acumulam. */
export function scoreContext(s: Support): number {
  const weights = [
    ...s.people.map(() => 0.45),
    ...s.characters.slice(0, 2).map(() => 0.45),
    ...s.concepts.slice(0, 4).map(() => 0.38),
    ...Array.from({ length: Math.min(3, Math.max(0, s.overlap - 1)) }, () => 0.12),
  ];
  return clamp(1 - weights.reduce((rest, w) => rest * (1 - w), 1));
}
