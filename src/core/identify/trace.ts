import type { LinkMethod, SharedLink, TitleKey } from '../types';
import type { Catalog, Identification } from './identify';
import type { Correction } from './learning';
import type { SourceKind } from './clues';
import { AUTO, MARGIN, type Match } from './score';

/** Mude sempre que uma regra de identificação mudar: os resultados de versões diferentes não se comparam. */
export const ALGORITHM = '2026.12.29-c';

export interface TracedCandidate {
  key: TitleKey;
  title: string;
  year: number | null;
  confidence: number;
  level: Match['level'];
  clue: string;
  incidental: boolean;
  via: Match['via'];
  named: boolean;
  confirmed: boolean;
  reasons: string[];
}

export interface TracedQuery {
  kind: 'title' | 'person' | 'keyword' | 'discover' | 'credits' | 'evidence';
  query: string;
  results: number;
  /** Primeiros resultados, na ordem do TMDB. */
  top: string[];
}

/** Uma passada completa: a legenda primeiro, depois a tela, depois a fala. */
export interface TracedStage {
  sources: SourceKind[];
  kind: Identification['kind'];
  complete: boolean;
  why: string;
  candidates: TracedCandidate[];
  queries: TracedQuery[];
  ms: number;
}

export interface Trace {
  algorithm: string;
  /** Perfil público que postou o Reel. */
  profile?: string | null;
  stages: TracedStage[];
}

/** Anota as consultas sem mudar nenhuma resposta. */
export function recorded<T extends Catalog>(catalog: T, queries: TracedQuery[]): Catalog {
  const note = <R>(kind: TracedQuery['kind'], query: string, list: R[], name: (r: R) => string): R[] => {
    queries.push({ kind, query, results: list.length, top: list.slice(0, 5).map(name) });
    return list;
  };
  const named = (r: { name: string }) => r.name;
  const titled = (t: { title: string; year: number | null }) => `${t.title} (${t.year ?? '?'})`;
  return {
    search: async (q) => note('title', q, await catalog.search(q), titled),
    searchPeople: async (q) => note('person', q, await catalog.searchPeople(q), named),
    searchKeywords: async (q) => note('keyword', q, await catalog.searchKeywords(q), named),
    personTitles: async (id) => note('credits', String(id), await catalog.personTitles(id), titled),
    discover: async (media, params) => note('discover', `${media} ${JSON.stringify(params)}`, await catalog.discover(media, params), titled),
    evidence: async (media, id) => {
      const found = await catalog.evidence(media, id);
      queries.push({ kind: 'evidence', query: `${media}:${id}`, results: 1, top: [] });
      return found;
    },
  };
}

const percent = (n: number) => `${Math.round(n * 100)}%`;

/** Por que o app salvou, perguntou ou desistiu, em uma frase. */
export function explainDecision({ kind, matches }: Pick<Identification, 'kind' | 'matches'>): string {
  const main = matches.filter((m) => !m.incidental);
  const [first, second] = main;
  if (kind === 'none' || !matches.length) return 'Nenhum título passou do mínimo de confiança.';
  if (!first) return 'Só apareceram títulos citados como comparação.';
  if (kind === 'list') return `O Reel foi lido como lista: ${main.length} títulos, ${main.filter((m) => m.level === 'high').length} com confiança alta.`;
  const lead = `${first.title.title} com ${percent(first.confidence)}`;
  if (kind === 'auto') return `${lead}, acima do limite de ${percent(AUTO)} e sem concorrente próximo.`;
  if (first.confidence < AUTO) return `${lead}, abaixo do limite de ${percent(AUTO)} para salvar sozinho.`;
  return second && first.confidence - second.confidence < MARGIN
    ? `${lead}, mas ${second.title.title} ficou perto demais (${percent(second.confidence)}).`
    : `${lead}, mas outros títulos deixaram dúvida.`;
}

export const traced = (m: Match): TracedCandidate => ({
  key: m.title.key,
  title: m.title.title,
  year: m.title.year,
  confidence: Math.round(m.confidence * 1000) / 1000,
  level: m.level,
  clue: m.clue,
  incidental: m.incidental,
  via: m.via,
  named: !!m.named,
  confirmed: !!m.confirmed,
  reasons: m.reasons,
});

export interface Diagnostic {
  app: 'cineshelf-diagnostico';
  version: 1;
  exportedAt: number;
  algorithm: string | null;
  reel: { url: string | null; receivedAt: number; caption: string; screen: string | null; speech: string | null };
  evidence: LinkMethod[];
  stages: TracedStage[];
  decision: {
    status: SharedLink['status'];
    phase: SharedLink['phase'];
    isList: boolean;
    why: string;
    savedKeys: TitleKey[];
    error: string | null;
  };
  /** O que a pessoa respondeu, quando corrigiu. */
  correction: Pick<Correction, 'kind' | 'wrongTitle' | 'createdAt'> & { right: string } | null;
}

/** Só existe quando a pessoa pede. Não leva chaves, conta, biblioteca nem avaliações. */
export function buildDiagnostic(link: SharedLink, trace: Trace | null, correction: Correction | null, now = Date.now()): Diagnostic {
  return {
    app: 'cineshelf-diagnostico',
    version: 1,
    exportedAt: now,
    algorithm: trace?.algorithm ?? null,
    reel: { url: link.url, receivedAt: link.receivedAt, caption: link.text, screen: link.ocr, speech: link.speech },
    evidence: link.methods,
    stages: trace?.stages ?? [],
    decision: {
      status: link.status,
      phase: link.phase,
      isList: link.isList,
      why: trace?.stages.at(-1)?.why ?? 'Sem registro: este Reel foi analisado por uma versão anterior.',
      savedKeys: link.titleKeys,
      error: link.error,
    },
    correction: correction && { kind: correction.kind, wrongTitle: correction.wrongTitle, createdAt: correction.createdAt, right: correction.right.title },
  };
}
