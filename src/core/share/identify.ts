import { similarity } from '../text';
import type { TitleSummary } from '../types';
import { extractTitles, type Candidate } from './extract-titles';

export interface Match {
  title: TitleSummary;
  candidate: string;
  confidence: number;
}

export interface Identification {
  /** Preenchido somente quando não há dúvida razoável. */
  certain: TitleSummary | null;
  matches: Match[];
  /** Texto sugerido para a busca manual. */
  suggestedQuery: string;
}

export interface Searcher {
  search(query: string): Promise<TitleSummary[]>;
}

const CERTAIN = 0.86;
const PLAUSIBLE = 0.5;

export function scoreMatch(candidate: Candidate, result: TitleSummary): number {
  const name = Math.max(
    similarity(candidate.text, result.title),
    similarity(candidate.text, result.originalTitle),
  );
  let score = name * (0.55 + 0.45 * candidate.strength);
  if (candidate.year !== null && result.year !== null) {
    const gap = Math.abs(candidate.year - result.year);
    score += gap === 0 ? 0.12 : gap === 1 ? 0.03 : -0.25;
  }
  if (candidate.mediaType && candidate.mediaType !== result.mediaType) score -= 0.12;
  // Títulos quase sem votos raramente são o assunto de um Reel.
  if (result.voteCount < 20) score -= 0.15;
  return Math.max(0, Math.min(1, score));
}

export async function identify(text: string, tmdb: Searcher): Promise<Identification> {
  const candidates = extractTitles(text);
  const best = new Map<string, Match>();
  const perCandidate = await Promise.all(
    candidates.map(async (candidate) => {
      const results = await tmdb.search(candidate.text);
      const scored = results
        .slice(0, 8)
        .map((title) => ({ title, candidate: candidate.text, confidence: scoreMatch(candidate, title) }))
        .sort((a, b) => b.confidence - a.confidence || b.title.popularity - a.title.popularity);
      return { candidate, scored };
    }),
  );
  for (const m of perCandidate.flatMap((p) => p.scored)) {
    const previous = best.get(m.title.key);
    if (m.confidence >= PLAUSIBLE && (!previous || previous.confidence < m.confidence)) best.set(m.title.key, m);
  }
  const matches = [...best.values()]
    .sort((a, b) => b.confidence - a.confidence || b.title.popularity - a.title.popularity)
    .slice(0, 12);

  // Certeza exige uma única obra: várias menções fortes indicam uma lista, e
  // homônimos com pontuação próxima (refilmagens) precisam de confirmação.
  const [first, second] = matches;
  const strongCandidates = new Set(matches.filter((m) => m.confidence >= CERTAIN).map((m) => m.candidate));
  const certain =
    first && first.confidence >= CERTAIN && strongCandidates.size === 1 &&
    (!second || first.confidence - second.confidence >= 0.08)
      ? first.title
      : null;

  return { certain, matches, suggestedQuery: candidates[0]?.text ?? '' };
}
