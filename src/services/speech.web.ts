export const speechSupported = false;
export const MODEL_MB = 60;
export const speechReady = (): boolean => false;
export const downloadModel = async (_onProgress: (fraction: number) => void): Promise<void> => undefined;
export const deleteModel = async (): Promise<void> => undefined;
export const transcribe = async (): Promise<string | null> => null;
