// Abre Reels públicos como o app faz: sem login, sem cookies, um por vez e com pausa.
// Uso: npx tsx scripts/qa/fetch.mts <lista.txt> [pausa em segundos]. Tudo vai para qa-local/, que o Git ignora.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { embedUrl, parseReelPage } from '../../src/core/share/reel-page';

const [list, pause = '4'] = process.argv.slice(2);
const codes = readFileSync(list!, 'utf8').split(/\s+/).filter(Boolean);
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const headers = { 'Accept-Language': 'pt-BR' };
let refused = 0;
for (const code of codes) {
  const base = `qa-local/reels/${code}`;
  if (existsSync(`${base}.json`)) continue;
  try {
    const response = await fetch(embedUrl(code), { headers, credentials: 'omit' });
    // Limite do Instagram: parar é a única resposta certa.
    if (response.status === 429 || /accounts\/login/.test(response.url)) {
      console.log(`${code} recusado (${response.status}); parando`);
      if (++refused >= 2) break;
      await wait(120);
      continue;
    }
    const page = parseReelPage(await response.text());
    if (!page) {
      console.log(`${code} sem conteúdo (${response.status})`);
      writeFileSync(`${base}.json`, JSON.stringify({ code, page: null }));
      await wait(Number(pause));
      continue;
    }
    let file: string | null = null;
    const url = page.videoUrl ?? page.imageUrl;
    if (url) {
      const media = await fetch(url);
      if (media.ok) {
        file = `${code}.${page.videoUrl ? 'mp4' : 'jpg'}`;
        writeFileSync(`qa-local/reels/${file}`, Buffer.from(await media.arrayBuffer()));
      }
    }
    writeFileSync(`${base}.json`, JSON.stringify({ code, page: { ...page, videoUrl: !!page.videoUrl, imageUrl: !!page.imageUrl }, file }, null, 1));
    console.log(`${code} ok ${page.isVideo ? 'vídeo' : 'foto'} ${page.seconds ?? '?'}s legenda ${page.caption.length} ${file ?? 'sem arquivo'}`);
  } catch (error) {
    console.log(`${code} erro ${(error as Error).message}`);
  }
  await wait(Number(pause) * (0.7 + Math.random() * 0.6));
}
console.log('fim');
