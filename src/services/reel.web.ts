import type { ReelReader } from '@/core/share/reel-page';

/** O navegador não pode ler páginas de outro site; a versão web serve só para desenvolvimento. */
export const reelReader: ReelReader = { open: async () => null, download: async () => null };
