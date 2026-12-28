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
}

export function scoreTitle(clue: TitleClue, result: TitleSummary, hint: MediaType | null, otherTitles: string[] = []): number {
  const name = Math.max(...[result.title, result.originalTitle, ...otherTitles].map((t) => similarity(clue.text, t)));
  // Nomes diferentes demais não são o mesmo título, por mais explícita que seja a menção.
  let score = name < 0.6 ? name * 0.5 : name * (0.55 + 0.45 * clue.strength);
  if (clue.year !== null && result.year !== null) {
    const gap = Math.abs(clue.year - result.year);
    score += gap === 0 ? 0.12 : gap === 1 ? 0.03 : -0.25;
  }
  const media = clue.mediaType ?? hint;
  if (media && media !== result.mediaType) score -= 0.12;
  // Títulos quase sem votos raramente são o assunto de um Reel.
  if (result.voteCount < 20) score -= 0.15;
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
