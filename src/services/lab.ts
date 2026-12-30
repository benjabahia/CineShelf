import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { AiReader, AiReading, AiStatus } from '@/core/identify/ai';
import type { LabReport } from '@/core/identify/lab';
import type { SharedLink } from '@/core/types';
import { isInstagram } from '@/core/share/parse-share';
import { nativeShare } from '../../modules/cineshelf-share';
import { mediaReader } from './media';
import { reelReader } from './reel';

/** Um app compilado antes da IA, o Android e a web não têm estas funções. */
export const phoneAi: AiReader = {
  status: async () => ((await nativeShare?.aiStatus?.()) ?? 'old-system') as AiStatus,
  async read(instructions, prompt) {
    if (!nativeShare?.aiRead) throw new Error('failed: old-system');
    return JSON.parse(await nativeShare.aiRead(instructions, prompt)) as AiReading;
  },
};

export const AI_STATUS: Record<AiStatus, string> = {
  available: 'A IA da Apple está pronta neste iPhone.',
  'old-system': 'Este aparelho não tem a IA da Apple. O CineShelf funciona normalmente sem ela.',
  'not-eligible': 'Este modelo não tem a IA da Apple. O CineShelf funciona normalmente sem ela.',
  'turned-off': 'A Apple Intelligence está desligada. Abra Ajustes do iPhone, toque em Apple Intelligence e Siri e ligue.',
  'not-ready': 'A IA ainda está sendo baixada pelo iPhone. Deixe no Wi-Fi e tente mais tarde.',
  'no-portuguese': 'A IA deste iPhone não está disponível em português.',
  unavailable: 'A IA da Apple não está disponível agora.',
};

/** Baixa o Reel público de novo e ouve com a transcrição do iPhone. O vídeo é apagado em seguida. */
export async function hearWithApple(link: SharedLink): Promise<{ text: string | null; ms: number; error: string | null } | null> {
  if (!nativeShare?.appleTranscribe || !isInstagram(link.url)) return null;
  const start = Date.now();
  try {
    const page = await reelReader.open(link.url!);
    const media = page?.videoUrl ? await reelReader.download(page) : null;
    if (!media) return { text: null, ms: 0, error: 'vídeo indisponível' };
    try {
      const wav = await nativeShare.extractAudio(new File(Paths.document, 'incoming', media.uri).uri, 180);
      if (!wav) return { text: null, ms: 0, error: 'vídeo sem som' };
      const heard = Date.now();
      try {
        return { text: await nativeShare.appleTranscribe(wav, 'pt-BR', []), ms: Date.now() - heard, error: null };
      } finally {
        const file = new File(wav);
        if (file.exists) await file.delete();
      }
    } finally {
      await mediaReader.discard(media).catch(() => undefined);
    }
  } catch (error) {
    return { text: null, ms: Date.now() - start, error: error instanceof Error ? error.message : String(error) };
  }
}

const PREFIX = 'cineshelf-comparacao-';
export async function shareLab(report: LabReport): Promise<void> {
  for (const old of Paths.cache.list()) if (old instanceof File && old.name.startsWith(PREFIX)) await old.delete();
  const file = new File(Paths.cache, `${PREFIX}${new Date(report.at).toISOString().slice(0, 16).replace(/\D/g, '')}.json`);
  await file.write(JSON.stringify(report, null, 1));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Comparação da IA' });
}
