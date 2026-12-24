import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Store } from '@/core/db/store';

export async function shareBackup(store: Store): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `cineshelf-backup-${day}.json`);
  await file.write(JSON.stringify(await store.exportBackup()));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Backup do CineShelf' });
}

/** Devolve quantos títulos novos entraram, ou null se a pessoa cancelou. */
export async function restoreBackup(store: Store): Promise<number | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  let data: unknown;
  try {
    data = JSON.parse(await picked.result.text());
  } catch {
    throw new Error('Este arquivo não é um backup do CineShelf.');
  }
  return store.importBackup(data);
}
