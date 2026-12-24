import { randomUUID } from 'expo-crypto';
import { Store } from '@/core/db/store';
import { recommend, type Recommendation } from '@/core/recommend/engine';
import { identify, type Identification } from '@/core/share/identify';
import { parseShare } from '@/core/share/parse-share';
import { syncAll } from '@/core/sync/engine';
import type { Invite } from '@/core/sync/invite';
import { TmdbClient } from '@/core/tmdb/client';
import {
  parseKey,
  PERSONAL_LIBRARY,
  type Library,
  type PersonalState,
  type SharedLink,
  type ShelfItem,
  type Title,
  type TitleKey,
} from '@/core/types';
import { AccountService, type Account, type Server } from '@/services/account';
import { BUILD_CONFIG } from '@/services/config';
import { openAppDatabase } from '@/services/database';
import { drainInbox } from '../../modules/cineshelf-share';

const DAY = 86_400_000;
const REFRESH_AFTER = 7 * DAY;

export interface Snapshot {
  ready: boolean;
  fatal: string | null;
  libraries: Library[];
  libraryId: string;
  items: ShelfItem[];
  pending: SharedLink[];
  hasTmdbKey: boolean;
  syncConfigured: boolean;
  account: Account | null;
  syncing: boolean;
  syncError: string | null;
  lastSync: number | null;
}

type AddOptions = { libraryId?: string; link?: SharedLink | null };

/** Orquestra banco, TMDB e sincronização. A interface só lê `snapshot` e chama métodos. */
class CineShelf {
  snapshot: Snapshot = {
    ready: false,
    fatal: null,
    libraries: [],
    libraryId: PERSONAL_LIBRARY,
    items: [],
    pending: [],
    hasTmdbKey: false,
    syncConfigured: false,
    account: null,
    syncing: false,
    syncError: null,
    lastSync: null,
  };
  store!: Store;
  account!: AccountService;
  private credential: string | null = null;
  readonly tmdb = new TmdbClient({ credential: () => this.credential, baseUrl: BUILD_CONFIG.tmdbBaseUrl });

  private listeners = new Set<() => void>();
  private starting: Promise<void> | null = null;
  private syncRun: Promise<void> | null = null;
  private syncAgain = false;
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  private unsubscribeRemote: (() => void) | null = null;
  private watchedLibraries = '';

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = (): Snapshot => this.snapshot;

  private set(patch: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((l) => l());
  }

  // ----------------------------------------------------------- ciclo de vida

  /** Pode ser aguardado por qualquer tela, inclusive a aberta por um compartilhamento. */
  start(): Promise<void> {
    this.starting ??= this.boot().catch((error: unknown) => {
      this.starting = null;
      this.set({ fatal: error instanceof Error ? error.message : String(error) });
      throw error;
    });
    return this.starting;
  }

  private async boot(): Promise<void> {
    this.store = await Store.open(await openAppDatabase());
    this.credential = (await this.store.setting('tmdb')) ?? BUILD_CONFIG.tmdbToken;
    this.account = new AccountService(this.store, await this.savedServer());
    await this.account.restore().catch(() => undefined);
    const libraryId = (await this.store.setting('library')) ?? PERSONAL_LIBRARY;
    await this.receiveInbox();
    await this.reload({ libraryId });
    this.set({ ready: true, fatal: null });
    this.syncSoon(0);
    void this.refreshStale();
  }

  private async savedServer(): Promise<Server | null> {
    const url = (await this.store.setting('server_url')) ?? BUILD_CONFIG.supabaseUrl;
    const key = (await this.store.setting('server_key')) ?? BUILD_CONFIG.supabaseKey;
    return url && key ? { url, key } : null;
  }

  async onForeground(): Promise<void> {
    await this.start();
    this.account.setActive(true);
    if (await this.receiveInbox()) await this.reload();
    this.syncSoon(0);
  }

  onBackground(): void {
    this.account?.setActive(false);
  }

  private async reload(patch: Partial<Snapshot> = {}): Promise<void> {
    const libraries = await this.store.libraries();
    const wanted = patch.libraryId ?? this.snapshot.libraryId;
    const libraryId = libraries.some((l) => l.id === wanted) ? wanted : PERSONAL_LIBRARY;
    const [items, pending] = await Promise.all([this.store.items(libraryId), this.store.links('pending')]);
    this.set({
      ...patch,
      libraries,
      libraryId,
      items,
      pending,
      hasTmdbKey: !!this.credential,
      syncConfigured: this.account.configured,
      account: this.account.account,
    });
  }

  private async refreshStale(): Promise<void> {
    if (!this.credential) return;
    const keys = await this.store.staleTitles(Date.now() - REFRESH_AFTER, 20);
    let changed = false;
    for (const key of keys) {
      try {
        await this.fetchTitle(key);
        changed = true;
      } catch {
        break; // Sem internet ou limite atingido: tenta na próxima abertura.
      }
    }
    if (changed) await this.reload();
  }

  // -------------------------------------------------------------- biblioteca

  async selectLibrary(libraryId: string): Promise<void> {
    await this.store.setSetting('library', libraryId);
    await this.reload({ libraryId });
  }

  private async fetchTitle(key: TitleKey): Promise<Title> {
    const parsed = parseKey(key);
    if (!parsed) throw new Error('Título inválido.');
    const title = await this.tmdb.details(parsed.mediaType, parsed.tmdbId);
    // Só guarda o que já está em alguma biblioteca; o resto é apenas visualização.
    if (await this.store.getTitle(key)) await this.store.upsertTitle(title);
    return title;
  }

  async loadTitle(key: TitleKey, forceRefresh = false): Promise<Title> {
    const local = await this.store.getTitle(key);
    if (local && !forceRefresh && local.refreshedAt > Date.now() - DAY) return local;
    try {
      const fresh = await this.fetchTitle(key);
      if (local) await this.reload();
      return fresh;
    } catch (error) {
      if (local && !forceRefresh) return local;
      throw error;
    }
  }

  async addTitle(key: TitleKey, { libraryId, link }: AddOptions = {}): Promise<'added' | 'exists'> {
    const target = libraryId ?? this.snapshot.libraryId;
    const title = (await this.store.getTitle(key)) ?? (await this.fetchTitle(key));
    const result = await this.store.addItem(target, title, {
      reelUrl: link?.url ?? null,
      addedByName: this.snapshot.account?.name ?? null,
    });
    if (link) await this.store.resolveLink(link.id, 'linked', key);
    await this.reload();
    this.syncSoon();
    return result;
  }

  async removeTitle(key: TitleKey, libraryId = this.snapshot.libraryId): Promise<void> {
    await this.store.removeItem(libraryId, key);
    await this.reload();
    this.syncSoon();
  }

  async setState(key: TitleKey, patch: Partial<PersonalState>): Promise<PersonalState> {
    const next = await this.store.setState(key, patch);
    await this.reload();
    return next;
  }

  // -------------------------------------------------------- compartilhamento

  /** Registra o link antes de qualquer busca: mesmo sem internet ele não se perde. */
  async receiveShare(input: { id?: string; url?: string; text?: string }): Promise<SharedLink> {
    await this.start();
    const link = await this.store.recordLink(parseShare({ ...input, id: input.id || randomUUID() }));
    await this.reload();
    return link;
  }

  private async receiveInbox(): Promise<boolean> {
    const entries = drainInbox();
    for (const entry of entries) await this.store.recordLink(parseShare(entry));
    return entries.length > 0;
  }

  async getLink(id: string): Promise<SharedLink | null> {
    await this.start();
    return this.store.link(id);
  }

  /** Título já salvo a partir deste mesmo Reel. */
  async knownTitle(link: SharedLink): Promise<Title | null> {
    const key = link.titleKey ?? (link.url ? await this.store.titleForUrl(link.url) : null);
    if (!key || (await this.store.librariesWith(key)).length === 0) return null;
    return this.store.getTitle(key);
  }

  identify(text: string): Promise<Identification> {
    return identify(text, this.tmdb);
  }

  async dismissLink(id: string): Promise<void> {
    await this.store.resolveLink(id, 'dismissed');
    await this.reload();
  }

  async reopenLink(id: string): Promise<void> {
    await this.store.resolveLink(id, 'pending');
    await this.reload();
  }

  // ----------------------------------------------------------- recomendações

  async recommendations(force = false): Promise<Recommendation[]> {
    const { items, libraryId } = this.snapshot;
    const print = items
      .map((i) => `${i.title.key}${i.state.rating ?? ''}${i.state.favorite ? 'f' : ''}`)
      .sort()
      .join();
    const cacheKey = `recs:${libraryId}`;
    const cached = await this.store.setting(cacheKey);
    if (cached && !force) {
      const c = JSON.parse(cached) as { print: string; at: number; list: Recommendation[] };
      if (c.print === print && c.at > Date.now() - DAY) return c.list;
    }
    const list = await recommend(items, this.tmdb);
    await this.store.setSetting(cacheKey, JSON.stringify({ print, at: Date.now(), list }));
    return list;
  }

  // ----------------------------------------------------------- configurações

  async saveTmdbKey(value: string): Promise<void> {
    const previous = this.credential;
    // Tolera colagens com quebras de linha ou o prefixo "Bearer".
    this.credential = value.replace(/^\s*bearer\s+/i, '').replace(/\s+/g, '') || BUILD_CONFIG.tmdbToken;
    if (this.credential) {
      try {
        await this.tmdb.validate();
      } catch (error) {
        this.credential = previous;
        throw error;
      }
    }
    await this.store.setSetting('tmdb', value.trim() ? this.credential : null);
    await this.reload();
    void this.refreshStale();
  }

  async saveServer(server: Server | null): Promise<void> {
    if (this.snapshot.account) throw new Error('Saia da conta antes de trocar de servidor.');
    this.account.setServer(server);
    await this.store.setSetting('server_url', server?.url ?? null);
    await this.store.setSetting('server_key', server?.key ?? null);
    await this.reload();
  }

  /** Relê o banco depois de uma escrita feita fora desta classe. */
  async refresh(): Promise<void> {
    await this.reload();
  }

  // ------------------------------------------------- conta e bibliotecas juntas

  async withAccount(action: (account: AccountService) => Promise<void>): Promise<void> {
    await action(this.account);
    await this.reload();
    await this.sync();
  }

  async signOut(): Promise<void> {
    await this.sync().catch(() => undefined);
    this.unsubscribeRemote?.();
    this.unsubscribeRemote = null;
    this.watchedLibraries = '';
    await this.account.signOut();
    for (const l of this.snapshot.libraries) if (l.shared) await this.store.forgetSharedLibrary(l.id);
    await this.reload({ libraryId: PERSONAL_LIBRARY, syncError: null, lastSync: null });
  }

  get remote() {
    if (!this.account?.remote) throw new Error('Entre na sua conta primeiro.');
    return this.account.remote;
  }

  async createLibrary(name: string): Promise<string> {
    const id = await this.remote.createLibrary(name);
    await this.sync();
    await this.selectLibrary(id);
    return id;
  }

  async acceptInvite(invite: Invite): Promise<string> {
    const id = await this.remote.acceptInvite(invite.code);
    await this.sync();
    await this.selectLibrary(id);
    return id;
  }

  async leaveLibrary(library: Library): Promise<void> {
    if (library.role === 'owner') await this.remote.deleteLibrary(library.id);
    else await this.remote.removeMember(library.id, this.remote.userId);
    await this.store.forgetSharedLibrary(library.id);
    await this.reload();
  }

  syncSoon(delay = 600): void {
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => void this.sync().catch(() => undefined), delay);
  }

  /** Uma sincronização por vez; pedidos durante a execução geram mais uma ao final. */
  sync(): Promise<void> {
    if (!this.account?.remote) return Promise.resolve();
    if (this.syncRun) {
      this.syncAgain = true;
      return this.syncRun;
    }
    this.syncRun = (async () => {
      this.set({ syncing: true });
      try {
        do {
          this.syncAgain = false;
          await syncAll(this.store, this.remote);
        } while (this.syncAgain);
        await this.reload({ syncError: null, lastSync: Date.now() });
        this.watchRemote();
      } catch (error) {
        this.set({ syncError: error instanceof Error ? error.message : String(error) });
        throw error;
      } finally {
        this.syncRun = null;
        this.set({ syncing: false });
      }
    })();
    return this.syncRun;
  }

  private watchRemote(): void {
    const ids = this.snapshot.libraries.filter((l) => l.shared).map((l) => l.id);
    const signature = ids.join();
    if (signature === this.watchedLibraries) return;
    this.watchedLibraries = signature;
    this.unsubscribeRemote?.();
    this.unsubscribeRemote = ids.length ? this.remote.subscribe(ids, () => this.syncSoon(300)) : null;
  }
}

export const app = new CineShelf();
