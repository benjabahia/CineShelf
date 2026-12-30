// Lista os vídeos recentes de perfis públicos pela página de incorporação, sem login. Uma visita por perfil, com pausa.
// Uso: npx tsx scripts/qa/profiles.mts <perfis.txt> <saida.txt> [por perfil]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [list, out, most = '4'] = process.argv.slice(2);
const used = new Set((JSON.parse(readFileSync('docs/qa/QA_RESULTS.json', 'utf8')) as { reel: string }[]).map((r) => r.reel.split('/')[4]));
const codes: string[] = existsSync(out!) ? readFileSync(out!, 'utf8').split(/\s+/).filter(Boolean) : [];
for (const name of readFileSync(list!, 'utf8').split(/\s+/).filter(Boolean)) {
  const saved = `qa-local/perfis/${name}.html`;
  if (!existsSync(saved)) {
    const response = await fetch(`https://www.instagram.com/${name}/embed/`, { headers: { 'Accept-Language': 'pt-BR' }, credentials: 'omit' });
    if (response.status === 429 || /accounts\/login/.test(response.url)) { console.log('recusado; parando'); break; }
    writeFileSync(saved, await response.text());
    await new Promise((r) => setTimeout(r, 4000));
  }
  const html = readFileSync(saved, 'utf8').replace(/\\/g, '');
  const found = html.split('"__typename":"Graph').slice(1).flatMap((part) => (part.startsWith('Video') ? (/"shortcode":"([\w-]+)"/.exec(part)?.[1] ?? []) : [])).filter((c) => !used.has(c));
  const unique = [...new Set(found)].slice(0, Number(most)).filter((c) => !codes.includes(c));
  codes.push(...unique);
  console.log(name, unique.length);
}
writeFileSync(out!, codes.join('\n'));
console.log('total', codes.length);
