import { requireOptionalNativeModule } from 'expo';

export interface InboxEntry {
  id: string;
  url?: string;
  text?: string;
  /** Texto que a extensão já leu na imagem ou no vídeo. */
  ocr?: string;
  /** Nome do arquivo em Documentos/incoming. */
  media?: string;
  mediaKind?: 'image' | 'video';
}

interface InboxModule {
  drain(): InboxEntry[];
  readText(uri: string, isVideo: boolean): Promise<string[]>;
  extractAudio(uri: string, maxSeconds: number): Promise<string | null>;
  beginWork(): Promise<void>;
  endWork(): Promise<void>;
  /** Só no iPhone, e só em versões do app compiladas com a IA. */
  aiStatus?(): Promise<string>;
  aiRead?(instructions: string, prompt: string): Promise<string>;
  /** null = o aparelho não tem a transcrição da Apple neste idioma. */
  appleTranscribe?(uri: string, language: string, names: string[]): Promise<string | null>;
}

/** null no Expo Go e na web, onde o módulo não existe; o app continua abrindo. */
export const nativeShare = requireOptionalNativeModule<InboxModule>('CineShelfInbox');

/** Retira e devolve as partilhas guardadas enquanto o app estava fechado. */
export function drainInbox(): InboxEntry[] {
  return nativeShare?.drain() ?? [];
}
