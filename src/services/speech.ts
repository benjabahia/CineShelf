import { Directory, File, Paths } from 'expo-file-system';
import { cleanTranscript, SPEECH_OPTIONS } from '@/core/identify/transcript';
import { nativeShare } from '../../modules/cineshelf-share';

/**
 * Whisper "base" quantizado, do repositório oficial do whisper.cpp (licença MIT).
 * A comparação entre os modelos está em docs/IDENTIFICACAO.md.
 */
const MODEL = {
  file: 'ggml-base-q5_1.bin',
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin',
  bytes: 59_707_625,
  sha256: '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898',
};

export const speechSupported = nativeShare !== null;
export const MODEL_MB = Math.round(MODEL.bytes / 1_000_000);

const folder = () => new Directory(Paths.document, 'models');
const model = () => new File(folder(), MODEL.file);

export const speechReady = (): boolean => speechSupported && model().exists;

let downloading: Promise<void> | null = null;

/** Ajustes e a fila podem pedir ao mesmo tempo: os dois esperam o mesmo download. */
export function downloadModel(onProgress: (fraction: number) => void): Promise<void> {
  downloading ??= fetchModel(onProgress).finally(() => {
    downloading = null;
  });
  return downloading;
}

async function fetchModel(onProgress: (fraction: number) => void): Promise<void> {
  folder().create({ intermediates: true, idempotent: true });
  const partial = new File(folder(), `${MODEL.file}.parcial`);
  if (partial.exists) await partial.delete();
  try {
    await File.createDownloadTask(MODEL.url, partial, {
      onProgress: ({ bytesWritten }) => onProgress(Math.min(1, bytesWritten / MODEL.bytes)),
    }).downloadAsync();
    // Só um arquivo íntegro vira modelo: um download cortado derrubaria a transcrição.
    if ((await partial.digest('SHA-256')).toLowerCase() !== MODEL.sha256) throw new Error('corrompido');
    await partial.move(model());
  } catch {
    if (partial.exists) await partial.delete();
    throw new Error('O modelo de voz não terminou de baixar. Confira a internet e tente de novo.');
  }
}

export async function deleteModel(): Promise<void> {
  if (model().exists) await model().delete();
}

/** null = modelo não baixado ou vídeo sem som; "" = som sem fala. O WAV é apagado ao final. */
export async function transcribe(extractAudio: () => Promise<string | null>): Promise<string | null> {
  if (!speechReady()) return null;
  const uri = await extractAudio();
  if (!uri) return null;
  const wav = new File(uri);
  try {
    // Carregado só aqui: o Expo Go não tem este módulo nativo.
    const { initWhisper } = await import('whisper.rn');
    // Sem GPU: o iOS encerra apps que usam a GPU em segundo plano.
    const context = await initWhisper({ filePath: model().uri, useGpu: false });
    try {
      const { result } = await context.transcribe(wav.uri, SPEECH_OPTIONS).promise;
      return cleanTranscript(result);
    } finally {
      await context.release();
    }
  } finally {
    if (wav.exists) await wav.delete();
  }
}
