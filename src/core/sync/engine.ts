import type { Store } from '../db/store';
import type { Remote } from './remote';

export interface SyncReport {
  pushed: number;
  pulled: number;
  /** Bibliotecas às quais a pessoa perdeu o acesso desde a última vez. */
  lost: string[];
}

/**
 * Local primeiro: envia alterações pendentes, depois recebe as dos outros.
 * Pode ser interrompida em qualquer ponto; repetir é sempre seguro.
 */
export async function syncAll(store: Store, remote: Remote): Promise<SyncReport> {
  const report: SyncReport = { pushed: 0, pulled: 0, lost: [] };
  const current = await remote.libraries();
  const known = new Set(current.map((l) => l.id));

  for (const local of await store.libraries()) {
    if (local.shared && !known.has(local.id)) {
      await store.forgetSharedLibrary(local.id);
      report.lost.push(local.name);
    }
  }

  for (const library of current) {
    await store.saveSharedLibrary(library.id, library.name, library.role);

    const dirty = await store.dirtyItems(library.id);
    if (dirty.length && library.role !== 'viewer') {
      await remote.push(library.id, dirty);
      await store.markPushed(library.id, dirty.map((d) => ({ key: d.title.key, rev: d.rev })));
      report.pushed += dirty.length;
    }

    let cursor = await store.cursor(library.id);
    for (;;) {
      const page = await remote.pull(library.id, cursor);
      await store.applyRemote(library.id, page.items, page.cursor);
      report.pulled += page.items.length;
      if (!page.more || page.cursor === cursor) break;
      cursor = page.cursor;
    }
  }
  return report;
}
