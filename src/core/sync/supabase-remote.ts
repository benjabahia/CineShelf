import type { SupabaseClient } from '@supabase/supabase-js';
import type { DirtyItem, RemoteItem } from '../db/store';
import type { Role, Title } from '../types';
import type { Member, Page, Remote, RemoteLibrary } from './remote';

const PAGE = 200;

/** Commits concorrentes podem aparecer fora de ordem: relê os últimos segundos. */
const OVERLAP_MS = 10_000;

interface ItemRow {
  title: Title;
  reel_url: string | null;
  added_by_name: string | null;
  added_at: string;
  deleted: boolean;
  updated_at: string;
}

const FRIENDLY: [RegExp, string][] = [
  [/INVITE_INVALID/, 'Convite inválido ou expirado. Peça um novo.'],
  [/NOT_ALLOWED|row-level security|permission denied/i, 'Você não tem permissão para fazer isso.'],
  [/NOT_AUTHENTICATED|JWT|session/i, 'Sua sessão expirou. Entre de novo.'],
  [/anonymous sign-ins are disabled/i, 'O acesso sem e-mail está desativado neste servidor Supabase.'],
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/already registered/i, 'Este e-mail já tem conta. Toque em Entrar.'],
  [/email not confirmed/i, 'Confirme o e-mail pelo link recebido e tente de novo.'],
  [/password should be/i, 'Use uma senha com pelo menos 6 caracteres.'],
  [/fetch|network/i, 'Sem conexão com o servidor de sincronização.'],
];

export function friendlyError(error: unknown): Error {
  const message = String((error as { message?: string } | null)?.message ?? error);
  const known = FRIENDLY.find(([re]) => re.test(message));
  return new Error(known ? known[1] : `Falha na sincronização: ${message}`);
}

function unwrap<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw friendlyError(error);
  return data as NonNullable<T>;
}

export class SupabaseRemote implements Remote {
  constructor(
    private readonly client: SupabaseClient,
    readonly userId: string,
  ) {}

  async saveProfile(displayName: string): Promise<void> {
    unwrap(await this.client.from('profiles').upsert({ id: this.userId, display_name: displayName }));
  }

  async libraries(): Promise<RemoteLibrary[]> {
    const rows = unwrap(
      await this.client.from('library_members').select('role, libraries(id, name)').eq('user_id', this.userId),
    ) as unknown as { role: Role; libraries: { id: string; name: string } }[];
    return rows.map((r) => ({ ...r.libraries, role: r.role }));
  }

  async push(libraryId: string, items: DirtyItem[]): Promise<void> {
    for (let i = 0; i < items.length; i += PAGE) {
      const rows = items.slice(i, i + PAGE).map((d) => ({
        library_id: libraryId,
        title_key: d.title.key,
        title: d.title,
        reel_url: d.reelUrl,
        added_at: new Date(d.addedAt).toISOString(),
        deleted: d.deleted,
      }));
      const { error } = await this.client.from('library_items').upsert(rows);
      if (error) throw friendlyError(error);
    }
  }

  async pull(libraryId: string, cursor: string | null): Promise<Page> {
    let query = this.client
      .from('library_items')
      .select('title, reel_url, added_by_name, added_at, deleted, updated_at')
      .eq('library_id', libraryId)
      .order('updated_at')
      .order('title_key')
      .limit(PAGE);
    if (cursor) query = query.gte('updated_at', cursor);
    const rows = unwrap(await query) as ItemRow[];
    const items: RemoteItem[] = rows.map((r) => ({
      title: r.title,
      reelUrl: r.reel_url,
      addedByName: r.added_by_name,
      addedAt: Date.parse(r.added_at),
      deleted: r.deleted,
    }));
    const last = rows.at(-1)?.updated_at ?? cursor;
    const more = rows.length === PAGE;
    return {
      items,
      more,
      cursor: more || !last ? last : new Date(Date.parse(last) - OVERLAP_MS).toISOString(),
    };
  }

  async createLibrary(name: string): Promise<string> {
    return unwrap(await this.client.rpc('create_library', { library_name: name })) as string;
  }

  async createInvite(libraryId: string, role: 'editor' | 'viewer'): Promise<string> {
    return unwrap(await this.client.rpc('create_invite', { lib: libraryId, invite_role: role })) as string;
  }

  async acceptInvite(code: string): Promise<string> {
    return unwrap(await this.client.rpc('accept_invite', { invite_code: code })) as string;
  }

  async members(libraryId: string): Promise<Member[]> {
    const rows = unwrap(
      await this.client
        .from('library_members')
        .select('user_id, role, profiles(display_name)')
        .eq('library_id', libraryId)
        .order('joined_at'),
    ) as unknown as { user_id: string; role: Role; profiles: { display_name: string } | null }[];
    return rows.map((r) => ({
      userId: r.user_id,
      role: r.role,
      name: r.profiles?.display_name ?? 'Alguém',
      isMe: r.user_id === this.userId,
    }));
  }

  async setRole(libraryId: string, userId: string, role: 'editor' | 'viewer'): Promise<void> {
    const { error } = await this.client
      .from('library_members')
      .update({ role })
      .eq('library_id', libraryId)
      .eq('user_id', userId);
    if (error) throw friendlyError(error);
  }

  async removeMember(libraryId: string, userId: string): Promise<void> {
    const { error } = await this.client
      .from('library_members')
      .delete()
      .eq('library_id', libraryId)
      .eq('user_id', userId);
    if (error) throw friendlyError(error);
  }

  async deleteLibrary(libraryId: string): Promise<void> {
    const { error } = await this.client.from('libraries').delete().eq('id', libraryId);
    if (error) throw friendlyError(error);
  }

  /** Chama `onChange` a cada alteração feita por qualquer participante. */
  subscribe(libraryIds: string[], onChange: () => void): () => void {
    const channel = this.client.channel('cineshelf-items');
    for (const id of libraryIds) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'library_items', filter: `library_id=eq.${id}` },
        onChange,
      );
    }
    channel.subscribe();
    return () => void this.client.removeChannel(channel);
  }
}
