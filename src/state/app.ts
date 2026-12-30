import { randomUUID } from 'expo-crypto';
import { Store } from '@/core/db/store';
import { recommend, type Recommendation } from '@/core/recommend/engine';
import type { PopularTitle } from '@/core/identify/clues';
import { contextOverlap, type Correction, type CorrectionKind } from '@/core/identify/learning';
import { runLab, type LabReport } from '@/core/identify/lab';
import { describeMistake } from '@/core/identify/mistakes';
import { isWorking, resultMessage } from '@/core/identify/messages';
import { IdentificationQueue, type QueueResult } from '@/core/identify/queue';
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
  type SharedMedia,
  type ShelfItem,
  type Title,
  type TitleKey,
  type TitleSummary,
} from '@/core/types';
import { AccountService, type Account, type Server } from '@/services/account';
import { BUILD_CONFIG } from '@/services/config';
import { openAppDatabase } from '@/services/database';
import { hearWithApple, phoneAi } from '@/services/lab';
import { cleanMedia, mediaReader } from '@/services/media';
import { reelReader } from '@/services/reel';
import { notify, prepareNotifications } from '@/services/notify';
import { drainInbox, nativeShare } from '../../modules/cineshelf-share';
import { toast } from './toast';

const DAY = 86_400_000;
const REFRESH_AFTER = 7 * DAY;

export interface Snapshot {
  ready: boolean;
  fatal: string | null;
  libraries: Library[];
  libraryId: string;
  items: ShelfItem[];
  links: SharedLink[];
  /** Esperam uma decisão da pessoa. */
  pending: SharedLink[];
  /** Na fila ou em análise. */
  working: SharedLink[];
  corrections: Correction[];
  hasTmdbKey: boolean;
  syncConfigured: boolean;
  account: Account | null;
  syncing: boolean;
  syncError: string | null;
  lastSync: number | null;
}

type AddOptions = { libraryId?: string };
const POPULAR_FOR = 30 * DAY;

/** Orquestra banco, TMDB e sincronização. A interface só lê `snapshot` e chama métodos. */
class CineShelf {
  snapshot: Snapshot = {
    ready: false,
    fatal: null,
    libraries: [],
    libraryId: PERSONAL_LIBRARY,
    items: [],
    links: [],
    pending: [],
    working: [],
    corrections: [],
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
  private popularList: Promise<PopularTitle[]> | null = null;
  /** Partilha aberta na tela: ela mesma mostra o resultado, sem aviso repetido. */
  private viewing: string | null = null;
  private queue!: IdentificationQueue;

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
    this.queue = new IdentificationQueue({
      store: this.store,
      catalog: this.tmdb,
      media: mediaReader,
      reel: reelReader,
      popular: () => this.popular(),
      save: (keys, link) => this.saveFromLink(keys, link),
      onChange: () => this.reload(),
      onResult: (result) => this.announce(result),
      onBusy: (busy) => void (busy ? nativeShare?.beginWork() : nativeShare?.endWork())?.catch(() => undefined),
    });
    await this.queue.recover();
    await this.receiveInbox(libraryId);
    await this.reload({ libraryId });
    this.set({ ready: true, fatal: null });
    this.syncSoon(0);
    void this.refreshStale();
    void cleanMedia(this.snapshot.links).catch(() => undefined);
    this.identifySoon();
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
    // Voltar ao app é um bom momento para repetir o que parou por falta de internet.
    if (this.credential) await this.store.wakeLinks();
    this.identifySoon();
  }

  onBackground(): void {
    this.account?.setActive(false);
  }

  private async reload(patch: Partial<Snapshot> = {}): Promise<void> {
    const libraries = await this.store.libraries();
    const wanted = patch.libraryId ?? this.snapshot.libraryId;
    const libraryId = libraries.some((l) => l.id === wanted) ? wanted : PERSONAL_LIBRARY;
    const [items, links, corrections] = await Promise.all([
      this.store.items(libraryId),
      this.store.links(),
      this.store.corrections(),
    ]);
    const waiting = links.filter((l) => l.status === 'pending');
    this.set({
      ...patch,
      libraries,
      libraryId,
      items,
      links,
      pending: waiting.filter((l) => !isWorking(l)),
      working: waiting.filter(isWorking),
      corrections,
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

  async addTitle(key: TitleKey, { libraryId }: AddOptions = {}): Promise<'added' | 'exists'> {
    const target = libraryId ?? this.snapshot.libraryId;
    const title = (await this.store.getTitle(key)) ?? (await this.fetchTitle(key));
    const result = await this.store.addItem(target, title, {
      addedByName: this.snapshot.account?.name ?? null,
    });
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

  /** Registra a partilha antes de qualquer busca: mesmo sem internet ela não se perde. */
  async receiveShare(input: { id?: string; url?: string; text?: string; ocr?: string }): Promise<SharedLink> {
    await this.start();
    // A cópia da caixa de entrada pode trazer o vídeo, que não cabe no endereço de abertura.
    await this.receiveInbox();
    // Aviso antigo de uma partilha já apagada: não cria outra vazia.
    if (input.id && !input.url && !input.text && !input.ocr && !(await this.store.link(input.id))) {
      throw new Error('Esta partilha não existe mais.');
    }
    const link = await this.store.recordLink({
      ...parseShare({ ...input, id: input.id || randomUUID() }),
      ocr: input.ocr ?? null,
      libraryId: this.snapshot.libraryId,
    });
    await this.reload();
    this.identifySoon();
    void prepareNotifications().catch(() => undefined);
    return link;
  }

  private async receiveInbox(libraryId = this.snapshot.libraryId): Promise<boolean> {
    const entries = drainInbox();
    for (const entry of entries) {
      await this.store.recordLink({
        ...parseShare(entry),
        ocr: entry.ocr ?? null,
        media: entry.media ? { uri: entry.media, kind: entry.mediaKind ?? 'image' } : null,
        libraryId,
      });
    }
    return entries.length > 0;
  }

  private identifySoon(): void {
    void this.queue.run().catch((error: unknown) => console.warn('[identificação] fila interrompida:', error));
  }

  /** Títulos mais votados do TMDB: corrigem grafias e acham nomes em falas. Renovados uma vez por mês. */
  private popular(): Promise<PopularTitle[]> {
    this.popularList ??= this.loadPopular().catch(() => {
      this.popularList = null;
      return [];
    });
    return this.popularList;
  }

  private async loadPopular(): Promise<PopularTitle[]> {
    const saved = await this.store.setting('popular');
    if (saved) {
      const cache = JSON.parse(saved) as { at: number; list: PopularTitle[] };
      if (cache.at > Date.now() - POPULAR_FOR) return cache.list;
    }
    const pages = await Promise.all(
      (['movie', 'tv'] as const).flatMap((media) =>
        [1, 2, 3, 4, 5, 6, 7, 8].map((page) => this.tmdb.discover(media, { sort_by: 'vote_count.desc', page })),
      ),
    );
    const list = pages.flat().map((t) => ({ title: t.title, original: t.originalTitle, mediaType: t.mediaType, year: t.year }));
    if (list.length) await this.store.setSetting('popular', JSON.stringify({ at: Date.now(), list }));
    return list;
  }

  /** Biblioteca ativa na hora da partilha; se não dá mais para gravar nela, a pessoal. */
  libraryFor(link: SharedLink): Library {
    const wanted = this.snapshot.libraries.find((l) => l.id === link.libraryId && l.role !== 'viewer');
    return wanted ?? this.snapshot.libraries.find((l) => l.id === PERSONAL_LIBRARY)!;
  }

  private async saveFromLink(keys: TitleKey[], link: SharedLink): Promise<'added' | 'exists'> {
    const target = this.libraryFor(link).id;
    let outcome: 'added' | 'exists' = 'exists';
    for (const key of keys) {
      const title = (await this.store.getTitle(key)) ?? (await this.fetchTitle(key));
      const result = await this.store.addItem(target, title, { reelUrl: link.url, addedByName: this.snapshot.account?.name ?? null });
      if (result === 'added') outcome = 'added';
    }
    this.syncSoon();
    return outcome;
  }

  private announce(result: QueueResult): void {
    const library = this.libraryFor(result.link);
    const text = resultMessage(result, library.shared ? `a ${library.name}` : 'à sua estante');
    void notify(text, result.link.id)
      .catch(() => false)
      .then((sent) => {
        if (!sent && this.viewing !== result.link.id && (result.outcome === 'added' || result.outcome === 'exists')) toast(text);
      });
  }

  setViewing(linkId: string | null): void {
    this.viewing = linkId;
  }

  /** Confirma os títulos escolhidos pela pessoa. `replaces` é o título que o app tinha posto por engano. */
  async confirmLink(linkId: string, titles: TitleSummary[], replaces?: { key: TitleKey; title: string } | null): Promise<'added' | 'exists'> {
    const link = await this.store.link(linkId);
    if (!link || !titles.length) return 'exists';
    const outcome = await this.saveFromLink(titles.map((t) => t.key), link);
    await this.store.resolveLink(linkId, 'linked', titles.map((t) => t.key));
    const picked = titles.some((t) => !link.suggestions.some((s) => s.title.key === t.key));
    await this.store.updateLink(linkId, { methods: picked ? [...new Set([...link.methods, 'manual' as const])] : link.methods, media: null });
    if (link.media) await mediaReader.discard(link.media).catch(() => undefined);
    await this.learn(link, titles, replaces ?? null);
    await this.reload();
    return outcome;
  }

  private async learn(link: SharedLink, titles: TitleSummary[], replaces: { key: TitleKey; title: string } | null): Promise<void> {
    const text = [link.text, link.ocr, link.speech].filter(Boolean).join('\n');
    // Só um título por Reel ensina algo, e um texto curto demais não caracteriza nada.
    const right = titles[0]!;
    if (titles.length !== 1 || contextOverlap(text, text) === 0 || replaces?.key === right.key) return;
    const main = link.suggestions.filter((s) => !s.incidental);
    if (!replaces && main[0]?.title.key === right.key) return;
    const kind: CorrectionKind = replaces ? 'wrong' : main.length ? 'ambiguous' : 'missed';
    await this.store.addCorrection({
      id: link.id,
      linkId: link.id,
      text,
      kind,
      wrongKey: replaces?.key ?? null,
      wrongTitle: replaces?.title ?? null,
      right,
      createdAt: Date.now(),
      detail: describeMistake(link, await this.store.trace(link.id), right, replaces?.title ?? null),
    });
  }

  async forgetCorrection(id?: string): Promise<void> {
    await this.store.deleteCorrections(id);
    await this.reload();
  }

  /** Desfaz uma identificação: tira só o que esta partilha pôs na estante e volta a perguntar. */
  async rejectLink(linkId: string): Promise<void> {
    const link = await this.store.link(linkId);
    if (!link) return;
    const library = this.libraryFor(link).id;
    const items = new Map((await this.store.items(library)).map((i) => [i.title.key, i]));
    for (const key of link.titleKeys) {
      const item = items.get(key);
      const others = (await this.store.linksFor(key)).some((l) => l.id !== linkId);
      // Um título que já estava lá, ou que veio também de outro Reel, não é apagado.
      if (item && !others && item.reelUrl === link.url && item.addedAt >= link.receivedAt) await this.store.removeItem(library, key);
    }
    await this.store.resolveLink(linkId, 'pending');
    await this.reload();
    this.syncSoon();
  }

  /** Acrescenta uma legenda copiada, um print ou um vídeo e analisa de novo. */
  async addToLink(linkId: string, extra: { text?: string; media?: SharedMedia }): Promise<void> {
    const link = await this.store.link(linkId);
    if (!link) return;
    if (extra.media && link.media) await mediaReader.discard(link.media).catch(() => undefined);
    await this.store.updateLink(linkId, {
      ...(extra.text && { text: [link.text, extra.text].filter(Boolean).join('\n') }),
      ...(extra.media && { media: extra.media, ocr: null, speech: null }),
    });
    await this.retryLink(linkId);
  }

  async retryLink(linkId: string): Promise<void> {
    await this.store.updateLink(linkId, { phase: 'queued', attempts: 0, nextTryAt: 0, error: null });
    await this.reload();
    this.identifySoon();
  }

  /** Teste voluntário em Ajustes. Lê as pistas guardadas e não grava nada. */
  async compareWithAi(links: SharedLink[], options: { hear: boolean; onProgress(done: number, total: number): void; stopped(): boolean }): Promise<LabReport> {
    return runLab(links, {
      catalog: this.tmdb,
      ai: phoneAi,
      popular: await this.popular(),
      ...(options.hear && { apple: hearWithApple }),
      onProgress: options.onProgress,
      stopped: options.stopped,
    });
  }

  async dismissLink(id: string): Promise<void> {
    const link = await this.store.link(id);
    await this.store.resolveLink(id, 'dismissed');
    if (link?.media) {
      await mediaReader.discard(link.media).catch(() => undefined);
      await this.store.updateLink(id, { media: null });
    }
    await this.reload();
  }

  async reopenLink(id: string): Promise<void> {
    await this.store.resolveLink(id, 'pending');
    await this.retryLink(id);
  }

  async deleteLink(id: string): Promise<void> {
    const link = await this.store.link(id);
    if (link?.media) await mediaReader.discard(link.media).catch(() => undefined);
    await this.store.deleteLink(id);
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
    await this.store.wakeLinks();
    await this.reload();
    this.identifySoon();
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
