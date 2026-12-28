import type { MediaReader } from '@/core/identify/queue';
import type { SharedMedia } from '@/core/types';

/** A versão web só serve para desenvolver a interface: não lê imagem nem som. */
export const canReadMedia = false;
export const mediaReader: MediaReader = {
  ocr: async () => null,
  speech: async () => null,
  discard: async () => undefined,
};
export const pickMedia = async (): Promise<SharedMedia | null> => null;
export const cleanMedia = async (): Promise<void> => undefined;
