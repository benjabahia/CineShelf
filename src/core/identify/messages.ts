import type { LinkPhase, SharedLink } from '../types';
import type { QueueResult } from './queue';

/** Texto dos avisos, dentro e fora do app. `place` já traz a preposição: "à sua estante". */
export function resultMessage({ outcome, titles, link }: Pick<QueueResult, 'outcome' | 'titles'> & { link: Pick<SharedLink, 'isList'> }, place: string): string {
  const [first] = titles;
  if (outcome === 'added' && first) return `Identificamos ${first.title} e adicionamos ${place}.`;
  if (outcome === 'exists' && first) return `${first.title} já estava na estante. O Reel foi guardado.`;
  if (outcome === 'review') {
    return link.isList && titles.length > 1
      ? `Encontramos ${titles.length} títulos neste Reel. Toque para revisar.`
      : 'Encontramos um possível título. Toque para confirmar.';
  }
  if (outcome === 'failed') return 'A análise de um Reel falhou. Toque para tentar de novo.';
  return 'Não conseguimos identificar este conteúdo. Toque para pesquisar.';
}

const PHASES: Record<LinkPhase, string> = {
  queued: 'Aguardando processamento',
  reel: 'Abrindo o Reel',
  text: 'Analisando o texto',
  video: 'Baixando o Reel',
  ocr: 'Lendo a tela',
  model: 'Baixando o modelo de voz (só na primeira vez)',
  speech: 'Transcrevendo o áudio',
  tmdb: 'Consultando o TMDB',
  review: 'Aguardando confirmação',
  unknown: 'Não identificado',
  failed: 'Erro de processamento',
  done: 'Identificado',
};

export function phaseLabel(link: Pick<SharedLink, 'phase' | 'status'>): string {
  return link.status === 'dismissed' ? 'Ignorado' : PHASES[link.phase];
}

export const isWorking = (link: Pick<SharedLink, 'phase' | 'status'>): boolean =>
  link.status === 'pending' && ['queued', 'reel', 'text', 'video', 'ocr', 'model', 'speech', 'tmdb'].includes(link.phase);

const METHODS = {
  link: 'mesmo Reel de antes',
  caption: 'legenda',
  text: 'texto',
  ocr: 'textos da tela',
  speech: 'áudio',
  context: 'contexto',
  learned: 'suas correções',
  manual: 'busca manual',
} as const;
export const methodsLabel = (link: Pick<SharedLink, 'methods'>): string => link.methods.map((m) => METHODS[m]).join(', ');
