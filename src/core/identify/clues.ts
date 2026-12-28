import { extractTitles, type Candidate } from '../share/extract-titles';
import { normalize, similarity } from '../text';
import type { MediaType } from '../types';
import { COMMON, CONCEPTS, FILLER, KNOWN, type Concept } from './lexicon';

export type SourceKind = 'text' | 'ocr' | 'speech';
export interface Source {
  kind: SourceKind;
  text: string;
}

export interface TitleClue extends Candidate {
  sources: SourceKind[];
  /** Citado só como comparação ("lembra", "do mesmo diretor de"). */
  incidental: boolean;
  /** Personagem ou sigla que levou ao título. */
  via?: string;
}

export interface Clues {
  titles: TitleClue[];
  /** Nomes próprios que podem ser de pessoas; `cued` = o texto diz que é ator ou direção. */
  people: { name: string; cued: boolean }[];
  /** Todos os nomes próprios, para comparar com personagens. */
  names: string[];
  concepts: Concept[];
  mediaType: MediaType | null;
  season: number | null;
  episode: number | null;
  /** Radicais das palavras de conteúdo, para comparar com sinopses. */
  stems: Set<string>;
}

const COMPARISON =
  /(?:lembra(?:ndo)?|parecid[oa]s?|estilo|tipo|similar(?:es)?|semelhantes?|igual|inspirad[oa]|melhor(?: do)? que|pior(?: do)? que|n[ií]vel|gost(?:a|ou|am)|curt(?:e|iu|em)|f[ãa]s?|mesm[oa]s? (?:diretor|diretora|criador|criadores|autor|produtores)|dos? (?:diretor|criador|criadores)|like|similar|better than|reminds|fans?|creators?|director)(?:\s+(?:me|muito|de|d[oa]s?|a|ao|à|com|n[oa]|em|que|o|os|as|to|of|the|than|if|you|liked?|loved?))*\s*["“‘']?$/iu;

const TITLE_CUE =
  /(?:filmes?|s[eé]ries?|movie|film|show|series|chama(?:d[oa]|-se)?|nome (?:é|dele é|dela é)|t[ií]tulo é|favorit[oa] é|assist\w*|ver|vejam?|viu|vi|recomendo|indico|watch(?:ed|ing)?|called|epis[oó]dio de|temporada de|final de|cena de|trailer de)(?:\s+(?:o|a|os|as|é|ao|à|um|uma|the|filme|s[eé]rie|movie|chamad[oa]|se chama|hoje|já|também|agora|favorit[oa]))*\s*["“‘']?$/iu;
const AFTER_CUE = /^["”’']?\s*(?:,\s*)?(?:é|foi|is|was)\s+(?:um|uma|o|a|simplesmente|the|an?)?\s*(?:[\p{L}]+\s+){0,2}(?:filme|s[eé]rie|obra|movie|show|film)/iu;
/** Verbos que também servem para gente e lugares: "vi a Maria", "recomendo Paraty". */
const WEAK_CUE = /(?:ver|vejam?|viu|vi|recomendo|indico|chama(?:d[oa]|-se)?|called|final de|nome (?:é|dele é|dela é))(?:\s+(?:o|a|os|as|é|ao|à|um|uma|the|hoje|já|também|agora))*\s*["“‘']?$/iu;
export const SCREEN_WORLD = /\b(?:filmes?|s[eé]ries?|cinemas?|temporadas?|epis[oó]dios?|netflix|hbo|prime video|disney\+?|movies?|films?|tv show|imax|streaming|oscar)\b/iu;
const PERSON_CUE =
  /(?:(?:filmes?|s[eé]ries?|obras?|cl[aá]ssicos?)(?:\s+[\p{L}]+)?\s+(?:do|da|de|com)|diretora?|diretor é|at(?:or|riz)|dirigid[oa] por|estrelad[oa] por|atua[cç][aã]o d[oa]|(?:directed )?by|starring|actor|actress)(?:\s+(?:o|a))?\s*$/iu;

const PERSON_AFTER = /^\s+(?:faz|interpreta|vive|atua|dirigiu|dirige|plays|directed)\s/iu;

const CONNECTOR = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'o', 'a', 'os', 'em', 'no', 'na', 'ao', 'the', 'of', 'and', 'in', 'for', 'to', 'von', 'van', 'del', 'la']);
const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’]*(?:-[\p{L}\p{N}]+)*/gu;
const isProper = (w: string) => /^[\p{Lu}\p{N}]/u.test(w);

/** Rótulos da tela do Instagram, horários e contadores que aparecem em prints. */
const SCREEN_NOISE =
  /^(?:reels?|seguir|seguindo|follow(?:ing)?|curtir|curtidas?|likes?|coment[aá]rios?|adicion(?:e|ar) (?:um )?coment[aá]rio.*|enviar|compartilhar|amigos|friends|para voc[eê]|[aá]udio original.*|original audio.*|ver tradu[cç][aã]o|see translation|\.\.\. ?mais|mais|more|patrocinado|sponsored|@?[a-z0-9._]*[._][a-z0-9._]*|[\d.,:\s]+(?:mil|mi|k|m)?|\d+ ?%|[45]g|lte|wi-?fi)$/iu;

export function cleanScreenText(text: string): string {
  const seen = new Set<string>();
  return text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => {
      const key = normalize(l);
      if (key.length < 2 || SCREEN_NOISE.test(l) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join('\n');
}

interface Mention {
  text: string;
  strength: number;
  person: boolean;
}

/** Sequências de nomes próprios em frases corridas, com o contexto que as cerca. */
function mentions(text: string): Mention[] {
  const out: Mention[] = [];
  for (const sentence of text.split(/[.!?;\n]+(?=\s|$)|\n/u)) {
    const words = [...sentence.matchAll(WORD)].map((m) => ({ w: m[0], at: m.index, end: m.index + m[0].length }));
    // Texto todo em maiúsculas não distingue nomes próprios.
    const letters = sentence.replace(/[^\p{L}]/gu, '');
    if (letters.length > 12 && letters === letters.toUpperCase()) continue;
    for (let i = 0; i < words.length; i++) {
      if (!isProper(words[i]!.w) || /[#@]/.test(sentence[words[i]!.at - 1] ?? '')) continue;
      let last = i;
      for (let j = i + 1; j < words.length && j - i < 9; j++) {
        const gap = sentence.slice(words[j - 1]!.end, words[j]!.at);
        if (!/^(?:\s+|:\s+)$/.test(gap)) break;
        if (isProper(words[j]!.w)) last = j;
        else if (!CONNECTOR.has(words[j]!.w.toLowerCase())) break;
      }
      let first = i;
      // No começo da frase, "Quem", "Esse" e "Minha" são maiúsculas só por posição.
      while (first < last && COMMON.has(normalize(words[first]!.w)) && !['o', 'a', 'os', 'as', 'the'].includes(normalize(words[first]!.w))) first++;
      const run = sentence.slice(words[first]!.at, words[last]!.end);
      const before = sentence.slice(0, words[first]!.at);
      const after = sentence.slice(words[last]!.end);
      i = last;
      if (COMMON.has(normalize(run)) || normalize(run).length < 2) continue;
      const cued = TITLE_CUE.test(before) && (SCREEN_WORLD.test(text) || !WEAK_CUE.test(before));
      out.push({
        text: run,
        strength: cued ? 0.8 : AFTER_CUE.test(after) ? 0.75 : 0.4,
        person: PERSON_CUE.test(before) || PERSON_AFTER.test(after),
      });
    }
  }
  return out;
}

/** Verdadeiro se todas as vezes em que o título aparece são comparações. */
function isIncidental(text: string, title: string): boolean {
  const haystack = text.toLowerCase();
  const needle = title.toLowerCase();
  let at = haystack.indexOf(needle);
  if (at < 0) return false;
  for (; at >= 0; at = haystack.indexOf(needle, at + needle.length)) {
    const before = text.slice(Math.max(0, at - 70), at).split(/[.!?\n]/).pop()!;
    if (!COMPARISON.test(before)) return false;
  }
  return true;
}

const pad = (s: string) => ` ${normalize(s)} `;

function hasWord(padded: string, word: string): boolean {
  return word.endsWith('*') ? padded.includes(` ${word.slice(0, -1)}`) : padded.includes(` ${word} `);
}

export function stem(word: string): string {
  return word.replace(/(?:mente|oes|aes|ais|eis|s)$/, '').slice(0, 7);
}

export function stemsOf(text: string): Set<string> {
  return new Set(
    normalize(text)
      .split(' ')
      .filter((w) => w.length >= 5 && !FILLER.has(w) && !COMMON.has(w))
      .map(stem),
  );
}

export function readClues(sources: Source[]): Clues {
  const titles = new Map<string, TitleClue>();
  const people = new Map<string, { name: string; cued: boolean }>();
  const names = new Set<string>();

  const add = (c: Candidate, kind: SourceKind, text: string, via?: string) => {
    const key = normalize(c.text);
    if (!key) return;
    const old = titles.get(key);
    const incidental = isIncidental(text, via ?? c.text);
    if (!old) {
      titles.set(key, { ...c, sources: [kind], incidental, via });
      return;
    }
    titles.set(key, {
      ...old,
      strength: Math.max(old.strength, c.strength),
      year: old.year ?? c.year,
      mediaType: old.mediaType ?? c.mediaType,
      sources: old.sources.includes(kind) ? old.sources : [...old.sources, kind],
      incidental: old.incidental && incidental,
    });
  };

  const all = sources
    .map((s) => ({ ...s, text: s.kind === 'ocr' ? cleanScreenText(s.text) : s.text }))
    .filter((s) => s.text.trim());

  for (const { kind, text } of all) {
    // "T3 E5", "temporada 2" e afins atrapalham a busca pelo nome.
    const plain = text.replace(/\b(?:[st]\d{1,2}\s*[:.]?\s*ep?\d{1,3}|(?:\d{1,2}[ªa]\s+)?temporada(?:\s+\d{1,2})?|epis[oó]dio\s+\d{1,3})\b/giu, ' ');
    for (const c of extractTitles(plain, 14)) {
      // Fora de legendas, a "primeira linha" não tem significado especial.
      if (kind === 'speech' && c.strength <= 0.6) continue;
      add(c, kind, text);
    }
    if (kind === 'ocr') {
      for (const line of text.split('\n')) {
        const words = line.split(' ').length;
        if (words <= 7 && !COMMON.has(normalize(line)) && !/[#@]/.test(line)) add({ text: line, year: null, mediaType: null, strength: 0.6 }, kind, text);
      }
    }
    for (const m of mentions(plain)) {
      names.add(m.text);
      // "Fulano e Beltrana" são duas pessoas, mas "Romeu e Julieta" continua sendo um título.
      for (const part of new Set([m.text, ...m.text.split(/\s+(?:e|and)\s+/)])) {
        const name = part.replace(/^(?:o|a|the)\s+/i, '');
        if (name !== m.text) names.add(name);
        const length = name.split(' ').length;
        if (!m.person && (length < 2 || length > 4)) continue;
        const old = people.get(normalize(name));
        people.set(normalize(name), { name, cued: m.person || !!old?.cued });
      }
      if (!m.person) add({ text: m.text, year: null, mediaType: null, strength: m.strength }, kind, text);
    }
    const padded = pad(text);
    for (const known of KNOWN) {
      if (!padded.includes(` ${known.alias} `)) continue;
      // Siglas curtas só valem com um sinal de que o assunto é série.
      if (known.kind === 'sigla' && !/s[eé]rie|temporada|epis[oó]dio|season|#/iu.test(text)) continue;
      add({ text: known.title, year: null, mediaType: known.mediaType, strength: 0.75 }, kind, text, known.alias);
    }
  }

  const joined = all.map((s) => s.text).join('\n');
  // Transcrições partem palavras raras: "Metan-Fetamina".
  const padded = `${pad(joined)}${pad(joined.replace(/(\p{L})-(\p{L})/gu, '$1$2'))}`;
  const season = /(?:\bT|\bS|temporada\s+)(\d{1,2})\b|\b(\d{1,2})[ªa]\s+temporada/iu.exec(joined);
  const episode = /(?:\bEP?\.?\s?|epis[oó]dio\s+)(\d{1,3})\b/iu.exec(joined);
  const seasonNumber = season ? Number(season[1] ?? season[2]) : null;
  const saysTv = /\bs[eé]ries?\b|temporada|epis[oó]dio|tv show|\bseason\b/iu.test(joined);
  const saysMovie = /\bfilmes?\b|\bmovies?\b|longa-metragem/iu.test(joined);

  return {
    titles: [...titles.values()].sort((a, b) => b.strength - a.strength || b.sources.length - a.sources.length),
    people: [...people.values()].sort((a, b) => Number(b.cued) - Number(a.cued)).slice(0, 6),
    names: [...names],
    concepts: CONCEPTS.filter((x) => x.words.some((w) => hasWord(padded, w))),
    mediaType: saysTv === saysMovie ? null : saysTv ? 'tv' : 'movie',
    season: seasonNumber,
    episode: seasonNumber !== null && episode ? Number(episode[1]) : null,
    stems: stemsOf(joined),
  };
}

export interface PopularTitle {
  title: string;
  original: string;
  mediaType: MediaType;
  year: number | null;
}

/**
 * Completa as pistas com uma lista local de títulos conhecidos: acha nomes em
 * transcrições sem maiúsculas e corrige erros de grafia, que a busca do TMDB não perdoa.
 */
export function matchPopular(clues: Clues, sources: Source[], popular: PopularTitle[]): Clues {
  const titles = clues.titles.map((t) => ({ ...t }));
  const has = (name: string) => titles.some((t) => normalize(t.text) === normalize(name));

  for (const t of titles) {
    const length = normalize(t.text).length;
    if (t.strength < 0.6 || length < 5) continue;
    let best: { name: string; score: number } | null = null;
    for (const p of popular) {
      for (const name of [p.title, p.original]) {
        if (Math.abs(normalize(name).length - length) > 3) continue;
        const score = similarity(t.text, name);
        if (score > (best?.score ?? 0)) best = { name, score };
      }
    }
    if (best && best.score < 1 && best.score >= 0.72 && !has(best.name)) {
      // A grafia corrigida vale um pouco menos que a escrita certa.
      t.strength = Math.max(0.5, t.strength - 0.08);
      t.text = best.name;
    }
  }

  for (const { kind, text } of sources) {
    if (kind === 'ocr') continue;
    const padded = pad(text);
    for (const p of popular) {
      for (const name of new Set([p.title, p.original])) {
        const key = normalize(name);
        const words = key.split(' ');
        if (words.length === 1 ? key.length < 7 : key.length < 8) continue;
        if (words.every((w) => COMMON.has(w)) || !padded.includes(` ${key} `) || has(name)) continue;
        const flat = normalize(text);
        const before = flat.slice(0, flat.indexOf(key));
        titles.push({
          text: name,
          year: null,
          mediaType: null,
          strength: TITLE_CUE.test(before) && (SCREEN_WORLD.test(text) || !WEAK_CUE.test(before)) ? 0.8 : words.length >= 3 ? 0.65 : 0.45,
          sources: [kind],
          incidental: COMPARISON.test(before.slice(-70)),
        });
      }
    }
  }
  return { ...clues, titles: titles.sort((a, b) => b.strength - a.strength) };
}
