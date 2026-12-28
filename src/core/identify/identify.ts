import type { DiscoverParams } from '../tmdb/client';
import { normalize, similarity } from '../text';
import type { MediaType, Named, TitleSummary } from '../types';
import { matchPopular, readClues, type Clues, type PopularTitle, type Source, type TitleClue } from './clues';
import type { Concept } from './lexicon';
import { applyCorrections, type Correction } from './learning';
import { AUTO, levelOf, MARGIN, REVIEW, scoreContext, scoreTitle, supportOf, withSupport, type Evidence, type Match } from './score';

export interface Person extends Named {
  popularity: number;
}

/** O que a identificação precisa saber do TMDB. */
export interface Catalog {
  search(query: string): Promise<TitleSummary[]>;
  searchPeople(name: string): Promise<Person[]>;
  searchKeywords(name: string): Promise<Named[]>;
  personTitles(personId: number): Promise<TitleSummary[]>;
  discover(mediaType: MediaType, params: DiscoverParams): Promise<TitleSummary[]>;
  evidence(mediaType: MediaType, id: number): Promise<Evidence>;
}

export interface Identification {
  /**
   * auto: um título, sem dúvida razoável. list: vários títulos apresentados.
   * review: há candidatos, mas falta certeza. none: nada confiável.
   */
  kind: 'auto' | 'list' | 'review' | 'none';
  matches: Match[];
  /** Texto sugerido para a busca manual. */
  suggestedQuery: string;
}

export interface IdentifyOptions {
  popular?: PopularTitle[];
  corrections?: Correction[];
}

const MAX_QUERIES = 10;
const MAX_CHECKS = 8;

export async function identify(sources: Source[], tmdb: Catalog, options: IdentifyOptions = {}): Promise<Identification> {
  const text = sources.map((s) => s.text).join('\n').trim();
  if (!text) return { kind: 'none', matches: [], suggestedQuery: '' };

  const clues = matchPopular(readClues(sources), sources, options.popular ?? []);
  const people = await findPeople(clues, tmdb);
  // "Christopher Nolan" também é nome de documentário; se é uma pessoa, não é o título.
  const personNames = new Set(people.map((p) => normalize(p.asked)));
  const titles = clues.titles.filter((t) => !personNames.has(normalize(t.text)) || t.strength >= 0.85).slice(0, MAX_QUERIES);

  let matches = await matchTitles(titles, clues, people, tmdb);
  const named = matches.some((m) => !m.incidental && m.confidence >= AUTO);
  if (!named && people.length + clues.concepts.length > 0) {
    const described = await matchContext(clues, people, tmdb);
    // A mesma obra pode ter sido achada pelo nome e pela descrição: vale a evidência mais forte.
    const byKey = new Map(matches.map((m) => [m.title.key, m]));
    for (const m of described) if ((byKey.get(m.title.key)?.confidence ?? 0) < m.confidence) byKey.set(m.title.key, m);
    matches = [...byKey.values()];
  }
  matches = applyCorrections(text, matches, options.corrections ?? [])
    .filter((m) => m.confidence >= REVIEW)
    .sort((a, b) => Number(a.incidental) - Number(b.incidental) || b.confidence - a.confidence || b.title.popularity - a.title.popularity)
    .slice(0, 12);

  return { kind: decide(matches), matches, suggestedQuery: titles.find((t) => !t.incidental)?.text ?? '' };
}

export function decide(matches: Match[]): Identification['kind'] {
  const main = matches.filter((m) => !m.incidental);
  if (!main.length) return matches.length ? 'review' : 'none';
  const strong = main.filter((m) => m.level === 'high');
  if (new Set(strong.map((m) => m.clue || m.title.key)).size >= 2) return 'list';
  const [first, second] = main;
  // O elenco citado separa refilmagens com o mesmo nome.
  const clear = !second || first!.confidence - second.confidence >= MARGIN || (!!first!.confirmed && !second.confirmed);
  if (first!.confidence >= AUTO && clear) return 'auto';
  // Uma lista em que só parte dos nomes foi confirmada ainda é uma lista.
  const listed = new Set(main.filter((m) => m.level !== 'low' && m.via === 'title').map((m) => m.clue));
  return listed.size >= 3 ? 'list' : 'review';
}

// -------------------------------------------------------------------- pessoas

interface FoundPerson extends Person {
  /** Como o nome aparece no texto. */
  asked: string;
}

async function findPeople(clues: Clues, tmdb: Catalog): Promise<FoundPerson[]> {
  const found = await Promise.all(
    clues.people.map(async ({ name, cued }): Promise<FoundPerson | null> => {
      const single = !normalize(name).includes(' ');
      if (single && !cued) return null;
      const pick = (list: Person[]) =>
        list
          .filter((p) => (single ? normalize(p.name).split(' ').includes(normalize(name)) : similarity(p.name, name) >= 0.85))
          .sort((a, b) => b.popularity - a.popularity)[0];
      let best = pick(await tmdb.searchPeople(name));
      if (!best && !single) {
        // "Leonardo de Caprio": a transcrição errou parte do nome, então procura por cada ponta dele.
        const words = name.split(' ');
        const lists = await Promise.all([words[0]!, words.at(-1)!].map((w) => tmdb.searchPeople(w)));
        best = pick(lists.flat());
      }
      return best && (cued || best.popularity >= 1) ? { ...best, asked: name } : null;
    }),
  );
  const unique = new Map<number, FoundPerson>();
  for (const p of found) if (p && !unique.has(p.id)) unique.set(p.id, p);
  return [...unique.values()].slice(0, 3);
}

// ---------------------------------------------------------- títulos citados

async function matchTitles(titles: TitleClue[], clues: Clues, people: FoundPerson[], tmdb: Catalog): Promise<Match[]> {
  const best = new Map<string, Match>();
  const keep = (m: Match) => {
    const old = best.get(m.title.key);
    if (!old || (old.incidental && !m.incidental) || (old.incidental === m.incidental && old.confidence < m.confidence)) best.set(m.title.key, m);
  };

  await Promise.all(
    titles.map(async (clue) => {
      const results = (await tmdb.search(clue.text)).slice(0, 8);
      let scored = results.map((title) => ({ title, score: scoreTitle(clue, title, clues.mediaType) }));
      const top = Math.max(0, ...scored.map((s) => s.score));
      // O TMDB achou por um título alternativo: confere antes de descartar.
      if (results[0] && top < 0.75 && clue.strength >= 0.6) {
        const { otherTitles } = await tmdb.evidence(results[0].mediaType, results[0].tmdbId);
        scored = scored.map((s, i) => (i ? s : { ...s, score: scoreTitle(clue, s.title, clues.mediaType, otherTitles) }));
      }
      for (const { title, score } of scored) {
        if (score < REVIEW) continue;
        keep({
          title,
          confidence: score,
          level: levelOf(score),
          clue: clue.text,
          incidental: clue.incidental,
          via: 'title',
          reasons: [reasonFor(clue)],
        });
      }
    }),
  );

  // "Duna" dentro de "Duna: Parte Dois" é a mesma menção, não outro filme.
  const all = [...best.values()];
  const strongClues = new Set(all.filter((m) => m.level === 'high').map((m) => normalize(m.clue)));
  const list = all.filter((m) => {
    const mine = normalize(m.clue);
    return ![...strongClues].some((c) => c !== mine && ` ${c} `.includes(` ${mine} `));
  });

  const asked = people.map((p) => p.name);
  const worth = asked.length > 0 || clues.concepts.length > 0 || clues.names.length > 1;
  if (!worth) return list;
  const checked = await Promise.all(
    list
      .sort((a, b) => b.confidence - a.confidence)
      .map(async (m, i) => {
        if (i >= MAX_CHECKS || m.incidental) return m;
        const s = supportOf(clues, asked, await tmdb.evidence(m.title.mediaType, m.title.tmdbId));
        const confidence = withSupport(m.confidence, s, asked.length);
        return { ...m, confidence, level: levelOf(confidence), confirmed: s.people.length + s.characters.length > 0, reasons: [...m.reasons, ...explain(s)] };
      }),
  );
  return checked;
}

function reasonFor(clue: TitleClue): string {
  if (clue.via) return `Citado no Reel: ${clue.via}`;
  const where = { text: 'no texto', ocr: 'na imagem', speech: 'no áudio' };
  return `Título ${clue.sources.map((s) => where[s]).join(' e ')}`;
}

function explain(s: { people: string[]; characters: string[]; concepts: string[] }): string[] {
  return [
    ...(s.people.length ? [`Com ${s.people.join(' e ')}`] : []),
    ...(s.characters.length ? [`Personagem: ${s.characters[0]}`] : []),
    ...(s.concepts.length ? [`Tema: ${s.concepts.map((c) => c.replace(/-/g, ' ')).join(', ')}`] : []),
  ];
}

// ------------------------------------------------- obras descritas, sem nome

async function keywordIds(concept: Concept, tmdb: Catalog): Promise<number[]> {
  const lists = await Promise.all(
    concept.keywords.map(async (k) => (await tmdb.searchKeywords(k)).filter((r) => r.name.toLowerCase() === k)),
  );
  return lists.flat().map((k) => k.id);
}

async function matchContext(clues: Clues, people: FoundPerson[], tmdb: Catalog): Promise<Match[]> {
  const media: MediaType[] = clues.mediaType ? [clues.mediaType] : ['movie', 'tv'];
  const pool = new Map<string, { title: TitleSummary; hits: number }>();
  const put = (list: TitleSummary[]) => {
    for (const title of new Map(list.map((t) => [t.key, t])).values()) {
      const old = pool.get(title.key);
      pool.set(title.key, { title, hits: (old?.hits ?? 0) + 1 });
    }
  };
  // Um tema sozinho descreve centenas de obras; só vale junto de outra pista.
  if (people.length === 0 && clues.concepts.length < 2) return [];

  const concepts = clues.concepts.slice(0, 4);
  const [filmographies, themes] = await Promise.all([
    Promise.all(people.map((p) => tmdb.personTitles(p.id))),
    Promise.all(
      concepts.map(async (concept) => {
        const ids = await keywordIds(concept, tmdb);
        if (!ids.length) return [];
        const params = { with_keywords: ids.join('|'), sort_by: 'vote_count.desc', 'vote_count.gte': 200 };
        return (await Promise.all(media.map((m) => tmdb.discover(m, params)))).flat();
      }),
    ),
  ]);
  filmographies.forEach(put);
  themes.forEach(put);

  const candidates = [...pool.values()]
    .filter(({ title }) => media.includes(title.mediaType) && title.voteCount >= 100)
    // Quem aparece em mais de uma consulta vem primeiro; sinopse e popularidade desempatam.
    .map((c) => ({ ...c, rank: c.hits * 10 + overlapOf(clues, c.title.overview) * 4 + Math.log10(1 + c.title.voteCount) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 14);

  const asked = people.map((p) => p.name);
  const scored = await Promise.all(
    candidates.map(async ({ title }) => {
      const s = supportOf(clues, asked, await tmdb.evidence(title.mediaType, title.tmdbId));
      const signals = s.people.length + s.characters.length + s.concepts.length;
      const wanted = asked.length + concepts.length;
      return { title, s, signals, score: signals >= 2 ? scoreContext(s) : 0, complete: s.people.length + s.concepts.length >= wanted };
    }),
  );
  scored.sort((a, b) => b.score - a.score || b.title.voteCount - a.title.voteCount);
  const [first, second] = scored;
  return scored
    .filter((c) => c.score >= REVIEW)
    .slice(0, 6)
    .map((c) => {
      // Só a obra que confirma tudo o que foi dito, com folga sobre as outras, ganha certeza.
      const apart = c.score - (second?.score ?? 0) >= 0.2 || (c.signals >= 3 && !second?.complete);
      const unique = c === first && c.complete && apart;
      const confidence = unique ? Math.min(0.92, c.score + 0.22) : Math.min(c.score, 0.8);
      return { title: c.title, confidence, level: levelOf(confidence), clue: '', incidental: false, via: 'context' as const, reasons: explain(c.s) };
    });
}

function overlapOf(clues: Clues, overview: string): number {
  const words = normalize(overview);
  let n = 0;
  for (const s of clues.stems) if (words.includes(s)) n++;
  return n;
}
