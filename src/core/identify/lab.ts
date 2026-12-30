import type { SharedLink, TitleKey } from '../types';
import { AI_PROMPT, compareWithRules, readWithAi, withAi, type Agreement, type AiReader, type AiVerdict } from './ai';
import type { PopularTitle, Source } from './clues';
import { decide, identify, type Catalog, type Identification } from './identify';
import type { Match } from './score';
import { ALGORITHM, traced, type TracedCandidate } from './trace';

/** Comparação entre as regras do app e a IA do aparelho, com as mesmas pistas. Não grava nada na estante. */

export interface LabSide {
  kind: Identification['kind'];
  candidates: TracedCandidate[];
  /** O primeiro é um dos títulos que a pessoa confirmou. null = não há resposta conhecida. */
  first: boolean | null;
  /** Salvaria sozinho, e o que salvaria. */
  auto: boolean;
}

export interface LabRow {
  url: string | null;
  /** Títulos na estante por causa deste Reel. Só vale como resposta certa se a pessoa conferiu. */
  truth: TitleKey[];
  sources: Source[];
  rules: LabSide;
  ai: { verdict: AiVerdict | null; error: string | null; ms: number; agreement: Agreement | null };
  withAi: LabSide | null;
  apple: { text: string | null; ms: number; error: string | null } | null;
  withApple: LabSide | null;
}

export interface LabReport {
  app: 'cineshelf-comparacao';
  version: 1;
  at: number;
  algorithm: string;
  prompt: string;
  rows: LabRow[];
}

export interface LabDeps {
  catalog: Catalog;
  ai: AiReader;
  popular: PopularTitle[];
  /** Transcreve de novo com o recurso da Apple. null = não há. */
  apple?(link: SharedLink): Promise<{ text: string | null; ms: number; error: string | null } | null>;
  onProgress?(done: number, total: number): void;
  stopped?(): boolean;
}

const sourcesOf = (link: SharedLink, speech = link.speech): Source[] =>
  ([['text', link.text], ['ocr', link.ocr], ['speech', speech]] as const).flatMap(([kind, text]) => (text ? [{ kind, text }] : []));

/** Reels com pistas guardadas, do mais novo para o mais antigo. */
export const labLinks = (links: SharedLink[], limit = 20): SharedLink[] => links.filter((l) => l.status !== 'dismissed' && sourcesOf(l).length).slice(0, limit);

function side(kind: Identification['kind'], matches: Match[], truth: TitleKey[]): LabSide {
  const first = matches.find((m) => !m.incidental);
  return { kind, candidates: matches.slice(0, 8).map(traced), first: truth.length ? !!first && truth.includes(first.title.key) : null, auto: kind === 'auto' };
}

export async function runLab(links: SharedLink[], d: LabDeps): Promise<LabReport> {
  const rows: LabRow[] = [];
  for (const link of links) {
    if (d.stopped?.()) break;
    d.onProgress?.(rows.length, links.length);
    const truth = link.status === 'linked' ? link.titleKeys : [];
    const sources = sourcesOf(link);
    // Como na fila do app, com a busca por som. Sem correções anteriores: elas já conhecem a resposta e favoreceriam as regras.
    const options = { popular: d.popular, corrections: [], bySound: true };
    const rules = await identify(sources, d.catalog, options);
    const { verdict, error, ms } = await readWithAi(sources, d.ai, d.catalog);
    const mixed = verdict && withAi(rules.matches, verdict);
    const apple = (await d.apple?.(link)) ?? null;
    const heard = apple?.text ? await identify(sourcesOf(link, apple.text), d.catalog, options) : null;
    rows.push({
      url: link.url,
      truth,
      sources,
      rules: side(rules.kind, rules.matches, truth),
      ai: { verdict, error, ms, agreement: verdict && compareWithRules(rules.matches, verdict) },
      withAi: mixed && side(decide(mixed, rules.kind === 'list'), mixed, truth),
      apple,
      withApple: heard && side(heard.kind, heard.matches, truth),
    });
  }
  d.onProgress?.(rows.length, links.length);
  return { app: 'cineshelf-comparacao', version: 1, at: Date.now(), algorithm: ALGORITHM, prompt: AI_PROMPT, rows };
}

export interface LabScore {
  /** Reels com resposta conhecida e com leitura dos dois lados. */
  compared: number;
  first: number;
  saved: number;
  savedWrong: number;
}

/** Os dois lados são contados nos mesmos Reels: senão, um erro da IA pareceria vantagem das regras. */
export function scoreLab(rows: LabRow[], other: 'withAi' | 'withApple' = 'withAi'): { rules: LabScore; other: LabScore; failed: number } {
  const both = rows.filter((r) => r.truth.length && r[other]);
  const count = (pick: (r: LabRow) => LabSide): LabScore => {
    const sides = both.map(pick);
    return { compared: sides.length, first: sides.filter((s) => s.first).length, saved: sides.filter((s) => s.auto).length, savedWrong: sides.filter((s) => s.auto && !s.first).length };
  };
  return { rules: count((r) => r.rules), other: count((r) => r[other]!), failed: rows.filter((r) => !r[other]).length };
}
