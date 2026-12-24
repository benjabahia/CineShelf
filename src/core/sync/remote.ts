import type { DirtyItem, RemoteItem } from '../db/store';
import type { Role } from '../types';

export interface RemoteLibrary {
  id: string;
  name: string;
  role: Role;
}

export interface Member {
  userId: string;
  name: string;
  role: Role;
  isMe: boolean;
}

export interface Page {
  items: RemoteItem[];
  cursor: string | null;
  more: boolean;
}

/** O que a sincronização precisa do servidor, seja ele qual for. */
export interface Remote {
  libraries(): Promise<RemoteLibrary[]>;
  push(libraryId: string, items: DirtyItem[]): Promise<void>;
  /** Itens alterados a partir de `cursor` (inclusive), em ordem de alteração. */
  pull(libraryId: string, cursor: string | null): Promise<Page>;
}
