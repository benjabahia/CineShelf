import { normalize, similarity } from '../text';
import type { LinkMethod, SharedLink, TitleSummary } from '../types';
import type { Correction } from './learning';
import { heardNames } from './phonetic';
import type { Trace } from './trace';

/**
 * comparison: o certo foi tratado como simples comparação. ranking: estava entre as opções, mas não em primeiro.
 * not-searched: o nome estava no Reel e o app não o reconheceu. transcription: o nome foi ouvido com outra escrita.
 * absent: o nome não aparece nas pistas lidas.
 */
export type MistakeType = 'comparison' | 'ranking' | 'not-searched' | 'transcription' | 'absent';

/** O que se sabia quando a pessoa corrigiu. Fica só no aparelho e some junto com a correção. */
export interface MistakeDetail {
  type: MistakeType;
  /** O que o app tinha respondido, e com que confiança. */
  initial: { title: string; confidence: number | null } | null;
  evidence: LinkMethod[];
  profile: string | null;
  algorithm: string | null;
}

export const MISTAKE_LABEL: Record<MistakeType, string> = {
  comparison: 'confundiu recomendação com comparação',
  ranking: 'deixou o certo atrás de outro',
  'not-searched': 'não reconheceu um nome que estava no Reel',
  transcription: 'ouviu o nome com outra escrita',
  absent: 'o nome não estava nas pistas',
};

export function describeMistake(link: SharedLink, trace: Trace | null, right: TitleSummary, wrongTitle: string | null): MistakeDetail {
  const last = trace?.stages.at(-1);
  const candidate = last?.candidates.find((c) => c.key === right.key) ?? link.suggestions.find((s) => s.title.key === right.key);
  const names = [right.title, right.originalTitle];
  const text = ` ${normalize([link.text, link.ocr, link.speech].filter(Boolean).join('\n'))} `;
  const type: MistakeType = candidate
    ? candidate.incidental ? 'comparison' : 'ranking'
    : names.some((n) => normalize(n).length >= 2 && text.includes(` ${normalize(n)} `)) ? 'not-searched'
    : link.speech && heardNames(link.speech, names).length ? 'transcription'
    : 'absent';
  const lead = last?.candidates.find((c) => !c.incidental);
  const initial = wrongTitle ?? lead?.title ?? null;
  return {
    type,
    initial: initial === null ? null : { title: initial, confidence: lead && similarity(lead.title, initial) === 1 ? lead.confidence : null },
    evidence: link.methods,
    profile: trace?.profile ?? null,
    algorithm: trace?.algorithm ?? null,
  };
}

export interface MistakePattern {
  type: MistakeType;
  count: number;
  profiles: string[];
  /** open: ainda acontece nesta versão. fixed: só em versões anteriores. returned: sumiu numa versão e voltou. */
  state: 'open' | 'fixed' | 'returned';
}

/** Agrupa os erros para investigação. Nada daqui muda regra: um caso isolado não vira regra. */
export function mistakePatterns(corrections: Correction[], algorithm: string): MistakePattern[] {
  const versions = [...new Set(corrections.flatMap((c) => c.detail?.algorithm ?? []))].filter((v) => v !== algorithm).sort();
  const groups = new Map<MistakeType, MistakeDetail[]>();
  for (const { detail } of corrections) if (detail) groups.set(detail.type, [...(groups.get(detail.type) ?? []), detail]);
  return [...groups]
    .map(([type, list]): MistakePattern => {
      const seen = new Set(list.map((d) => d.algorithm));
      const first = versions.findIndex((v) => seen.has(v));
      const gap = first >= 0 && versions.slice(first).some((v) => !seen.has(v));
      return {
        type,
        count: list.length,
        profiles: [...new Set(list.flatMap((d) => d.profile ?? []))],
        state: !seen.has(algorithm) ? 'fixed' : gap ? 'returned' : 'open',
      };
    })
    .sort((a, b) => b.count - a.count);
}
