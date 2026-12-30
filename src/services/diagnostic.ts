import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Store } from '@/core/db/store';
import { buildDiagnostic } from '@/core/identify/trace';

const PREFIX = 'cineshelf-diagnostico-';

/** Abre a folha de partilha do sistema com o registro de uma análise. Só roda quando a pessoa toca no botão. */
export async function shareDiagnostic(store: Store, linkId: string): Promise<void> {
  const link = await store.link(linkId);
  if (!link) throw new Error('Este Reel não está mais no histórico.');
  const correction = (await store.corrections()).find((c) => c.linkId === linkId) ?? null;
  // Os anteriores já foram entregues ou desistidos: o conteúdo de um Reel não fica esquecido na pasta.
  for (const old of Paths.cache.list()) if (old instanceof File && old.name.startsWith(PREFIX)) await old.delete();
  const file = new File(Paths.cache, `${PREFIX}${new Date().toISOString().slice(0, 16).replace(/\D/g, '')}.json`);
  await file.write(JSON.stringify(buildDiagnostic(link, await store.trace(linkId), correction), null, 1));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Diagnóstico do CineShelf' });
}
