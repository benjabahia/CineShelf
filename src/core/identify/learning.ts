import { normalize } from '../text';
import type { TitleKey, TitleSummary } from '../types';
import { stemsOf } from './clues';
import type { MistakeDetail } from './mistakes';
import { AUTO, clamp, levelOf, type Match } from './score';

/** wrong: trocou um título salvo; missed: nada foi achado; ambiguous: escolheu entre candidatos. */
export type CorrectionKind = 'wrong' | 'missed' | 'ambiguous';

export interface Correction {
  id: string;
  linkId: string;
  text: string;
  kind: CorrectionKind;
  wrongKey: TitleKey | null;
  wrongTitle: string | null;
  right: TitleSummary;
  createdAt: number;
  /** Correções feitas em versões anteriores não têm. */
  detail?: MistakeDetail | null;
}

/** Palavras que caracterizam um texto, incluindo hashtags e nomes curtos. */
function features(text: string): Set<string> {
  const out = stemsOf(text);
  for (const m of text.matchAll(/#([\p{L}\p{N}_]+)/gu)) out.add(normalize(m[1]!));
  return out;
}

/** Quanto dois textos se parecem; menos de 3 palavras em comum não diz nada. */
export function contextOverlap(a: string, b: string): number {
  const x = features(a);
  const y = features(b);
  let shared = 0;
  for (const f of x) if (y.has(f)) shared++;
  return shared < 3 ? 0 : (2 * shared) / (x.size + y.size);
}

const SIMILAR = 0.5;

/**
 * Usa correções anteriores só em textos parecidos com o corrigido. Uma correção
 * isolada vira sugestão; só duas ou mais, de Reels diferentes, permitem salvar sozinho.
 */
export function applyCorrections(text: string, matches: Match[], corrections: Correction[]): Match[] {
  const votes = new Map<TitleKey, { title: TitleSummary; links: Set<string> }>();
  const rejected = new Set<TitleKey>();
  for (const c of corrections) {
    if (contextOverlap(text, c.text) < SIMILAR) continue;
    const vote = votes.get(c.right.key) ?? { title: c.right, links: new Set<string>() };
    vote.links.add(c.linkId);
    votes.set(c.right.key, vote);
    if (c.wrongKey) rejected.add(c.wrongKey);
  }
  if (!votes.size) return matches;

  const next = matches.map((m) => {
    if (rejected.has(m.title.key) && !votes.has(m.title.key)) {
      const confidence = clamp(m.confidence - 0.2);
      return { ...m, confidence, level: levelOf(confidence), reasons: [...m.reasons, 'Você já corrigiu um caso parecido'] };
    }
    return m;
  });
  for (const [key, vote] of votes) {
    const repeated = vote.links.size >= 2;
    const old = next.find((m) => m.title.key === key);
    const base = old ? old.confidence + (repeated ? 0.25 : 0.15) : repeated ? 0.88 : 0.7;
    const ceiling = repeated ? 0.95 : Math.max(old?.confidence ?? 0, AUTO - 0.01);
    const confidence = clamp(Math.min(base, ceiling));
    const match: Match = {
      title: vote.title,
      clue: old?.clue ?? '',
      incidental: false,
      via: old?.via ?? 'learned',
      confidence,
      level: levelOf(confidence),
      reasons: [...(old?.reasons ?? []), 'Você escolheu este título em um caso parecido'],
    };
    if (old) next[next.indexOf(old)] = match;
    else next.push(match);
  }
  return next.sort((a, b) => b.confidence - a.confidence);
}
