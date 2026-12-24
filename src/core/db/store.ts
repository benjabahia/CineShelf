import {
  EMPTY_STATE,
  PERSONAL_LIBRARY,
  isTitle,
  type Library,
  type LinkStatus,
  type PersonalState,
  type Role,
  type SharedLink,
  type ShelfItem,
  type Title,
  type TitleKey,
} from '../types';
import { transaction, type Db } from './db';
import { migrate } from './schema';

interface ItemRow {
  library_id: string;
  title_key: TitleKey;
  added_at: number;
  added_by_name: string | null;
  reel_url: string | null;
  deleted: number;
  dirty: number;
  rev: number;
}
interface StateRow {
  title_key: TitleKey;
  watched: number;
  watched_at: number | null;
  favorite: number;
  rating: number | null;
}
interface LinkRow {
  id: string;
  url: string | null;
  text: string;
  status: LinkStatus;
  title_key: TitleKey | null;
  received_at: number;
}

export interface DirtyItem {
  libraryId: string;
  title: Title;
  addedAt: number;
  addedByName: string | null;
  reelUrl: string | null;
  deleted: boolean;
  rev: number;
}

export interface RemoteItem {
  title: Title;
  addedAt: number;
  addedByName: string | null;
  reelUrl: string | null;
  deleted: boolean;
}

export interface Backup {
  app: 'cineshelf';
  version: 1;
  exportedAt: number;
  titles: Title[];
  items: { key: TitleKey; addedAt: number; reelUrl: string | null }[];
  states: (PersonalState & { key: TitleKey })[];
  links: SharedLink[];
}

const toState = (r: StateRow): PersonalState => ({
  watched: r.watched === 1,
  watchedAt: r.watched_at,
  favorite: r.favorite === 1,
  rating: r.rating,
});

const toLink = (r: LinkRow): SharedLink => ({
  id: r.id,
  url: r.url,
  text: r.text,
  status: r.status,
  titleKey: r.title_key,
  receivedAt: r.received_at,
});

/** Único ponto de leitura e escrita dos dados locais. */
export class Store {
  private constructor(private readonly db: Db) {}

  static async open(db: Db): Promise<Store> {
    await migrate(db);
    return new Store(db);
  }

  // ---------------------------------------------------------------- títulos

  async upsertTitle(title: Title): Promise<void> {
    // Um snapshot sincronizado (refreshedAt 0) nunca sobrescreve dados mais novos.
    await this.db.run(
      `INSERT INTO titles (key, data, refreshed_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET data = excluded.data, refreshed_at = excluded.refreshed_at
       WHERE excluded.refreshed_at >= titles.refreshed_at`,
      [title.key, JSON.stringify(title), title.refreshedAt],
    );
  }

  async getTitle(key: TitleKey): Promise<Title | null> {
    const [row] = await this.db.all<{ data: string }>('SELECT data FROM titles WHERE key = ?', [key]);
    return row ? (JSON.parse(row.data) as Title) : null;
  }

  async staleTitles(before: number, limit: number): Promise<TitleKey[]> {
    const rows = await this.db.all<{ key: TitleKey }>(
      `SELECT key FROM titles WHERE refreshed_at < ?
         AND key IN (SELECT title_key FROM items WHERE deleted = 0)
       ORDER BY refreshed_at LIMIT ?`,
      [before, limit],
    );
    return rows.map((r) => r.key);
  }

  // ------------------------------------------------------------ bibliotecas

  async libraries(): Promise<Library[]> {
    const rows = await this.db.all<{ id: string; name: string; role: Role; shared: number }>(
      'SELECT id, name, role, shared FROM libraries ORDER BY shared, created_at',
    );
    return rows.map((r) => ({ id: r.id, name: r.name, role: r.role, shared: r.shared === 1 }));
  }

  async saveSharedLibrary(id: string, name: string, role: Role, now = Date.now()): Promise<void> {
    await this.db.run(
      `INSERT INTO libraries (id, name, role, shared, created_at) VALUES (?, ?, ?, 1, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, role = excluded.role`,
      [id, name, role, now],
    );
  }

  async forgetSharedLibrary(id: string): Promise<void> {
    if (id === PERSONAL_LIBRARY) throw new Error('A biblioteca pessoal não pode ser removida.');
    await transaction(this.db, async () => {
      await this.db.run('DELETE FROM items WHERE library_id = ?', [id]);
      await this.db.run('DELETE FROM libraries WHERE id = ? AND shared = 1', [id]);
    });
  }

  async cursor(libraryId: string): Promise<string | null> {
    const [row] = await this.db.all<{ cursor: string | null }>(
      'SELECT cursor FROM libraries WHERE id = ?',
      [libraryId],
    );
    return row?.cursor ?? null;
  }

  // ------------------------------------------------------------------ itens

  async items(libraryId: string): Promise<ShelfItem[]> {
    const rows = await this.db.all<ItemRow & { data: string } & Omit<StateRow, 'title_key'>>(
      `SELECT i.*, t.data, s.watched, s.watched_at, s.favorite, s.rating
         FROM items i
         JOIN titles t ON t.key = i.title_key
         LEFT JOIN states s ON s.title_key = i.title_key
        WHERE i.library_id = ? AND i.deleted = 0
        ORDER BY i.added_at DESC`,
      [libraryId],
    );
    return rows.map((r) => ({
      title: JSON.parse(r.data) as Title,
      libraryId: r.library_id,
      addedAt: r.added_at,
      addedByName: r.added_by_name,
      reelUrl: r.reel_url,
      state: toState({ ...r, title_key: r.title_key }),
    }));
  }

  /**
   * Adiciona o título à biblioteca. Se ele já estiver lá, nada é duplicado:
   * apenas o link do Reel é preenchido quando estava vazio.
   */
  async addItem(
    libraryId: string,
    title: Title,
    opts: { reelUrl?: string | null; addedByName?: string | null; now?: number } = {},
  ): Promise<'added' | 'exists'> {
    const now = opts.now ?? Date.now();
    return transaction(this.db, async () => {
      const library = await this.requireWritable(libraryId);
      await this.upsertTitle(title);
      const [row] = await this.db.all<ItemRow>(
        'SELECT * FROM items WHERE library_id = ? AND title_key = ?',
        [libraryId, title.key],
      );
      const dirty = library.shared ? 1 : 0;
      if (row && row.deleted === 0) {
        if (!row.reel_url && opts.reelUrl) {
          await this.db.run(
            'UPDATE items SET reel_url = ?, dirty = ?, rev = rev + 1 WHERE library_id = ? AND title_key = ?',
            [opts.reelUrl, dirty, libraryId, title.key],
          );
        }
        return 'exists';
      }
      await this.db.run(
        `INSERT INTO items (library_id, title_key, added_at, added_by_name, reel_url, deleted, dirty)
         VALUES (?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT(library_id, title_key) DO UPDATE SET
           added_at = excluded.added_at, added_by_name = excluded.added_by_name,
           reel_url = excluded.reel_url, deleted = 0, dirty = excluded.dirty, rev = items.rev + 1`,
        [libraryId, title.key, now, opts.addedByName ?? null, opts.reelUrl ?? null, dirty],
      );
      return 'added';
    });
  }

  async removeItem(libraryId: string, key: TitleKey): Promise<void> {
    await transaction(this.db, async () => {
      const library = await this.requireWritable(libraryId);
      if (library.shared) {
        // Exclusão lógica, para que a remoção também seja sincronizada.
        await this.db.run(
          'UPDATE items SET deleted = 1, dirty = 1, rev = rev + 1 WHERE library_id = ? AND title_key = ?',
          [libraryId, key],
        );
      } else {
        await this.db.run('DELETE FROM items WHERE library_id = ? AND title_key = ?', [libraryId, key]);
      }
    });
  }

  async librariesWith(key: TitleKey): Promise<string[]> {
    const rows = await this.db.all<{ library_id: string }>(
      'SELECT library_id FROM items WHERE title_key = ? AND deleted = 0',
      [key],
    );
    return rows.map((r) => r.library_id);
  }

  private async requireWritable(libraryId: string): Promise<Library> {
    const library = (await this.libraries()).find((l) => l.id === libraryId);
    if (!library) throw new Error('Biblioteca não encontrada.');
    if (library.role === 'viewer') throw new Error('Você só tem permissão para ver esta biblioteca.');
    return library;
  }

  // ------------------------------------------------------ estado individual

  async state(key: TitleKey): Promise<PersonalState> {
    const [row] = await this.db.all<StateRow>('SELECT * FROM states WHERE title_key = ?', [key]);
    return row ? toState(row) : EMPTY_STATE;
  }

  async setState(key: TitleKey, patch: Partial<PersonalState>, now = Date.now()): Promise<PersonalState> {
    return transaction(this.db, async () => {
      const next = { ...(await this.state(key)), ...patch };
      if (patch.watched !== undefined && patch.watchedAt === undefined) {
        next.watchedAt = patch.watched ? now : null;
      }
      if (next.rating !== null && (next.rating < 1 || next.rating > 5 || !Number.isInteger(next.rating))) {
        throw new Error('A avaliação deve ser de 1 a 5.');
      }
      await this.db.run(
        `INSERT OR REPLACE INTO states (title_key, watched, watched_at, favorite, rating) VALUES (?, ?, ?, ?, ?)`,
        [key, next.watched ? 1 : 0, next.watchedAt, next.favorite ? 1 : 0, next.rating],
      );
      return next;
    });
  }

  // ----------------------------------------------------- links recebidos

  /** Idempotente por id: a mesma partilha pode chegar pela URL e pela caixa de entrada. */
  async recordLink(link: { id: string; url: string | null; text: string }, now = Date.now()): Promise<SharedLink> {
    await this.db.run(
      `INSERT OR IGNORE INTO links (id, url, text, status, received_at) VALUES (?, ?, ?, 'pending', ?)`,
      [link.id, link.url, link.text, now],
    );
    return (await this.link(link.id))!;
  }

  async link(id: string): Promise<SharedLink | null> {
    const [row] = await this.db.all<LinkRow>('SELECT * FROM links WHERE id = ?', [id]);
    return row ? toLink(row) : null;
  }

  async links(status?: LinkStatus): Promise<SharedLink[]> {
    const rows = await this.db.all<LinkRow>(
      `SELECT * FROM links ${status ? 'WHERE status = ?' : ''} ORDER BY received_at DESC`,
      status ? [status] : [],
    );
    return rows.map(toLink);
  }

  async linksFor(key: TitleKey): Promise<SharedLink[]> {
    const rows = await this.db.all<LinkRow>(
      'SELECT * FROM links WHERE title_key = ? AND url IS NOT NULL ORDER BY received_at DESC',
      [key],
    );
    return rows.map(toLink);
  }

  /** Título já associado antes ao mesmo Reel, se houver. */
  async titleForUrl(url: string): Promise<TitleKey | null> {
    const [row] = await this.db.all<{ title_key: TitleKey }>(
      `SELECT title_key FROM links WHERE url = ? AND status = 'linked' ORDER BY received_at DESC LIMIT 1`,
      [url],
    );
    return row?.title_key ?? null;
  }

  async resolveLink(id: string, status: LinkStatus, key: TitleKey | null = null): Promise<void> {
    await this.db.run('UPDATE links SET status = ?, title_key = ? WHERE id = ?', [status, key, id]);
  }

  async deleteLink(id: string): Promise<void> {
    await this.db.run('DELETE FROM links WHERE id = ?', [id]);
  }

  // --------------------------------------------------------- configurações

  async setting(key: string): Promise<string | null> {
    const [row] = await this.db.all<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string | null): Promise<void> {
    if (value === null) await this.db.run('DELETE FROM settings WHERE key = ?', [key]);
    else await this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }

  // --------------------------------------------------------- sincronização

  async dirtyItems(libraryId: string): Promise<DirtyItem[]> {
    const rows = await this.db.all<ItemRow & { data: string }>(
      `SELECT i.*, t.data FROM items i JOIN titles t ON t.key = i.title_key
        WHERE i.library_id = ? AND i.dirty = 1`,
      [libraryId],
    );
    return rows.map((r) => ({
      libraryId: r.library_id,
      title: JSON.parse(r.data) as Title,
      addedAt: r.added_at,
      addedByName: r.added_by_name,
      reelUrl: r.reel_url,
      deleted: r.deleted === 1,
      rev: r.rev,
    }));
  }

  /** Só limpa a marca se o item não mudou enquanto o envio acontecia. */
  async markPushed(libraryId: string, pushed: { key: TitleKey; rev: number }[]): Promise<void> {
    for (const { key, rev } of pushed) {
      await this.db.run(
        'UPDATE items SET dirty = 0 WHERE library_id = ? AND title_key = ? AND rev = ?',
        [libraryId, key, rev],
      );
    }
  }

  async applyRemote(libraryId: string, items: RemoteItem[], cursor: string | null): Promise<void> {
    await transaction(this.db, async () => {
      for (const item of items) {
        // Um registro malformado não pode travar a sincronização dos demais.
        if (!isTitle(item.title)) continue;
        await this.upsertTitle({ ...item.title, refreshedAt: 0 });
        // Alterações locais ainda não enviadas têm prioridade; irão no próximo envio.
        await this.db.run(
          `INSERT INTO items (library_id, title_key, added_at, added_by_name, reel_url, deleted, dirty)
           VALUES (?, ?, ?, ?, ?, ?, 0)
           ON CONFLICT(library_id, title_key) DO UPDATE SET
             added_at = excluded.added_at, added_by_name = excluded.added_by_name,
             reel_url = excluded.reel_url, deleted = excluded.deleted
           WHERE items.dirty = 0`,
          [libraryId, item.title.key, item.addedAt, item.addedByName, item.reelUrl, item.deleted ? 1 : 0],
        );
      }
      if (cursor) await this.db.run('UPDATE libraries SET cursor = ? WHERE id = ?', [cursor, libraryId]);
    });
  }

  // ---------------------------------------------------------------- backup

  /** Exporta apenas dados pessoais. Chaves e sessões nunca entram no arquivo. */
  async exportBackup(now = Date.now()): Promise<Backup> {
    const items = await this.items(PERSONAL_LIBRARY);
    const states = await this.db.all<StateRow>('SELECT * FROM states');
    return {
      app: 'cineshelf',
      version: 1,
      exportedAt: now,
      titles: items.map((i) => i.title),
      items: items.map((i) => ({ key: i.title.key, addedAt: i.addedAt, reelUrl: i.reelUrl })),
      states: states.map((s) => ({ key: s.title_key, ...toState(s) })),
      links: await this.links(),
    };
  }

  async importBackup(raw: unknown): Promise<number> {
    const b = raw as Partial<Backup> | null;
    if (
      b?.app !== 'cineshelf' ||
      b.version !== 1 ||
      ![b.titles, b.items, b.states, b.links].every(Array.isArray)
    ) {
      throw new Error('Este arquivo não é um backup do CineShelf.');
    }
    const { titles, items, states, links } = b as Backup;
    const byKey = new Map(titles.filter(isTitle).map((t) => [t.key, t]));
    let added = 0;
    for (const item of items) {
      const title = byKey.get(item.key);
      if (!title) continue;
      const result = await this.addItem(PERSONAL_LIBRARY, title, { reelUrl: item.reelUrl, now: item.addedAt });
      if (result === 'added') added++;
    }
    for (const { key, ...state } of states) await this.setState(key, state);
    for (const l of links) {
      await this.recordLink(l, l.receivedAt);
      await this.resolveLink(l.id, l.status, l.titleKey);
    }
    return added;
  }
}
