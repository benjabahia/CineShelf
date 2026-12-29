import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import type { MediaReader } from '@/core/identify/queue';
import type { SharedLink, SharedMedia } from '@/core/types';
import { nativeShare } from '../../modules/cineshelf-share';
import { downloadModel, speechReady, transcribe } from './speech';

/** Reels passam pouco de 3 minutos; mais que isso gastaria bateria sem ganho. */
const MAX_AUDIO_SECONDS = 180;

export const canReadMedia = nativeShare !== null;

const folder = () => new Directory(Paths.document, 'incoming');
// Só o nome vai para o banco: o caminho da pasta muda quando o app é reinstalado por cima.
const fileOf = (media: SharedMedia) => new File(folder(), media.uri);

export const mediaReader: MediaReader = {
  async ocr(media) {
    const file = fileOf(media);
    if (!nativeShare || !file.exists) return null;
    return (await nativeShare.readText(file.uri, media.kind === 'video')).join('\n');
  },

  async speech(media) {
    const file = fileOf(media);
    if (!nativeShare || !file.exists) return null;
    return transcribe(async () => nativeShare!.extractAudio(file.uri, MAX_AUDIO_SECONDS));
  },

  speechReady,
  prepareSpeech: () => downloadModel(() => undefined),

  async discard(media) {
    const file = fileOf(media);
    if (file.exists) await file.delete();
  },
};

/** Abre o seletor do sistema e guarda uma cópia. null = a pessoa cancelou. */
export async function pickMedia(): Promise<SharedMedia | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 1 });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  const kind = asset.type === 'video' ? 'video' : 'image';
  const source = new File(asset.uri);
  const name = `${randomUUID()}${source.extension || (kind === 'video' ? '.mp4' : '.jpg')}`;
  folder().create({ intermediates: true, idempotent: true });
  await source.copy(new File(folder(), name));
  return { uri: name, kind };
}

/** Apaga cópias que nenhuma partilha usa mais. */
export async function cleanMedia(links: SharedLink[]): Promise<void> {
  const dir = folder();
  if (!canReadMedia || !dir.exists) return;
  const used = new Set(links.flatMap((l) => (l.media ? [l.media.uri] : [])));
  for (const entry of dir.list()) if (entry instanceof File && !used.has(entry.name)) await entry.delete();
}
