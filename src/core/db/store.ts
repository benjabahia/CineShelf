import {
  EMPTY_STATE,
  PERSONAL_LIBRARY,
  isTitle,
  type Library,
  type LinkPhase,
  type LinkStatus,
  type PersonalState,
  type Role,
  type SharedLink,
  type SharedMedia,
  type ShelfItem,
  type Title,
  type TitleKey,
} from '../types';
import type { Correction } from '../identify/learning';
import type { Trace } from '../identify/trace';
import { transaction, type Db, type SqlValue } from './db';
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
  phase: LinkPhase;
  attempts: number;
  next_try_at: number;
  error: string | null;
  methods: string;
  is_list: number;
  suggestions: string;
  media: string | null;
  ocr: string | null;
  speech: string | null;
  library_id: string;
}

export interface NewLink {
  id: string;
  url: string | null;
  text: string;
  media?: SharedMedia | null;
  ocr?: string | null;
  libraryId?: string;
}

export type LinkPatch = Partial<
  Pick<SharedLink, 'phase' | 'nextTryAt' | 'attempts' | 'error' | 'text' | 'methods' | 'isList' | 'suggestions' | 'media' | 'ocr' | 'speech'>
>;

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
  /** Arquivos com uma única chave (versão anterior do app) continuam aceitos. */
  links: (Pick<SharedLink, 'id' | 'url' | 'text' | 'status' | 'titleKey' | 'receivedAt'> & Partial<Pick<SharedLink, 'titleKeys' | 'methods'>>)[];
}

const toState = (r: StateRow): PersonalState => ({
  watched: r.watched === 1,
  watchedAt: r.watched_at,
  favorite: r.favorite === 1,
  rating: r.rating,
});

const toLink = (r: LinkRow, titleKeys: TitleKey[]): SharedLink => ({
  id: r.id,
  url: r.url,
  text: r.text,
  status: r.status,
  titleKey: r.title_key,
  titleKeys,
  receivedAt: r.received_at,
  phase: r.phase,
  attempts: r.attempts,
  nextTryAt: r.next_try_at,
  error: r.error,
  methods: JSON.parse(r.methods) as SharedLink['methods'],
  isList: r.is_list === 1,
  suggestions: JSON.parse(r.suggestions) as SharedLink['suggestions'],
  media: r.media ? (JSON.parse(r.media) as SharedMedia) : null,
  ocr: r.ocr,
  speech: r.speech,
  libraryId: r.library_id,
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
  async recordLink(link: NewLink, now = Date.now()): Promise<SharedLink> {
    await this.db.run(
      `INSERT OR IGNORE INTO links (id, url, text, status, received_at, media, ocr, library_id) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)`,
      [link.id, link.url, link.text, now, link.media ? JSON.stringify(link.media) : null, link.ocr ?? null, link.libraryId ?? PERSONAL_LIBRARY],
    );
    return (await this.link(link.id))!;
  }

  private async toLinks(rows: LinkRow[]): Promise<SharedLink[]> {
    const keys = new Map<string, TitleKey[]>();
    for (const r of await this.db.all<{ link_id: string; title_key: TitleKey }>('SELECT link_id, title_key FROM link_titles ORDER BY rowid')) {
      keys.set(r.link_id, [...(keys.get(r.link_id) ?? []), r.title_key]);
    }
    return rows.map((r) => toLink(r, keys.get(r.id) ?? []));
  }

  async link(id: string): Promise<SharedLink | null> {
    const rows = await this.db.all<LinkRow>('SELECT * FROM links WHERE id = ?', [id]);
    return (await this.toLinks(rows))[0] ?? null;
  }

  async links(status?: LinkStatus): Promise<SharedLink[]> {
    const rows = await this.db.all<LinkRow>(
      `SELECT * FROM links ${status ? 'WHERE status = ?' : ''} ORDER BY received_at DESC`,
      status ? [status] : [],
    );
    return this.toLinks(rows);
  }

  async linksFor(key: TitleKey): Promise<SharedLink[]> {
    const rows = await this.db.all<LinkRow>(
      `SELECT l.* FROM links l JOIN link_titles t ON t.link_id = l.id
        WHERE t.title_key = ? AND l.url IS NOT NULL ORDER BY l.received_at DESC`,
      [key],
    );
    return this.toLinks(rows);
  }

  /** Títulos já associados antes ao mesmo Reel. */
  async titlesForUrl(url: string): Promise<TitleKey[]> {
    const [row] = await this.db.all<{ id: string }>(
      `SELECT id FROM links WHERE url = ? AND status = 'linked' ORDER BY received_at DESC LIMIT 1`,
      [url],
    );
    return row ? ((await this.link(row.id))?.titleKeys ?? []) : [];
  }

  /** Encerra (ou reabre) uma partilha e grava os títulos dela de uma vez. */
  async resolveLink(id: string, status: LinkStatus, keys: TitleKey[] = []): Promise<void> {
    await transaction(this.db, async () => {
      await this.db.run('UPDATE links SET status = ?, title_key = ?, phase = ?, error = NULL WHERE id = ?', [
        status,
        keys[0] ?? null,
        status === 'pending' ? 'review' : 'done',
        id,
      ]);
      await this.db.run('DELETE FROM link_titles WHERE link_id = ?', [id]);
      for (const key of keys) {
        await this.db.run('INSERT OR IGNORE INTO link_titles (link_id, title_key) SELECT id, ? FROM links WHERE id = ?', [key, id]);
      }
    });
  }

  /** Registro da análise, usado só no diagnóstico. Fica fora de links() porque é grande. */
  async saveTrace(id: string, trace: Trace): Promise<void> {
    await this.db.run('UPDATE links SET trace = ? WHERE id = ?', [JSON.stringify(trace), id]);
  }

  async trace(id: string): Promise<Trace | null> {
    const [row] = await this.db.all<{ trace: string | null }>('SELECT trace FROM links WHERE id = ?', [id]);
    return row?.trace ? (JSON.parse(row.trace) as Trace) : null;
  }

  async deleteLink(id: string): Promise<void> {
    await transaction(this.db, async () => {
      await this.db.run('DELETE FROM link_titles WHERE link_id = ?', [id]);
      await this.db.run('DELETE FROM links WHERE id = ?', [id]);
    });
  }

  // ------------------------------------------------- fila de identificação

  async updateLink(id: string, patch: LinkPatch): Promise<void> {
    const columns: Record<string, SqlValue> = {};
    if (patch.phase !== undefined) columns.phase = patch.phase;
    if (patch.nextTryAt !== undefined) columns.next_try_at = patch.nextTryAt;
    if (patch.attempts !== undefined) columns.attempts = patch.attempts;
    if (patch.error !== undefined) columns.error = patch.error;
    if (patch.text !== undefined) columns.text = patch.text;
    if (patch.methods !== undefined) columns.methods = JSON.stringify(patch.methods);
    if (patch.isList !== undefined) columns.is_list = patch.isList ? 1 : 0;
    if (patch.suggestions !== undefined) columns.suggestions = JSON.stringify(patch.suggestions);
    if (patch.media !== undefined) columns.media = patch.media && JSON.stringify(patch.media);
    if (patch.ocr !== undefined) columns.ocr = patch.ocr;
    if (patch.speech !== undefined) columns.speech = patch.speech;
    const names = Object.keys(columns);
    if (!names.length) return;
    await this.db.run(`UPDATE links SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`, [...Object.values(columns), id]);
  }

  /** Reserva a próxima partilha da fila. A condição na escrita impede que ela seja processada duas vezes. */
  async claimLink(now = Date.now()): Promise<SharedLink | null> {
    for (;;) {
      const [row] = await this.db.all<{ id: string }>(
        `SELECT id FROM links WHERE status = 'pending' AND phase = 'queued' AND next_try_at <= ? ORDER BY received_at LIMIT 1`,
        [now],
      );
      if (!row) return null;
      const changed = await this.db.run(
        `UPDATE links SET phase = 'text', attempts = attempts + 1, error = NULL WHERE id = ? AND phase = 'queued' AND status = 'pending'`,
        [row.id],
      );
      if (changed) return this.link(row.id);
    }
  }

  async nextTryAt(): Promise<number | null> {
    const [row] = await this.db.all<{ at: number | null }>(
      `SELECT MIN(next_try_at) AS at FROM links WHERE status = 'pending' AND phase = 'queued'`,
    );
    return row?.at ?? null;
  }

  /** O app foi encerrado no meio de um processamento: devolve à fila, ou desiste se isso se repete. */
  async recoverLinks(maxAttempts: number): Promise<void> {
    const running = `status = 'pending' AND phase IN ('reel', 'text', 'video', 'ocr', 'model', 'speech', 'tmdb')`;
    await this.db.run(`UPDATE links SET phase = 'failed', error = 'O app foi fechado durante a análise.' WHERE ${running} AND attempts >= ?`, [maxAttempts]);
    await this.db.run(`UPDATE links SET phase = 'queued', next_try_at = 0 WHERE ${running}`);
  }

  /** Antecipa o que estava esperando internet ou chave. */
  async wakeLinks(): Promise<void> {
    await this.db.run(`UPDATE links SET next_try_at = 0 WHERE status = 'pending' AND phase = 'queued'`);
  }

  // ------------------------------------------------------------- correções

  async addCorrection(c: Correction): Promise<void> {
    await this.db.run(
      'INSERT OR REPLACE INTO corrections (id, link_id, text, kind, wrong_key, wrong_title, right_title, created_at, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [c.id, c.linkId, c.text.slice(0, 4000), c.kind, c.wrongKey, c.wrongTitle, JSON.stringify(c.right), c.createdAt, c.detail ? JSON.stringify(c.detail) : null],
    );
  }

  async corrections(): Promise<Correction[]> {
    const rows = await this.db.all<{
      id: string; link_id: string; text: string; kind: Correction['kind'];
      wrong_key: TitleKey | null; wrong_title: string | null; right_title: string; created_at: number; detail: string | null;
    }>('SELECT * FROM corrections ORDER BY created_at DESC');
    return rows.map((r) => ({
      id: r.id,
      linkId: r.link_id,
      text: r.text,
      kind: r.kind,
      wrongKey: r.wrong_key,
      wrongTitle: r.wrong_title,
      right: JSON.parse(r.right_title) as Correction['right'],
      createdAt: r.created_at,
      detail: r.detail ? (JSON.parse(r.detail) as Correction['detail']) : null,
    }));
  }

  /** Sem id, apaga todas. */
  async deleteCorrections(id?: string): Promise<void> {
    if (id) await this.db.run('DELETE FROM corrections WHERE id = ?', [id]);
    else await this.db.run('DELETE FROM corrections');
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
      // Mídia, transcrições e correções ficam só no aparelho.
      links: (await this.links()).map(({ id, url, text, status, titleKey, titleKeys, receivedAt, methods }) => ({
        id, url, text, status, titleKey, titleKeys, receivedAt, methods,
      })),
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
      if (await this.link(l.id)) continue;
      await this.recordLink({ id: l.id, url: l.url, text: l.text }, l.receivedAt);
      await this.resolveLink(l.id, l.status, l.titleKeys ?? (l.titleKey ? [l.titleKey] : []));
      await this.updateLink(l.id, { methods: l.methods ?? [], ...(l.status === 'pending' && { phase: 'unknown' as const }) });
    }
    return added;
  }
}
