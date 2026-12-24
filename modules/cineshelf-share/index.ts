import { requireOptionalNativeModule } from 'expo';

export interface InboxEntry {
  id: string;
  url?: string;
  text?: string;
}

interface InboxModule {
  drain(): InboxEntry[];
}

// Opcional: o app continua abrindo no Expo Go e na web, onde o módulo não existe.
const native = requireOptionalNativeModule<InboxModule>('CineShelfInbox');

export const hasNativeShare = native !== null;

/** Retira e devolve as partilhas guardadas enquanto o app estava fechado. */
export function drainInbox(): InboxEntry[] {
  return native?.drain() ?? [];
}
