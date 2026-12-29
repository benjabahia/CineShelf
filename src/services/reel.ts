import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { DOWNLOAD_PREFIX, embedUrl, parseReelPage, reelCode, ReelError, type ReelReader } from '@/core/share/reel-page';
import { canReadMedia } from './media';

const TIMEOUT = 20_000;

/** Visita anônima: sem cookies, sem login. Se o Instagram recusar, o app não insiste por outro caminho. */
async function visit(url: string): Promise<{ html: string; finalUrl: string }> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'omit', signal: stop.signal, headers: { 'Accept-Language': 'pt-BR' } });
  } catch {
    clearTimeout(timer);
    throw new ReelError('offline', 'Sem conexão com o Instagram.');
  }
  try {
    if (response.status === 429 || response.status >= 500) throw new ReelError('busy', 'O Instagram limitou os acessos por agora.');
    if (!response.ok) return { html: '', finalUrl: response.url };
    return { html: await response.text(), finalUrl: response.url };
  } finally {
    clearTimeout(timer);
  }
}

export const reelReader: ReelReader = {
  async open(url) {
    // Links "instagram.com/share/…" levam ao endereço verdadeiro.
    const code = reelCode(url) ?? reelCode((await visit(url)).finalUrl);
    return code ? parseReelPage((await visit(embedUrl(code))).html) : null;
  },

  async download({ videoUrl, imageUrl }) {
    const url = videoUrl ?? imageUrl;
    if (!canReadMedia || !url) return null;
    const folder = new Directory(Paths.document, 'incoming');
    folder.create({ intermediates: true, idempotent: true });
    const file = new File(folder, `${DOWNLOAD_PREFIX}${randomUUID()}.${videoUrl ? 'mp4' : 'jpg'}`);
    try {
      await File.createDownloadTask(url, file).downloadAsync();
    } catch {
      if (file.exists) await file.delete();
      throw new ReelError('offline', 'O Reel não terminou de baixar.');
    }
    return { uri: file.name, kind: videoUrl ? 'video' : 'image' };
  },
};
