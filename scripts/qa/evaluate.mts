// Passa os Reels de teste pela fila e pelo banco reais do app e compara com a resposta certa.
// Uso: npx tsx scripts/qa/evaluate.mts <rótulo> [--voz etiqueta] [--so codigos.txt] [--gabarito arquivo.json] [--tmdb] [--sem-extras] [--sem-som] [--reserva etiqueta] [--detalhes]
// --tmdb usa o TMDB real, com a chave de .env.local. As respostas ficam guardadas em qa-local/tmdb-cache.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { cleanTranscript } from '../../src/core/identify/transcript';
import type { QueueDeps } from '../../src/core/identify/queue';
import type { ReelPage } from '../../src/core/share/reel-page';
import { normalize, similarity } from '../../src/core/text';
import { TmdbClient } from '../../src/core/tmdb/client';
import { parseKey, type TitleKey } from '../../src/core/types';
import { openStore } from '../../tests/helpers';
import { setup } from '../../tests/queue-setup';
import { localTmdb } from './local-tmdb';

const args = process.argv.slice(2);
const label = args[0]!;
const flag = (name: string) => args.includes(name);
const option = (name: string, fallback: string) => (flag(name) ? args[args.indexOf(name) + 1]! : fallback);
const voice = option('--voz', 'base-auto');
const only = flag('--so') ? new Set(readFileSync(option('--so', ''), 'utf8').split(/\s+/)) : null;

export interface Truth { code: string; group: string; kind: string; titles: { name: string; year: number | null }[] }
interface OldRow { id: number; reel: string; grupo: string; classe: string; titulo_correto: string; ano: string }
const file = option('--gabarito', 'docs/qa/QA_RESULTS.json');
const raw = JSON.parse(readFileSync(file, 'utf8')) as OldRow[] | Truth[];
const truth: Truth[] = (raw as (OldRow | Truth)[]).map((r) => {
  if ('code' in r) return r;
  const years = String(r.ano).split(' | ');
  const names = r.titulo_correto === '(nenhum)' ? [] : r.titulo_correto.split(' | ');
  return { code: r.reel.split('/')[4]!, group: r.grupo, kind: r.classe, titles: names.map((name, i) => ({ name, year: Number(years[i]) || null })) };
});

// ------------------------------------------------------------------ catálogo
const local = localTmdb({ extras: !flag('--sem-extras') });
let catalog: QueueDeps['catalog'] = local;
let popular = async () => local.popular;
let calls = 0;
if (flag('--tmdb')) {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const token = process.env.TMDB_TOKEN ?? process.env.EXPO_PUBLIC_TMDB_TOKEN;
  if (!token) throw new Error('Falta a chave do TMDB em .env.local (TMDB_TOKEN=...).');
  mkdirSync('qa-local/tmdb-cache', { recursive: true });
  const client = new TmdbClient({
    credential: () => token,
    fetch: (async (url: string, init: RequestInit) => {
      // O nome do arquivo não pode conter a chave.
      const id = createHash('sha256').update(url.replace(/api_key=[^&]*/, '')).digest('hex').slice(0, 24);
      const path = `qa-local/tmdb-cache/${id}.json`;
      if (existsSync(path)) return new Response(readFileSync(path, 'utf8'));
      calls++;
      const response = await fetch(url, init);
      if (!response.ok) return response;
      const body = await response.text();
      writeFileSync(path, body);
      return new Response(body);
    }) as unknown as typeof fetch,
  });
  catalog = client;
  popular = async () => (await Promise.all((['movie', 'tv'] as const).flatMap((m) => [1, 2, 3, 4, 5, 6, 7, 8].map((page) => client.discover(m, { sort_by: 'vote_count.desc', page }))))).flat().map((t) => ({ title: t.title, original: t.originalTitle, mediaType: t.mediaType, year: t.year }));
}

// --------------------------------------------------------------- comparação
type Shown = { key: TitleKey; title: string; original: string; year: number | null; level: string; incidental: boolean; confidence: number };
const isRight = (t: Shown, want: Truth['titles'][number]) => {
  const { mediaType, tmdbId } = parseKey(t.key)!;
  const names = [t.title, t.original, ...local.names(mediaType, tmdbId)].map(normalize);
  const goal = normalize(want.name);
  if (!names.some((n) => n === goal || (goal.length > 6 && similarity(n, goal) >= 0.93 && n.replace(/\D/g, '') === goal.replace(/\D/g, '')))) return false;
  return !want.year || !t.year || Math.abs(t.year - want.year) <= 1;
};

const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);
const rows: Record<string, unknown>[] = [];
const skipped: string[] = [];
for (const t of truth) {
  if (only && !only.has(t.code)) continue;
  const base = `qa-local/reels/${t.code}`;
  const saved = JSON.parse(read(`${base}.json`) ?? '{}') as { page?: ReelPage & { videoUrl: boolean }; file?: string };
  if (!saved.page) { skipped.push(t.code); continue; }
  const page: ReelPage = { ...saved.page, videoUrl: saved.file?.endsWith('mp4') ? 'x' : null, imageUrl: saved.file ? 'x' : null };
  const heard = read(`${base}.${voice}.json`) ?? read(`${base}.${option('--reserva', voice)}.json`);
  const store = await openStore();
  const url = `https://www.instagram.com/reel/${t.code}/`;
  const { queue, results } = await setup({
    catalog, popular, bySound: !flag('--sem-som'),
    reel: { open: async () => page, download: async (p) => (p.videoUrl || p.imageUrl ? { uri: `reel-${t.code}`, kind: p.videoUrl ? 'video' : 'image' } : null) },
    media: { ocr: async () => read(`${base}.ocr.txt`), speech: async () => (heard ? cleanTranscript((JSON.parse(heard) as { text: string }).text) : null), discard: async () => undefined },
    save: async (keys, link) => { for (const key of keys) { const p = parseKey(key)!; await store.addItem(link.libraryId, await catalog.details(p.mediaType, p.tmdbId), { reelUrl: link.url }); } return 'added'; },
  }, store);
  await store.recordLink({ id: t.code, url, text: '' });
  const start = performance.now();
  await queue.run();
  queue.stop();
  const ms = performance.now() - start;
  const link = (await store.link(t.code))!;
  const shown: Shown[] = link.suggestions.map((s) => ({ key: s.title.key, title: s.title.title, original: s.title.originalTitle, year: s.title.year, level: s.level, incidental: s.incidental, confidence: (s as { confidence?: number }).confidence ?? 0 }));
  const main = shown.filter((s) => !s.incidental);
  const auto = results[0]?.outcome === 'added' || results[0]?.outcome === 'exists';
  const chosen = auto ? shown.find((s) => s.key === link.titleKeys[0])! : null;
  const right = (s: Shown | undefined | null) => !!s && t.titles.some((w) => isRight(s, w));
  const found = t.titles.filter((w) => main.some((s) => isRight(s, w)));
  const ticked = link.isList ? main.filter((s) => s.level === 'high') : [];
  rows.push({
    code: t.code, group: t.group, kind: t.kind, want: t.titles.map((x) => x.name), outcome: results[0]?.outcome ?? link.phase, error: link.error,
    auto, autoRight: auto && right(chosen), first: right(main[0]), any: found.length > 0, found: found.map((x) => x.name), missing: t.titles.filter((w) => !found.includes(w)).map((x) => x.name),
    ticked: ticked.length, tickedWrong: ticked.filter((s) => !right(s)).map((s) => s.title),
    methods: link.methods, isList: link.isList, saved: chosen?.title ?? null, ms: Math.round(ms), top: main.slice(0, 5).map((s) => `${s.title} (${s.year ?? '?'}) ${s.level}`),
    inCatalog: t.titles.map((w) => local.find(w.name).some((f) => !w.year || !f.year || Math.abs(f.year - w.year) <= 1)),
  });
}

// -------------------------------------------------------------------- resumo
type R = { group: string; kind: string; auto: boolean; autoRight: boolean; first: boolean; any: boolean; want: string[]; found: string[]; ticked: number; tickedWrong: string[]; outcome: string; code: string; inCatalog: boolean[]; top: string[]; saved: string | null; missing: string[] };
const all = rows as unknown as R[];
const pct = (a: number, b: number) => `${a}/${b}${b ? ` (${Math.round((100 * a) / b)}%)` : ''}`;
const line = (name: string, list: R[]) => {
  const one = list.filter((r) => r.kind === 'um título');
  const lists = list.filter((r) => r.want.length > 1 && r.kind === 'lista');
  const many = list.filter((r) => r.kind === 'vários títulos' || r.kind === 'notícia');
  const none = list.filter((r) => r.want.length === 0);
  const autos = list.filter((r) => r.auto);
  return { conjunto: name, reels: list.length, 'salvou certo': pct(one.filter((r) => r.autoRight).length, one.length), 'certo em 1º': pct(one.filter((r) => r.first).length, one.length), 'entre as opções': pct(one.filter((r) => r.any).length, one.length), 'salvou errado': autos.filter((r) => !r.autoRight).length, 'precisão ao salvar': pct(autos.filter((r) => r.autoRight).length, autos.length), 'listas: achados': pct(lists.reduce((n, r) => n + r.found.length, 0), lists.reduce((n, r) => n + r.want.length, 0)), 'marcados errados': list.reduce((n, r) => n + r.tickedWrong.length, 0), 'outros: achados': pct(many.reduce((n, r) => n + r.found.length, 0), many.reduce((n, r) => n + r.want.length, 0)), 'sem título: calou': pct(none.filter((r) => r.outcome === 'unknown').length, none.length) };
};
const groups = [...new Set(all.map((r) => r.group))];
const summary = [...groups.map((g) => line(g, all.filter((r) => r.group === g))), line('TOTAL', all)];
mkdirSync('qa-local/runs', { recursive: true });
writeFileSync(`qa-local/runs/${label}.json`, JSON.stringify({ label, voice, catalog: flag('--tmdb') ? 'tmdb real' : 'local', at: new Date().toISOString(), summary, rows }, null, 1));
for (const s of summary) console.log(Object.entries(s).map(([k, v]) => `${k}: ${v}`).join(' | '));
if (skipped.length) console.log('sem conteúdo no Instagram:', skipped.join(' '));
if (calls) console.log('consultas novas ao TMDB:', calls);
if (flag('--detalhes')) for (const r of all) if (!(r.kind === 'um título' ? r.autoRight : r.missing.length === 0 && !r.tickedWrong.length)) console.log(`${r.code} [${r.group.slice(0, 5)}/${r.kind}] ${r.outcome} quer: ${r.missing.join(', ') || r.want.join(', ')} | veio: ${r.top.join(' ; ')}${r.tickedWrong.length ? ` | marcou errado: ${r.tickedWrong.join(', ')}` : ''}${r.saved ? ` | SALVOU ${r.saved}` : ''}${r.inCatalog.includes(false) ? ' | FALTA NO CATÁLOGO' : ''}`);
