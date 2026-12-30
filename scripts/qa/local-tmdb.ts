// Imita a busca do TMDB sem chave. Códigos, nomes originais e popularidade são REAIS (lista diária pública do TMDB);
// elenco e direção vêm do Wikidata; nomes brasileiros, da Wikipédia em português. Sinopse, votos e palavras-chave não existem aqui.
import { existsSync, readFileSync } from 'node:fs';
import type { Catalog, Person } from '../../src/core/identify/identify';
import type { PopularTitle } from '../../src/core/identify/clues';
import { normalize } from '../../src/core/text';
import { makeKey, type MediaType, type Title, type TitleSummary } from '../../src/core/types';

interface Row { id: number; o: string; p: number; y?: number; 'pt-br'?: string; pt?: string; en?: string; mul?: string; alt?: string[]; cast?: string[]; crew?: string[]; extra?: boolean }
interface Entry extends Row { media: MediaType; names: string[] }

export interface LocalTmdb extends Catalog {
  details(media: MediaType, id: number): Promise<Title>;
  popular: PopularTitle[];
  names(media: MediaType, id: number): string[];
  find(name: string): { key: string; title: string; year: number | null; popularity: number }[];
}

/** Votos não estão na lista pública. Quase todo título pouco procurado tem menos de 20 votos no TMDB; os famosos, milhares. */
const votes = (popularity: number) => Math.round(8 * popularity ** 1.6);
const latin = (s?: string) => (s && /\p{Script=Latin}|^\d+$/u.test(s) ? s : undefined);

/** `extras`: nomes brasileiros que faltam no Wikidata, completados à mão. São marcados para o relatório. */
export function localTmdb({ extras = true } = {}): LocalTmdb {
  const all: Entry[] = [];
  const added = existsSync('qa-local/catalog/extras.json') && extras ? (JSON.parse(readFileSync('qa-local/catalog/extras.json', 'utf8')) as Record<string, Partial<Row>>) : {};
  for (const media of ['movie', 'tv'] as const) {
    const brPath = `qa-local/catalog/br-${media}.json`;
    const br = existsSync(brPath) ? (JSON.parse(readFileSync(brPath, 'utf8')) as Record<string, { br?: string; pt?: string; article: string }>) : {};
    const rows = JSON.parse(readFileSync(`qa-local/catalog/${media}.json`, 'utf8')) as Row[];
    for (const r of rows) {
      const wiki = br[r.id];
      if (wiki) {
        r['pt-br'] = wiki.br ?? r['pt-br'] ?? (wiki.pt ? undefined : wiki.article);
        r.alt = [...(r.alt ?? []), ...[wiki.pt, wiki.article].filter((x): x is string => !!x)];
      }
      const extra = added[`${media}:${r.id}`];
      if (extra) Object.assign(r, extra, { extra: true });
      if (r.p < 0.15 && !r['pt-br'] && !extra) continue;
      all.push({ ...r, media, names: [...new Set([r['pt-br'], r.o, r.pt, r.en, r.mul, ...(r.alt ?? [])].filter((x): x is string => !!x).map(normalize))].filter(Boolean) });
    }
  }
  const index = new Map<string, number[]>();
  const people = new Map<string, { name: string; popularity: number; titles: number[] }>();
  all.forEach((e, i) => {
    for (const w of new Set(e.names.flatMap((n) => n.split(' ')))) (index.get(w) ?? index.set(w, []).get(w)!).push(i);
    for (const n of new Set([...(e.cast ?? []), ...(e.crew ?? [])])) {
      const p = people.get(n) ?? { name: n, popularity: 0, titles: [] };
      p.popularity += e.p / 10;
      p.titles.push(i);
      people.set(n, p);
    }
  });
  const peopleList = [...people.values()];
  const peopleIndex = new Map<string, number[]>();
  peopleList.forEach((p, i) => { for (const w of new Set(normalize(p.name).split(' '))) (peopleIndex.get(w) ?? peopleIndex.set(w, []).get(w)!).push(i); });
  const byKey = new Map(all.map((e) => [makeKey(e.media, e.id), e]));

  // Sem tradução, o TMDB devolve o nome original.
  const shown = (e: Entry) => e['pt-br'] ?? latin(e.mul) ?? e.o;
  const summary = (e: Entry): TitleSummary => ({
    key: makeKey(e.media, e.id), mediaType: e.media, tmdbId: e.id, title: shown(e), originalTitle: e.o, year: e.y ?? null, overview: '', poster: null, backdrop: null,
    genreIds: [], voteAverage: 7, voteCount: votes(e.p), popularity: e.p,
  });
  const lookup = (idx: Map<string, number[]>, words: string[]) => {
    const lists = words.map((w) => idx.get(w));
    if (lists.some((l) => !l)) return [];
    const [first, ...rest] = (lists as number[][]).sort((a, b) => a.length - b.length);
    const sets = rest.map((l) => new Set(l));
    return first!.filter((i) => sets.every((s) => s.has(i)));
  };
  const search = async (query: string) => {
    const q = normalize(query);
    const words = q.split(' ').filter(Boolean);
    if (!words.length) return [];
    const hits = lookup(index, words).map((i) => all[i]!).filter((e) => e.names.some((n) => { const w = new Set(n.split(' ')); return words.every((x) => w.has(x)); }));
    const rank = (e: Entry) => (e.names.includes(q) ? 3 : 1) * Math.log1p(e.p) / Math.log1p(Math.min(...e.names.map((n) => Math.abs(n.length - q.length))) + 3);
    return hits.map((e) => ({ e, r: rank(e) })).sort((a, b) => b.r - a.r).slice(0, 20).map((x) => summary(x.e));
  };
  const top = (media: MediaType) => all.filter((e) => e.media === media && e['pt-br'] && (e.y ?? 9999) <= 2024).sort((a, b) => b.p - a.p).slice(0, 160);
  return {
    search,
    async searchPeople(name): Promise<Person[]> {
      return lookup(peopleIndex, normalize(name).split(' ').filter(Boolean)).map((i) => ({ id: i, name: peopleList[i]!.name, popularity: peopleList[i]!.popularity })).sort((a, b) => b.popularity - a.popularity).slice(0, 20);
    },
    searchKeywords: async () => [],
    discover: async () => [],
    personTitles: async (id) => peopleList[id]!.titles.map((i) => summary(all[i]!)),
    async evidence(media, id) {
      const e = byKey.get(makeKey(media, id));
      return { overview: '', keywords: [], cast: (e?.cast ?? []).map((name) => ({ name, character: '' })), crew: e?.crew ?? [], otherTitles: [e?.['pt-br'], e?.pt, e?.en, e?.mul, ...(e?.alt ?? [])].filter((x): x is string => !!x) };
    },
    async details(media, id) {
      const s = summary(byKey.get(makeKey(media, id))!);
      return { ...s, tagline: '', art: null, runtime: null, seasons: null, episodes: null, genres: [], cast: [], directors: [], keywords: [], providers: null, refreshedAt: 1 };
    },
    popular: [...top('movie'), ...top('tv')].map((e) => ({ title: shown(e), original: e.o, mediaType: e.media, year: e.y ?? null })),
    names: (media, id) => byKey.get(makeKey(media, id))?.names ?? [],
    find: (name) => {
      const q = normalize(name);
      return lookup(index, q.split(' ')).map((i) => all[i]!).filter((e) => e.names.includes(q)).sort((a, b) => b.p - a.p).map((e) => ({ key: makeKey(e.media, e.id), title: shown(e), year: e.y ?? null, popularity: e.p }));
    },
  };
}
