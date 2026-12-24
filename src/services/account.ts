import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Store } from '@/core/db/store';
import { isServer } from '@/core/sync/invite';
import { friendlyError, SupabaseRemote } from '@/core/sync/supabase-remote';

export interface Account {
  name: string;
  /** null para contas sem e-mail, que existem só neste aparelho. */
  email: string | null;
}

export interface Server {
  url: string;
  key: string;
}

/** Sessão no Supabase. Só existe para quem usa bibliotecas compartilhadas. */
export class AccountService {
  private client: SupabaseClient | null = null;
  remote: SupabaseRemote | null = null;
  account: Account | null = null;

  constructor(
    private readonly store: Store,
    private server: Server | null,
  ) {}

  get configured(): boolean {
    return this.server !== null;
  }

  get currentServer(): Server | null {
    return this.server;
  }

  setServer(server: Server | null): void {
    if (server && !isServer(server.url, server.key)) {
      throw new Error('Confira o endereço (https://…supabase.co) e use a chave publicável, não a secreta.');
    }
    if (this.client) void this.client.auth.stopAutoRefresh();
    this.client = null;
    this.remote = null;
    this.account = null;
    this.server = server;
  }

  private connect(): SupabaseClient {
    if (!this.server) throw new Error('Configure o servidor de sincronização primeiro.');
    this.client ??= createClient(this.server.url, this.server.key, {
      auth: {
        storageKey: 'supabase_session',
        detectSessionInUrl: false,
        storage: {
          getItem: (key) => this.store.setting(key),
          setItem: (key, value) => this.store.setSetting(key, value),
          removeItem: (key) => this.store.setSetting(key, null),
        },
      },
    });
    return this.client;
  }

  /** Recupera a sessão salva. Não falha sem internet. */
  async restore(): Promise<void> {
    if (!this.server) return;
    const { data } = await this.connect().auth.getSession();
    if (data.session) await this.adopt(data.session.user);
  }

  private async adopt(user: { id: string; email?: string }, name?: string): Promise<void> {
    const displayName = (name ?? (await this.store.setting('display_name')) ?? user.email?.split('@')[0] ?? 'Eu').slice(0, 40);
    this.remote = new SupabaseRemote(this.client!, user.id);
    this.account = { name: displayName, email: user.email || null };
  }

  private async begin(user: { id: string; email?: string } | null, name?: string): Promise<void> {
    if (!user) throw new Error('Confirme o e-mail pelo link recebido e depois toque em Entrar.');
    await this.adopt(user, name);
    await this.remote!.saveProfile(this.account!.name);
    await this.store.setSetting('display_name', this.account!.name);
  }

  async enterWithoutEmail(name: string): Promise<void> {
    const { data, error } = await this.connect().auth.signInAnonymously();
    if (error) throw friendlyError(error);
    await this.begin(data.user, name);
  }

  async signUp(name: string, email: string, password: string): Promise<void> {
    const { data, error } = await this.connect().auth.signUp({ email, password });
    if (error) throw friendlyError(error);
    await this.store.setSetting('display_name', name);
    await this.begin(data.session ? data.user : null, name);
  }

  async signIn(email: string, password: string): Promise<void> {
    const { data, error } = await this.connect().auth.signInWithPassword({ email, password });
    if (error) throw friendlyError(error);
    await this.begin(data.user);
  }

  async signOut(): Promise<void> {
    await this.client?.auth.signOut({ scope: 'local' });
    this.remote = null;
    this.account = null;
  }

  setActive(active: boolean): void {
    if (!this.client) return;
    void (active ? this.client.auth.startAutoRefresh() : this.client.auth.stopAutoRefresh());
  }
}
