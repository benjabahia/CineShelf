import { normalize, similarity } from '../text';
import { COMMON, FILLER } from './lexicon';

/** Linha que o código nativo coloca entre um quadro e outro do vídeo. */
export const FRAME = '\f';

export interface ScreenTitle {
  text: string;
  /** 0 a 1, como em Candidate. */
  strength: number;
  position?: number;
  /** "OBSESSÃO" + "(Obsession)": o segundo nome confirma o primeiro. */
  original?: string;
  /** O vídeo apresenta a obra: "ele se chama…", plataforma embaixo, nome original ao lado. */
  named?: boolean;
}

export interface Screen {
  /** Texto do vídeo sem a grade do perfil nem o que fica parado no cenário. */
  text: string;
  titles: ScreenTitle[];
  /** Total de itens de uma lista numerada na tela ("4. 3. 2. 1."). */
  total: number | null;
}

/** "▷ 102 mil", "2,4M": visualizações sobre as capas de um perfil. O "▷" costuma virar "D", ">" ou "C)". */
const VIEWS = /^\W*(?:[A-Z(]{1,2}\W+)?\d{1,3}(?:[.,]\s?\d)?\s?(?:m(?:il?|[a-z•'!1]{1,2})|M|K)\W*$/u;
const SERVICE = '(?:netflix|h[be]o(?: ?max)?|max|prime ?video|amazon(?: prime)?(?: video)?|disney ?\\+?|globoplay|apple ?tv ?\\+?|paramount ?\\+?|lionsgate ?\\+?|(?:you|u) ?tube|mubi|telecine|crunchyroll|cinemas?)';
/** "Netflix", "Netflix e Prime Video", "YouTube, Lionsgate+". */
const PLATFORM = new RegExp(`^\\W*(?:n[oa] )?${SERVICE}(?:\\s*(?:,|/|\\||\\be\\b|&)\\s*(?:n[oa] )?${SERVICE})*\\W*$`, 'iu');
const PLATFORM_WORD = /\s+(?:NETFLIX|HBO(?: MAX)?|PRIME VIDEO|DISNEY ?\+?|GLOBOPLAY|APPLE TV ?\+?|PARAMOUNT ?\+?|MUBI)$/u;
const PLATFORM_TAIL = /\s*[([]\s*(?:net[ft]|hb|max|prim|amaz|disn|glob|app|para|yout|mubi|tele|star|crun|look|cine)[^)\]]*[)\]]?\W*$/iu;
/** Siglas e destaques que aparecem em maiúsculas sem ser nome de obra. */
const SHOUTED = new Set('hbo tv cgi eua usa imdb ia pt br ok wifi led oled gps dna fbi cia nba ceo rj sp mg dc spoiler spoilers atencao cuidado parte final'.split(' '));

const flat = (s: string) => normalize(s).replace(/ /g, '');
const letters = (s: string) => s.replace(/[^\p{L}]/gu, '');

/** O OCR troca I por l e perde o til em textos maiúsculos: "FAMíLlA" → "FAMÍLIA". */
function mend(word: string): string {
  const all = letters(word);
  const upper = all.replace(/[^\p{Lu}]/gu, '').length;
  return all.length >= 3 && upper / all.length >= 0.6 && upper < all.length ? word.replace(/l/g, 'I').toUpperCase() : word;
}
/** "0 PREDESTINADO" também é "O PREDESTINADO". */
const mendLine = (line: string) => line.split(' ').map(mend).join(' ').replace(/(^|[\s"“])0(?= \p{Lu}{2})/gu, '$1O');

const isUpper = (word: string) => {
  const all = letters(word);
  return all.length > 0 && all === all.toUpperCase() && all !== all.toLowerCase();
};
const isShouted = (line: string) => letters(line).length >= 2 && line.split(' ').every((w) => !letters(w) || isUpper(w));

/** Quadros em que aparece um perfil do Instagram: as capas são de outros vídeos. */
const views = (frame: string[]) => frame.filter((l) => VIEWS.test(l)).length;

interface Group {
  forms: Map<string, number>;
  frames: Set<number>;
}

/** Junta as leituras parecidas do mesmo texto. */
function grouped(entries: { text: string; frame: number }[], limit: number): Group[] {
  const groups: Group[] = [];
  for (const { text, frame } of entries) {
    let group = groups.find((g) => [...g.forms.keys()].some((f) => similarity(f, text) >= limit));
    if (!group) groups.push((group = { forms: new Map(), frames: new Set() }));
    group.forms.set(text, (group.forms.get(text) ?? 0) + 1);
    group.frames.add(frame);
  }
  return groups;
}

/** "SEUS AMIGOS E VIZINHOS" vale mais que "SEUS A GOS E VI NHOS", e "O ABRIGO", mais que "OABRIGO". */
const legible = (s: string) => s.split(' ').reduce((sum, w) => sum + (letters(w).length >= 3 ? 1 : /^(?:[aoe]|as|os|d[aeo]|[en]m|n[ao]|um|the|of)$/iu.test(w) ? 0.1 : -1), letters(s).length / 100);
/** A leitura mais parecida com todas as outras: um erro do OCR raramente se repete igual. */
function agreed(group: Group): string {
  const forms = [...group.forms];
  let best = forms[0]![0];
  let top = -1;
  for (const [a] of forms) {
    const score = forms.reduce((sum, [b, n]) => sum + n * similarity(a, b), 0);
    // Empate: a escrita com mais palavras inteiras, que a busca entende melhor.
    if (score > top + 1e-9 || (Math.abs(score - top) < 1e-9 && legible(a) > legible(best))) {
      best = a;
      top = score;
    }
  }
  return best;
}

const MARKER = /^\W{0,3}(\d{1,2}|[lI](?=\s*[.)]))\s*(?:[ºª°o]\s*)?[.):;/,'’\-–]{1,2}\s*(.*)$/u;

/** "7. DUNA: PARTE 3 2. TUDO PODE SER VISTO": duas colunas lidas como uma linha. */
const columns = (line: string) => line.split(/\s+(?=(?:\d{1,2}|[lI])[.)]\s*(?:\p{Lu}|$))/u);

interface Listed {
  titles: ScreenTitle[];
  total: number | null;
  /** Linhas usadas pela lista, por quadro. */
  used: Set<string>;
}

function numberedList(frames: string[][], isScenery: (line: string) => boolean): Listed {
  const none: Listed = { titles: [], total: null, used: new Set() };
  const items = new Map<number, { text: string; frame: number; loose: boolean }[]>();
  const shown = new Map<number, number>();
  const used = new Set<string>();
  let listFrames = 0;

  frames.forEach((frame, f) => {
    const cells = frame.flatMap((line) => columns(line).map((text) => ({ text, line })));
    const marks = cells.map(({ text }) => MARKER.exec(text));
    const numbers = new Set(marks.flatMap((m) => (m ? [Number(m[1]) || 1] : [])).filter((n) => n >= 1 && n <= 30));
    if (numbers.size < 2) return;
    listFrames++;
    for (const n of numbers) shown.set(n, (shown.get(n) ?? 0) + 1);
    marks.forEach((m, i) => {
      if (!m) return;
      const at = Number(m[1]) || 1;
      const next = cells[i + 1];
      // O número pode ter ficado sozinho, com o nome na linha de baixo.
      const loose = letters(m[2]!).length < 2;
      const raw = loose ? (next && !marks[i + 1] ? next.text : '') : m[2]!;
      used.add(`${f}|${cells[i]!.line}`);
      const text = mendLine(raw).replace(PLATFORM_TAIL, '').replace(/^[^\p{L}\p{N}(]+|[\s"'“”,;:([*\-–—]+$/gu, '').trim();
      if (normalize(text).length < 2 || text.split(' ').length > 9) return;
      if (loose && next) {
        if (!isShouted(text)) return;
        used.add(`${f}|${next.line}`);
      }
      // "9. AS MENINAS SUPER" + "PODEROSAS": nome quebrado em duas linhas.
      const below = i + (loose ? 2 : 1);
      const more = cells[below];
      const rest = more && !marks[below] && isShouted(text) && /^\p{Lu}/u.test(more.text) ? mendLine(more.text) : '';
      const broken = !!rest && isShouted(rest) && letters(rest).length >= 3 && !PLATFORM.test(rest) && !isScenery(more!.text) && similarity(text, rest) < 0.6;
      if (broken) used.add(`${f}|${more!.line}`);
      items.set(at, [...(items.get(at) ?? []), { text: broken ? `${text} ${rest.replace(/[\s"'“”,;:.]+$/u, '')}` : text, frame: f, loose }]);
    });
  });

  // Um número solto na tela não é lista; "4. 3. 2. 1." repetido em vários quadros é.
  const steady = [...shown].filter(([, n]) => n >= 2 || listFrames < 3).map(([n]) => n);
  if (steady.length < 2 || !steady.includes(1) && !steady.includes(2)) return none;
  // "1" e "5" soltos num pôster não formam uma lista: faltam os do meio.
  if (steady.length < Math.max(...steady) * 0.5) return none;
  const all = [...items.values()].flat();
  if (!all.length) return none;
  const shouted = all.filter((i) => isShouted(i.text)).length > all.length / 2;

  const titles: ScreenTitle[] = [];
  const total = Math.max(...steady);
  for (const [position, seen] of items) {
    if (position > total) continue;
    // Se os nomes da lista são todos em maiúsculas, a frase ao lado de um número vazio não é um deles.
    const fits = shouted ? seen.filter((i) => isShouted(i.text)) : seen;
    const read = grouped(fits, 0.6).sort((a, b) => b.frames.size - a.frames.size).slice(0, 2);
    // "POWER" e "POWER RANGERS" na mesma posição são o mesmo item, uma vez lido só em parte.
    const partial = (g: Group) => read.some((o) => o !== g && flat(agreed(o)).length > flat(agreed(g)).length && flat(agreed(o)).startsWith(flat(agreed(g))));
    for (const group of read.filter((g) => !partial(g))) {
      const text = agreed(group);
      const often = group.frames.size >= 2 || listFrames <= 3 || position === Math.min(...steady);
      titles.push({ text, position, strength: often ? 0.92 : 0.72 });
    }
  }
  return { titles, total, used };
}

/** "9º)" costuma ser lido como "90)". */
const REVEALED = /^\W{0,3}(\d{1,3})\s*[ºª°o?]?\s*[.)][\s:'’\-–]*(\p{L}.*)$/u;

/** Contagem que mostra um item por vez: "4. EM SILÊNCIO", depois "3. A CAÇA"… */
function countdown(frames: string[][]): Listed | null {
  const seen = frames.flatMap((frame, f) =>
    frame.flatMap((line) => {
      const m = REVEALED.exec(line);
      return m ? [{ n: Number(m[1]), text: tidy(mendLine(m[2]!)), frame: f, line }] : [];
    }),
  );
  if (new Set(seen.map((s) => s.n)).size >= 2 && seen.every((s) => s.n % 10 === 0)) {
    const first = seen[0]!.n;
    // "10)" abre a contagem como décimo ou fecha como primeiro.
    for (const s of seen) s.n = s.n === 10 && first === 10 && s.frame < frames.length / 2 ? 10 : s.n / 10;
  }
  const order = [...new Set(seen.map((s) => s.n))];
  const steps = order.slice(1).map((n, i) => Math.sign(n - order[i]!));
  if (order.length < 3 || order.some((n) => n < 1 || n > 30) || new Set(steps).size !== 1) return null;
  const titles = order.flatMap((position): ScreenTitle[] => {
    const [group] = grouped(seen.filter((s) => s.n === position && isName(s.text)), 0.6).sort((a, b) => b.frames.size - a.frames.size);
    return group ? [{ text: agreed(group), position, strength: group.frames.size >= 2 ? 0.92 : 0.84 }] : [];
  });
  return titles.length >= 2 ? { titles, total: Math.max(...order), used: new Set(seen.map((s) => `${s.frame}|${s.line}`)) } : null;
}

const CONNECTOR = /^(?:a|o|as|os|e|é|de|da|do|das|dos|em|no|na|ao|à|the|of|and|in|to|\d+)[:,]?$/iu;
/** "assista", "se chama", "o nome é": o que vem depois é a obra recomendada. */
const PRESENTS =
  /(?<![\p{L}\p{N}@._])(?:assist(?:a|am|e|i|ir)(?: agora| logo| ent[aã]o)?|se chama|chamad[oa]|nome (?:d\p{L}+ (?:\p{L}+ )?)?[eé]|digit[ea]|procur[ea] por|d[eê] uma chance (?:a|para|pra))(?: (?:a|o|ao|à|em|por|filme|s[eé]rie))*\s*[:"“'‘]?$/iu;
/** "no filme A PRAIA": é nome de obra, mas pode ser só uma das citadas. */
const OF_KIND = /(?:^|\s)(?:o|a|do|da|no|na|nov[oa]|ess[ea]|est[ea]) (?:filme|s[eé]rie|miniss[eé]rie)(?: chamad[oa])?\s*[:"“'‘]?$/iu;
/** "Eu já te falo o nome": o que aparece depois, em destaque, é a resposta. */
const PROMISED = /\b(?:ja|vou|vai|logo) (?:te |lhe |vos )?(?:falo|falar|conto|contar|digo|dizer|passo|passar|descobrir)(?: \w+)? nome\b/;
const QUOTED = /["“]([^"“”]{3,70})["”]/gu;
const LAST_WORDS = 60;

/** "e assista A LESTE DO ÉDEN": maiúsculas no meio de uma frase comum destacam o nome da obra. */
function highlighted(frame: string[], skip: (line: string) => boolean): { text: string; before: string }[] {
  const words = frame.filter((l) => !skip(l)).flatMap((l, line) => mendLine(l).split(' ').map((w) => ({ w, line })));
  const out: { text: string; before: string }[] = [];
  for (let i = 0; i < words.length; i++) {
    if (!isUpper(words[i]!.w)) continue;
    let last = i;
    for (let j = i + 1; j < words.length && j - i < 10; j++) {
      const { w } = words[j]!;
      if (isUpper(w)) last = j;
      else if (letters(w) && !/^\d/.test(w)) break;
      if (/[.!?]["”']?$/.test(w) && w.length > 3) break;
    }
    // "2099", "17", "?" logo depois ainda são do nome.
    while (last + 1 < words.length && words[last + 1]!.line === words[last]!.line && /^(?:\d+|[?!])$/.test(words[last + 1]!.w)) last++;
    const run = words.slice(i, last + 1);
    const lines = new Set(run.map((x) => x.line));
    const around = words.filter((x, k) => (k < i || k > last) && lines.has(x.line)).map((x) => x.w);
    const before = words.slice(0, i).map((x) => x.w).join(' ').slice(-LAST_WORDS);
    // Só conta como destaque se a frase em volta estiver em letras comuns.
    if (around.some((w) => /^\p{Ll}+[,:]?$/u.test(w)) || ((PRESENTS.test(before) || OF_KIND.test(before)) && around.length)) out.push({ text: run.map((x) => x.w).join(' '), before });
    i = last;
  }
  return out;
}

/** Linhas seguidas em maiúsculas formam um nome só: "CORRIDA" + "DOS BICHOS". */
function posters(frame: string[], skip: (line: string) => boolean, apart: (a: string, b: string) => boolean): { text: string; original?: string; platform: boolean; before: string }[] {
  const out: { text: string; original?: string; platform: boolean; before: string }[] = [];
  for (let i = 0; i < frame.length; i++) {
    if (skip(frame[i]!) || PLATFORM.test(frame[i]!)) continue;
    const pair = /^\((\p{L}[^)]{1,60})\)?\W*$/u.exec(frame[i + 1] ?? '');
    const line = mendLine(frame[i]!);
    if (!isShouted(line)) {
      // "O Amor de Sua Vida" + "(Love of Your Life)"
      if (pair && /^[^\p{L}\d]*[\p{Lu}\d]/u.test(line) && line.split(' ').length <= 8 && !PLATFORM_TAIL.test(` (${pair[1]}`)) out.push({ text: line, original: pair[1]!, platform: false, before: '' });
      continue;
    }
    const block = [line];
    // A fala escrita embaixo costuma repetir o nome: não é continuação dele.
    const repeats = (l: string) => similarity(block.at(-1)!, l) >= 0.6;
    while (!MARKER.test(line) && i + 1 < frame.length && block.length < 4 && !repeats(mendLine(frame[i + 1]!)) && !skip(frame[i + 1]!) && !PLATFORM.test(frame[i + 1]!) && isShouted(mendLine(frame[i + 1]!)) && !apart(frame[i]!, frame[i + 1]!)) block.push(mendLine(frame[++i]!));
    const next = frame[i + 1] ?? '';
    const other = /^\((\p{L}[^)]{1,60})\)?\W*$/u.exec(next);
    const start = i + 1 - block.length;
    out.push({
      text: block.join(' '),
      ...(other && !PLATFORM_TAIL.test(` (${other[1]}`) && { original: other[1]! }),
      platform: PLATFORM.test(next) || PLATFORM.test(frame[i + 2] ?? '') && !!other,
      before: start > 0 ? frame[start - 1]! : '',
    });
  }
  return out;
}

function isName(text: string, presented = false): boolean {
  const words = normalize(text).split(' ').filter(Boolean);
  if (!words.length || words.length > 10 || letters(text).length < 3) return false;
  // "O AMOR DE SUA VIDA (Love of Your Life)" só tem palavras comuns, mas foi apresentado como nome.
  if (presented) return words.some((w) => w.length >= 3 && !SHOUTED.has(w));
  return !words.every((w) => COMMON.has(w) || FILLER.has(w) || SHOUTED.has(w) || CONNECTOR.test(w));
}

const SHOUTED_CUE = /^.*\b(?:ASSIST(?:INDO|I|IR|A|AM)(?:\s+(?:A|O|AO|À)(?=\s+\p{Lu}))?|CHAMAD[OA]|SE CHAMA)\s+/u;
/** "A CAÇA A CAÇA": o mesmo nome no título e na fala, lidos em sequência. */
function once(s: string): string {
  const words = s.split(' ');
  const half = words.length / 2;
  const [a, b] = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
  return words.length >= 2 && Number.isInteger(half) && letters(a).length >= 4 && similarity(a, b) >= 0.8 ? a : s;
}

const tidy = (s: string) =>
  once(s)
    .replace(MARKER, (all, _n, rest: string) => (letters(rest).length > 2 ? rest : all))
    // "EU ASSISTINDO VINGADORES", "UM FILME CHAMADO O ANIVERSÁRIO": o nome começa depois do verbo.
    .replace(SHOUTED_CUE, '')
    .replace(PLATFORM_TAIL, '')
    .replace(PLATFORM_WORD, '')
    .replace(/^[^\p{L}\p{N}(]+|[\s"'“”‘’,;:([*•\-–—.]+$/gu, '')
    .trim();

type Line = { text: string; frame: number };
/** O que está ali desde o começo e continua: cenário, camiseta, marca d'água. */
const signsOf = (lines: Line[], total: number): string[] =>
  total >= 5 ? grouped(lines.filter((e) => letters(e.text).length >= 3 && !MARKER.test(e.text)), 0.62).filter((g) => g.frames.size >= Math.max(4, total * 0.3) && Math.min(...g.frames) < total * 0.1).map(agreed) : [];
/** O OCR lê a mesma placa de várias formas, às vezes só um pedaço dela. */
const matching = (signs: string[]) => (line: string) => signs.some((s) => similarity(s, line) >= 0.5 || (flat(line).length >= 3 && flat(s).includes(flat(line))));
const scenery = (lines: Line[], total: number) => matching(signsOf(lines, total));

/** "4% A Onda", "1% Bastardos Inglórios": o iPhone lê o ponto da lista como "%". Só vale ao lado de outros itens numerados. */
function percents(raw: string): string {
  const items = new Set([...raw.matchAll(/^\W{0,2}(\d{1,2})\s?[.)]\s*\p{Lu}/gmu)].map((m) => m[1]));
  return items.size >= 2 ? raw.replace(/^(\W{0,2}\d)\s?%(?=\s*\p{Lu}\p{L}*(?:\s|$))/gmu, '$1.') : raw;
}

/** Títulos das fileiras de um serviço de streaming: os cartazes ali são do catálogo, e não do assunto. */
const SHELF = /^(?:comece pelas novidades|continu(?:e|ar) assistindo|(?:.* )?para voce assistir|porque voce assistiu.*|adicionad[oa]s recentemente|mais assistid[oa]s|top 10 (?:hoje|no brasil|no pais|em \w+).*)$/;

/** Lê o texto de um vídeo quadro a quadro. null = texto sem separação de quadros (print, versão antiga). */
export function readScreen(raw: string): Screen | null {
  if (!raw.includes(FRAME)) return null;
  let frames = percents(raw).split(FRAME).map((f) => f.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => normalize(l).length >= 1 || /^\W{0,2}\d/.test(l)));
  // Se algum quadro mostra o perfil, um contador só já indica a entrada ou a saída dele.
  const isProfile = frames.some((f) => views(f) >= 2) ? (f: string[]) => views(f) >= 1 : () => false;
  const profile = frames.filter(isProfile);
  if (profile.length && profile.length < frames.length) {
    const covers = new Set(profile.flat().map(flat).filter((l) => l.length >= 3));
    const others = frames.filter((f) => !isProfile(f));
    // Na transição, uma capa pode aparecer sem o contador. O que também está fora do perfil continua valendo.
    const often = (line: string) => others.filter((f) => f.some((l) => flat(l) === flat(line))).length >= 2;
    frames = others.map((f) => f.filter((l) => !covers.has(flat(l)) || MARKER.test(l) || often(l)));
  }

  const browsing = (f: string[]) => f.some((l) => SHELF.test(normalize(l))) && f.length >= 6;
  if (!frames.every(browsing)) frames = frames.filter((f) => !browsing(f));

  // Placas do cenário, para não emendar um pedaço delas no nome de um item.
  const outside = frames.filter((f) => f.filter((l) => MARKER.test(l)).length < 2);
  const isScenery = scenery(outside.flatMap((f, frame) => f.map((text) => ({ text, frame }))), outside.length);
  const table = numberedList(frames, isScenery);
  const list = table.total ? table : (countdown(frames) ?? table);
  // O que está ali desde o começo e continua é cenário, camiseta ou marca d'água. O item de uma lista entra depois e fica.
  const plain = frames.flatMap((f, frame) => f.filter((l) => !list.used.has(`${frame}|${l}`)).map((text) => ({ text, frame })));
  const signs = signsOf(plain, frames.length);
  const isSign = matching(signs);
  const fixed = new Set(plain.filter((e) => isSign(e.text)).map((e) => e.text));

  // "GRAN TORINO", depois "RUSH" embaixo dele: linhas que aparecem uma sem a outra são nomes diferentes.
  const where = (line: string) => new Set(frames.flatMap((f, i) => (f.some((l) => similarity(l, line) >= 0.8) ? [i] : [])));
  const apart = (a: string, b: string) => {
    const [x, y] = [where(a), where(b)];
    const both = [...x].filter((i) => y.has(i)).length;
    return both >= 2 && Math.max(x.size, y.size) - both >= Math.max(3, both * 0.6);
  };

  interface Seen extends ScreenTitle {
    frame: number;
  }
  const seen: Seen[] = [];
  frames.forEach((frame, f) => {
    const skip = (line: string) => fixed.has(line) || list.used.has(`${f}|${line}`) || VIEWS.test(line);
    // O nome costuma ser revelado no fim; no começo, maiúsculas são a chamada do vídeo.
    const late = frames.length < 5 || f >= frames.length * 0.6;
    const opening = f < frames.length * 0.15;
    for (const { text, before } of highlighted(frame, skip)) {
      const name = tidy(text);
      const named = PRESENTS.test(before) || /\b(?:CHAMAD[OA]|SE CHAMA)\s/u.test(text);
      if (!isName(name, named && name.includes(' '))) continue;
      seen.push({ text: name, strength: named ? 0.94 : OF_KIND.test(before) ? 0.9 : late ? 0.84 : 0.78, named, frame: f });
    }
    // Assista "Stuart Não" + "Consegue Salvar o Universo": aspas depois do convite, em letras comuns.
    const sentence = frame.filter((l) => !skip(l)).join(' ');
    for (const m of sentence.matchAll(QUOTED)) {
      if (PRESENTS.test(sentence.slice(0, m.index).slice(-LAST_WORDS)) && isName(tidy(m[1]!), true)) seen.push({ text: tidy(m[1]!), strength: 0.94, named: true, frame: f });
    }
    for (const { text, original, platform, before } of posters(frame, skip, apart)) {
      const name = tidy(text);
      const named = !!original || platform || PRESENTS.test(before);
      if (!isName(name, named)) continue;
      // "…e aí que a série" + "SEUS AMIGOS E VIZINHOS": a frase escrita continua na linha de baixo.
      const flows = before.split(' ').filter((w) => /^\p{Ll}{2,}$/u.test(w)).length >= 2 && !/[.!?]$/.test(before);
      seen.push({ text: name, strength: original ? 0.97 : named ? 0.93 : opening ? 0.5 : flows ? 0.78 : 0.64, ...(original && { original: tidy(mendLine(original)) }), named, frame: f });
    }
  });

  // Legenda animada, uma palavra em maiúsculas por vez: "LAURA", "HOTEL", "FINALMENTE". Ali, maiúsculas não destacam nada.
  // Num cartaz, outras linhas em maiúsculas acompanham a palavra: "GEORGE" + "FOREMAN" + "SUA HISTÓRIA".
  const alone = (e: Line) => plain.filter((o) => o.frame === e.frame && !fixed.has(o.text) && isShouted(o.text) && letters(o.text).length >= 3).length <= 1;
  const flashing = new Set(plain.filter((e) => !fixed.has(e.text) && !e.text.includes(' ') && isShouted(e.text) && alone(e)).map((e) => normalize(e.text)));
  const karaoke = flashing.size >= Math.max(6, frames.length * 0.25);
  if (karaoke) seen.splice(0, seen.length, ...seen.filter((s) => s.named));

  const promise = frames.findIndex((f) => PROMISED.test(normalize(f.join(' '))));
  if (promise >= 0 && !list.total) {
    const after = grouped(seen.filter((s) => s.frame > promise && s.frame >= frames.length * 0.6), 0.75).sort((a, b) => b.frames.size - a.frames.size);
    const [answer, other] = after;
    if (answer && (!other || answer.frames.size > other.frames.size)) for (const s of seen) if (answer.forms.has(s.text)) Object.assign(s, { named: true, strength: Math.max(s.strength, 0.93) });
  }

  const titles = [...list.titles];
  for (const group of grouped(seen, 0.75)) {
    const same = seen.filter((s) => group.forms.has(s.text));
    const text = agreed(group);
    if (list.titles.some((t) => similarity(t.text, text) >= 0.7 || flat(text).includes(flat(t.text)) || flat(t.text).includes(flat(text)))) continue;
    const best = same.reduce((a, b) => (b.strength > a.strength ? b : a));
    const pair = same.find((s) => s.original);
    titles.push({
      text,
      strength: Math.min(0.97, best.strength + (group.frames.size >= 2 ? 0.04 : 0)),
      named: same.some((s) => s.named),
      ...(pair && { original: pair.original! }),
    });
  }

  // "TOE" é um pedaço de "TIP TOE".
  const whole = titles.filter((t) => {
    const longer = t.position ? undefined : titles.find((o) => o !== t && !o.position && ` ${normalize(o.text)} `.includes(` ${normalize(t.text)} `) && normalize(o.text).split(' ').length <= normalize(t.text).split(' ').length + 3 && o.strength >= 0.6);
    if (longer) {
      longer.strength = Math.max(longer.strength, t.strength);
      longer.named ||= t.named;
    }
    return !longer;
  });
  // Um nome parado na tela o vídeo todo pode ser o assunto; uma parede cheia de placas, não.
  if (signs.length === 1 && !whole.some((t) => t.strength >= 0.78)) for (const s of signs) if (isName(tidy(mendLine(s))) && s.split(' ').length <= 8) whole.push({ text: tidy(mendLine(s)), strength: 0.68 });
  // Um rótulo que entra no meio do vídeo e fica por vários quadros é um nome; a fala escrita troca a cada frase.
  if (!list.total && !karaoke) {
    const entries = plain.filter((e) => !fixed.has(e.text) && /^[^\p{L}\d]{0,2}[\p{Lu}\d]/u.test(e.text) && e.text.split(' ').length <= 7 && letters(e.text).length >= 4);
    for (const group of grouped(entries, 0.8).filter((g) => g.frames.size >= 3)) {
      const name = tidy(agreed(group));
      if (isName(name) && !whole.some((t) => similarity(t.text, name) >= 0.75 || flat(t.text).includes(flat(name)))) whole.push({ text: name, strength: 0.68 });
    }
  }

  const text = frames.map((f) => f.filter((l) => !fixed.has(l) && !VIEWS.test(l)).join('\n')).join('\n');
  return { text, titles: whole.sort((a, b) => b.strength - a.strength), total: list.total };
}
