/** Só o que o app usa: os tipos publicados pelo pacote não compilam com o React Native 0.88. */
declare module 'whisper.rn' {
  interface WhisperContext {
    transcribe(
      file: string,
      options?: { language?: string; temperature?: number; maxThreads?: number },
    ): { stop: () => Promise<void>; promise: Promise<{ result: string; language: string; isAborted: boolean }> };
    release(): Promise<void>;
  }
  export function initWhisper(options: { filePath: string; useGpu?: boolean }): Promise<WhisperContext>;
}
