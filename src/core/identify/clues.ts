import { extractTitles, type Candidate } from '../share/extract-titles';
import { normalize, similarity } from '../text';
import type { MediaType } from '../types';
import { COMMON, CONCEPTS, FILLER, KNOWN, type Concept } from './lexicon';
import { heardNames } from './phonetic';
import { readScreen } from './screen';

export type SourceKind = 'text' | 'ocr' | 'speech';
export interface Source {
  kind: SourceKind;
  text: string;
}

export interface TitleClue extends Candidate {
  sources: SourceKind[];
  /** Citado só como comparação ("lembra", "do mesmo diretor de"). */
  incidental: boolean;
  /** Posição em uma lista mostrada na tela ou falada. */
  position?: number;
  /** Personagem ou sigla que levou ao título. */
  via?: string;
  /** Nome original mostrado ao lado do título. */
  original?: string;
  /** O Reel apresenta esta obra pelo nome: "ele se chama…", "assista…". */
  named?: boolean;
  /** Só soa parecido com a fala: pode ser sugerido, nunca salvo sozinho. */
  sound?: boolean;
  /** O nome que só soa parecido tem uma palavra escrita na legenda ou na tela. */
  echoed?: boolean;
}

export interface Clues {
  titles: TitleClue[];
  /** Nomes próprios que podem ser de pessoas; `cued` = o texto diz que é ator ou direção. */
  people: { name: string; cued: boolean }[];
  /** Todos os nomes próprios, para comparar com personagens. */
  names: string[];
  concepts: Concept[];
  mediaType: MediaType | null;
  /** O Reel se apresenta como uma lista ("5 filmes…", "top 10"). O número é o total anunciado, se houver. */
  announced: { total: number | null } | null;
  /** "Esse filme", "essa série", várias vezes: o Reel fala de uma obra só. */
  single: boolean;
  /** Um vídeo falado que não menciona filme, série nem cinema. */
  offTopic: boolean;
  /** Ano do assunto: "melhores de 2026". */
  year: number | null;
  season: number | null;
  episode: number | null;
  /** Radicais das palavras de conteúdo, para comparar com sinopses. */
  stems: Set<string>;
}

const COMPARISON =
  /(?:lembra(?:ndo)?|parecid[oa]s?|estilo|pegada|vibe|mistura|quanto|(?:quem|se (?:voc[eê]s?|vc|tu))(?: j[aá]| tamb[eé]m)? (?:viu|assistiu|ador\w+|am(?:a|ou))|tipo|similar(?:es)?|semelhantes?|igual|inspirad[oa]|melhor(?: do)? que|pior(?: do)? que|n[ií]vel|gost(?:a|ou|am)|curt(?:e|iu|em)|continua[cç][aã]o|seq[uü][eê]ncia|antes|acontecimentos|f[ãa]s?|mesm[oa]s? (?:diretor(?:a|es)?|criador(?:a|es)?|autor(?:a|es)?|roteirista|produtor(?:a|es)?)|(?:d?[oa]s?|uma?) (?:diretor(?:a|es)?|criador(?:a|es)?|roteirista)|pr[eé]-?mi[eéè]\p{L}*|like|similar|better than|reminds|fans?|creators?|director)(?:\s+(?:me|muito|filmes?|s[eé]ries?|netflix|de|d[oa]s?|a|ao|à|com|n[oa]|em|que|o|os|as|to|of|the|than|if|you|liked?|loved?))*[\s\-–]*["“‘']?$/iu;

/** "Poucas produções foram tão certeiras quanto X": elogia X, não o usa de comparação. */
const PRAISE = /\b(?:pouc[oa]s?|nenhum\w*|nunca|nada|rar[oa]s?)\b.*\bquanto\s*["“‘']?$/iu;

const TITLE_CUE =
  /(?:filmes?|s[eé]ries?|movie|film|show|series|chama(?:d[oa]|-se)?|nome (?:é|dele é|dela é)|t[ií]tulo é|favorit[oa] é|assist\w*|ver|vejam?|viu|vi|recomendo|indico|watch(?:ed|ing)?|called|epis[oó]dio de|temporada de|(?:primeira|segunda|terceira|quarta|quinta|nova|[uú]ltima)\s+de|final de|cena de|trailer de|explica(?:ndo|do|ção de)|an[aá]lise de|resumo de|impress[oõ]es d[aeo])(?:\s+(?:o|a|os|as|é|ao|à|um|uma|the|filme|s[eé]rie|movie|chamad[oa]|se chama|hoje|já|também|agora|favorit[oa]))*\s*["“‘']?$/iu;
const AFTER_CUE = /^["”’']?\s*(?:(?:,\s*)?(?:é|foi|is|was)\s+|,\s*(?=(?:um|uma|an?)\s))(?:um|uma|o|a|simplesmente|the|an?)?\s*(?:[\p{L}]+\s+){0,2}(?:filme|s[eé]rie|obra|movie|show|film)/iu;
/** Verbos que também servem para gente e lugares: "vi a Maria", "recomendo Paraty". */
const WEAK_CUE = /(?:ver|vejam?|viu|vi|recomendo|indico|chama(?:d[oa]|-se)?|called|final de|nome (?:é|dele é|dela é))(?:\s+(?:o|a|os|as|é|ao|à|um|uma|the|hoje|já|também|agora))*\s*["“‘']?$/iu;
export const SCREEN_WORLD = /\b(?:filmes?|s[eé]ries?|cinemas?|temporadas?|epis[oó]dios?|netflix|hbo|prime video|disney\+?|movies?|films?|tv show|imax|streaming|oscar|document[aá]ri[oe]s?|documentar(?:y|ies))\b/iu;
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

const PLATFORM =
  /\s*[([]?\s*\b(?:netflix|net[ft]\w*|h[bp]o ?-?(?:max)?|max|prime ?(?:video)?|amazon(?: prime)?|disney ?\+?(?: ?plus)?|globoplay|apple ?tv ?\+?|paramount ?\+?|youtub\w*|mubi|telecine|star ?\+?|crunchyroll|looke|cinemas?)\b.*$/iu;
/** "5. Top Gun Maverick", "80) Título", "3º lugar: Título". Em telas, "º" costuma ser lido como 0. */
const SCREEN_ITEM = /^\W{0,2}(\d{1,2})\s*(?:[ºª°o]\s*)?(?:lugar\s*)?[).:\-–—,']{1,2}\s*(\p{L}.*|\d.*\p{L}.*)$/iu;

/** Itens numerados que o vídeo mantém na tela: o sinal mais claro de uma lista de títulos. */
function screenItems(text: string): { text: string; position: number }[] {
  const out: { text: string; position: number }[] = [];
  // Duas colunas lidas juntas: "10. Desaparecida 5. Noturno".
  const lines = text.split('\n').flatMap((l) => l.split(/(?<=\p{L}\S*)\s+(?=\d{1,2}[.)](?:\s|$))/u));
  for (const raw of lines) {
    // "SÉRIE HARRY POTTER"
    const kind = /^(?:filme|s[eé]rie)\s*:?\s+(\p{Lu}.+)$/iu.exec(raw.trim());
    if (kind && raw === raw.toUpperCase()) out.push({ text: kind[1]!, position: 0 });
    // "Identidade (HBO Max)": o número pode ter ficado em outra linha.
    const where = /^(\D{2,50}?)\s*\(\s*(?:net[ft]|hb|max|prim|amaz|disn|glob|app|para|yout|mubi|tele|star|crun|look|cine)[^)]*\)?$/iu.exec(raw.trim());
    const line = where ? `0. ${where[1]!.replace(/^\W+/u, '')}` : raw;
    const m = SCREEN_ITEM.exec(line.trim());
    if (!m) continue;
    const name = m[2]!.replace(PLATFORM, '').replace(/[\s"'“”,;:([\-–]+$/u, '').trim();
    let position = Number(m[1]);
    // "80)" no lugar de "8º)".
    if (position > 10 && position % 10 === 0 && /^\W{0,2}\d0/.test(line)) position = position === 10 ? 10 : position / 10;
    // "3. a revelação" + "do plano do vilão": em letras minúsculas é um tópico da conversa.
    if (/^\p{Ll}/u.test(name)) continue;
    if (normalize(name).length >= 2 && name.split(' ').length <= 9) out.push({ text: name, position });
  }
  return out;
}

const LOOSE = 'a ao aos as com da das de do dos e em eu ele ela eles elas esse essa este esta isso mas na nas no nos para por pra pro que se seu sua um uma vai voce'.split(' ');
/** "que brinca", "DE UM CRIME", "coisa": pedaço de legenda, e não um nome. */
function isFragment(line: string): boolean {
  const words = normalize(line).split(' ');
  return (
    /^[^\p{L}\d]*\p{Ll}/u.test(line) ||
    /[,;]$/.test(line) ||
    normalize(line).length < 5 ||
    (words.length > 1 && LOOSE.includes(words.at(-1)!)) ||
    (LOOSE.includes(words[0]!) && !['a', 'o', 'as', 'os', 'um', 'uma', 'no', 'na'].includes(words[0]!)) ||
    words.every((w) => COMMON.has(w) || FILLER.has(w))
  );
}

const COUNT: Record<string, number> = { dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 };
const ANNOUNCED = new RegExp(
  `\\b(?:top ?(\\d{1,2})(?! (?:atores|atrizes|lugares|cidades|restaurantes|receitas|looks))|(\\d{1,2}|${Object.keys(COUNT).join('|')}) (?:(?!primeir|ultim|proxim)\\w+ ){0,2}(?:filmes|filma\\w+|series|movies|shows|dicas|indicac\\w+|documentarios|doramas|animes|terrores|suspenses|desenhos|novelas|minisseries|cenas))\\b`,
  'g',
);
/** "Não está no meu top 10", "se quiserem ver esse top 10": fala de outra lista, não deste Reel. */
const OTHER_LIST = /\b(?:nao (?:\w+ ){0,3}n[oa]s?(?: meus?| minhas?)?|(?:esta|ta|entra|entrou|fica|ficou) n[oa]s? (?:meus?|minhas?)|(?:montando|fazendo|preparando|criando) (?:um|uma|o|a|meu|minha)|(?:ver|conferir|acompanhar|postar) (?:o |a )?(?:minha |meu )?(?:lista|ranking) (?:com|de|d)? ?(?:as|os)?|(?:quiser\w*|querem?) (?:ver|saber)(?: o| ess[ea]| meu)*) $/;

function announcedList(text: string): Clues['announced'] {
  const flat = normalize(text);
  for (const m of flat.matchAll(ANNOUNCED)) {
    if (OTHER_LIST.test(flat.slice(0, m.index))) continue;
    const n = Number(m[1] ?? m[2]) || COUNT[m[2] ?? ''] || 0;
    if (n >= 2 && n <= 30) return { total: n };
  }
  // "Melhores e piores de 2026": uma lista, mesmo sem dizer de quantos.
  return /\b(?:melhores e (?:os )?piores|(?:os |as )(?:melhores|piores) (?:filmes|series) d[eo] (?:ano|20\d\d))\b/.test(flat) ? { total: null } : null;
}

/** O nome vem logo depois, seja qual for: "ele se chama em nome do outro". */
const NAMED_CUE = String.raw`(?:filme|s[eé]rie|document[aá]rio|anime|dorama|eles?|elas?|que) (?:que )?se chama(?: e)?|(?:^|[\s,.])(?:fil)?\p{L}* ?esse chama(?: e)?|(?:filme|s[eé]rie) chamad[oa]|nome d(?:o filme|a s[eé]rie|ele|ela) [eé]`;
const ENDS_NAMED = new RegExp(`(?:^|\\s)(?:${NAMED_CUE})[\\s:,"“]*$`, 'iu');
const ABOUT_CUE = String.raw`(?:i['’]m|we['’]re) talking about|(?:t[oôó]|estou|tava) falando (?:aqui )?d[eoa]s?(?: (?:filme|s[eé]rie)(?: que se chama)?)?`;
const LIST_CUE = String.raw`(?:lugar|posi[cç][aã]o|indica[cç][aã]o|edica[cç][aã]o|dica|op[cç][aã]o)?\s*(?:(?:eu )?(?:vou|vai|vamos)(?: ter)?(?: que)? (?:colocar|entrar|ficar|para|pra)|(?:lugar|posi[cç][aã]o|indica[cç][aã]o|edica[cç][aã]o|dica)(?: vai)?(?: para| pra| [eé]| entra)?|(?:primeir|segund|terceir|quart|quint|sext|s[eé]tim|oitav|non|d[eé]cim|[uú]ltim|pr[oó]xim)[oa] (?:filme|s[eé]rie|filma[cç]o|filmasso|cena do filme|cena da s[eé]rie)(?: ["“]?ma[cs]so["”]?)?(?: [eé])?)(?: (?:com|o|a) filme)?`;
/** "e assista a leste do éden, disponível na…": a recomendação que fecha o vídeo. */
const RECOMMENDS = String.raw`(?:^|[\s,.])assist(?:a|am|i|e),? (?:(?:agora|logo|ent[aã]o) )?(?:(?:ao|[aoà]|ou|um|em) )?(?:(?:filme|s[eé]rie) )?(?:chamad[oa] )?`;
/** "a experiência que é assistir a apocalypto disponível no…", "depois de assistir a tudo pode ser visto, um dos melhores…" */
const WATCHED = /(?:^|\s)assist(?:ir|iu)(?: (?:ao|[aà]))?\s+([^.,;!?\n]{3,80}?),?\s+(?:j[aá] )?(?:dispon[ií]vel|um dos (?:grandes|melhores)|uma das (?:grandes|melhores)|(?:l[aá] )?n[oa] (?:netflix|hbo|prime|disney|globoplay|apple|max|cinema))/giu;
/** "O filme invasores, nenhum sistema está a salvo está disponível no catálogo": o nome pode ter vírgula. */
const THE_WORK = /(?:^|[\s,.])[oa] (?:filme|s[eé]rie),?\s+([^.;!?\n]{3,70}?),?\s+(?:que )?(?:j[aá] )?(?:est[aá]|t[aá]) (?:j[aá] )?dispon[ií]vel(?=\s|[.,;!?]|$)/giu;
const NO_END = /(?!)/;
const AVAILABLE = /^(.{2,50}?)\s+(?:dispon[ií]vel\s+)?n[ao]\s+(?:netflix|hbo(?: max)?|max|prime(?: ?v[ií]deo)?|primeiro|amazon|disney\S*|globoplay|apple(?: tv)?\S*|paramount\S*|mubi|telecine)$/iu;
/** Onde o nome falado termina: plataforma, explicação ou próximo verbo. */
const SPOKEN_END =
  /\s+(?:que|em que|com (?:novo|nova)|dispon[ií]vel|j[aá] dispon[ií]vel|sem (?:saber|medo|pesquisar)|antes|quando|onde|porque|e (?:é|t[aá]|est[aá]|tem|conta|me)|com o qual|(?:d|n)?[oa]s? (?:apple|hbo|netflix|prime|amazon|disney|paramount|universal|globoplay|max|youtube|luke|look|cat[aá]logo|streaming)|lad[oa]? d[oa]|est[aá]|t[aá]|acab\w+|[eé] (?:um|uma|o|a|como)|um (?:filme|terror|suspense)|uma (?:s[eé]rie|com[eé]dia)|s[eé]rie (?:de|da|do|que)|filme (?:de|da|do|que)|represent\w+|tamb[eé]m|como (?:todos|voc[eê]s|eu|se)|n[aã]o [eé])(?=\s|$).*$/iu;
/** "eu infelizmente vou ter que colocar…", "eu adorei a segunda temporada de…" */
const SPOKEN_LEAD =
  /^(?:.*\b(?:colocar|entrar|chamad[oa]|se chama)\s+(?:(?:a|o)\s+(?=\p{Lu}))?|(?:eu )?(?:vou|vai)\s+(?:para|pra)\s+|.*\b(?:primeira|segunda|terceira|quarta|quinta|nova|[uú]ltima)\s+(?:temporada\s+)?de\s+)/iu;
const NEVER_A_NAME = /^(?:assim|(?:um|uma|outr[oa]|o|a) (?:\p{L}+ )?(?:filme|filma[cç]o|s[eé]rie|surpresa|dica|indica[cç][aã]o|v[ií]deo|lista|coisa))\b/iu;
const NOT_A_NAME =
  /^(?:n[oa]s?|em|ao|assim|l[aá]|ficar|que|quem|eu|ele|ela|eles|gente|j[aá]|esse|essa|este|esta|isso|voc[eê]|quando|se|mas|e|dispensa|em rela[cç][aã]o|(?:um|uma|outr[oa]|o|a) (?:\p{L}+ )?(?:filme|filma[cç]o|s[eé]rie|surpresa|cara|mulher|homem|suspense|terror|com[eé]dia|dica|indica[cç][aã]o|edica[cç][aã]o|v[ií]deo|lista|pessoa|coisa))\b/iu;
const SPOKEN_ARRIVED = /^(.{2,60}?)\s+(?:(?:[eé] (?:um|uma) (?:filme|s[eé]rie|anima[cç][aã]o|document[aá]rio|dorama|anime))|acab(?:ou|aram) de (?:chegar|entrar|retornar|voltar|ficar|estrear|sair))\b/iu;

/** "X na Netflix. Y na Apple TV": o que vem antes de cada plataforma. */
const byPlatform = (text: string) => text.split(/[.;,!?\n]+\s*|\s+e\s+(?=[^.;,!?\n]{2,50}\sn[ao]\s)/u).flatMap((part) => AVAILABLE.exec(part.trim())?.[1] ?? []);

/** Nomes ditos depois de "o filme que se chama…", "em sétimo lugar vou colocar…", ou antes de "é um filme…". */
function spokenTitles(text: string): { text: string; strength: number }[] {
  const out: { text: string; strength: number }[] = [];
  const put = (raw: string, strength: number, reject = NOT_A_NAME, end = SPOKEN_END) => {
    const name = raw
      .replace(SPOKEN_LEAD, '')
      .replace(end, '').replace(/^ou (?=[oa]s? )/iu, '').replace(/^[\s"“”']*(?:(?:para|pra|de|do|da)\s+)?["“”']*|["“”'\s]+$/gu, '');
    const words = name.split(/\s+/).length;
    if (normalize(name).length >= 3 && words <= 8 && !reject.test(name) && !normalize(name).split(' ').every((w) => COMMON.has(w) || FILLER.has(w))) out.push({ text: name, strength });
  };
  // "se chama, em nome do outro": a vírgula é só uma pausa.
  for (const m of text.matchAll(new RegExp(`(?:${NAMED_CUE}),?\\s+([^.,;!?\\n]{2,90})`, 'giu'))) put(m[1]!, 0.9, NEVER_A_NAME);
  for (const m of text.matchAll(new RegExp(`(?:${ABOUT_CUE}),?\\s+([^.,;!?\\n]{2,90})`, 'giu'))) put(m[1]!, 0.82);
  for (const m of text.matchAll(new RegExp(`(?:${RECOMMENDS})([^.,;!?\\n]{2,90})`, 'giu'))) put(m[1]!, 0.86);
  for (const m of text.matchAll(WATCHED)) put(m[1]!, 0.86);
  for (const m of text.matchAll(THE_WORK)) put(m[1]!, 0.88, NOT_A_NAME, NO_END);
  for (const m of text.matchAll(new RegExp(`(?:${LIST_CUE}),?\\s+([^.,;!?\\n]{2,90})`, 'giu'))) put(m[1]!, 0.72);
  // "Marcas da Vida na Netflix. Eternidade na Apple TV e 18 Presentes na Netflix": uma lista sem número.
  const where = byPlatform(text);
  if (where.length >= 3) for (const name of where) put(name.replace(/^(?:e|veja|vejam|assista|tamb[eé]m|tem)\s+(?:tamb[eé]m\s+)?/iu, ''), 0.86);
  for (const part of text.split(/[.,;!?\n]+\s*/u)) {
    const m = SPOKEN_ARRIVED.exec(part.trim());
    if (m) put(m[1]!.replace(/^(?:cara|e|mas|ent[aã]o|esse|este|o filme|a s[eé]rie)\s+/iu, ''), 0.7);
  }
  return out;
}

const ON_PLATFORM = /(?<=\S)\s+(?:d|n)[oa]\s+(?:netflix|hbo|prime video|amazon|disney|apple tv|paramount|globoplay|max|youtube|universal)\b.*$/iu;

interface Mention {
  text: string;
  strength: number;
  person: boolean;
  before: string;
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
      const run = sentence.slice(words[first]!.at, words[last]!.end).replace(ON_PLATFORM, '');
      const before = sentence.slice(0, words[first]!.at);
      const after = sentence.slice(words[last]!.end);
      i = last;
      if (/^[\d\s]+$/.test(run) && !TITLE_CUE.test(before)) continue;
      if (COMMON.has(normalize(run)) || normalize(run).length < 2) continue;
      const cued = TITLE_CUE.test(before) && (SCREEN_WORLD.test(text) || !WEAK_CUE.test(before));
      out.push({
        text: run,
        strength: cued ? 0.8 : AFTER_CUE.test(after) ? 0.75 : 0.4,
        person: PERSON_CUE.test(before) || PERSON_AFTER.test(after),
        before,
      });
    }
  }
  return out;
}

/** Verdadeiro se todas as vezes em que o título aparece são comparações. */
export function isIncidental(source: string, title: string, kind: SourceKind): boolean {
  // Na tela a frase continua na linha de baixo: "bem parecido com" + "Um Contratempo".
  // A hashtag no rodapé repete os nomes citados sem dizer de qual deles o Reel fala.
  const text = (kind === 'ocr' ? source.replace(/\n/g, ' ') : source).replace(/#\S+/g, ' ');
  const haystack = text.toLowerCase();
  const needle = title.toLowerCase();
  let at = haystack.indexOf(needle);
  if (at < 0) return false;
  for (; at >= 0; at = haystack.indexOf(needle, at + needle.length)) {
    const before = text.slice(Math.max(0, at - 70), at).split(/[.!?\n]/).pop()!;
    if (!COMPARISON.test(before) || PRAISE.test(before)) return false;
  }
  return true;
}

/** "#tudopodeservisto": as palavras coladas de uma hashtag, quando a mesma sequência aparece na fala ou na tela. */
function gluedTags(text: string): string[] {
  const words = text.replace(/#\S+/g, ' ').match(WORD) ?? [];
  const flat = words.map((w) => normalize(w).replace(/ /g, ''));
  const out: string[] = [];
  for (const [, tag] of text.matchAll(/#([\p{L}\p{N}]{8,})/gu)) {
    const goal = normalize(tag!).replace(/ /g, '');
    for (let i = 0; i < flat.length; i++) {
      let glued = flat[i]!;
      let last = i;
      while (glued.length < goal.length && goal.startsWith(glued) && last + 1 < flat.length) glued += flat[++last]!;
      if (glued !== goal || last === i) continue;
      out.push(words.slice(i, last + 1).join(' '));
      break;
    }
  }
  return out;
}

/** Marca que patrocina o vídeo: "#Insider" + "@insiderstore" + "cupom". */
function sponsors(text: string): (name: string) => boolean {
  if (!/\bcupo(?:m|ns)\b|\bdescontos?\b/iu.test(text)) return () => false;
  const handles = [...text.matchAll(/@([\p{L}\p{N}._]{4,})/gu)].map((m) => normalize(m[1]!).replace(/ /g, ''));
  return (name) => {
    const key = normalize(name).replace(/ /g, '');
    return key.length >= 4 && handles.some((h) => h.startsWith(key));
  };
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

/** Vídeo com a fala escrita na tela: coincidir com o áudio não prova nada, porque tudo coincide. */
function isSubtitled(lines: string[], speech: string): boolean {
  const flat = ` ${normalize(speech)} `;
  const long = lines.filter((l) => normalize(l).split(' ').length >= 3);
  return long.filter((l) => flat.includes(` ${normalize(l)} `)).length > 0.35 * long.length;
}

/** O mesmo nome na tela e na fala, ainda que um dos dois tenha saído errado: "A ARTEIDA AUTODEFESA" e "a arte da auto defesa". */
function agreeWithSpeech(titles: Map<string, TitleClue>, all: Source[]): void {
  const speech = all.filter((s) => s.kind === 'speech').map((s) => s.text).join('\n');
  const lines = all.filter((s) => s.kind === 'ocr').flatMap((s) => s.text.split('\n'));
  if (!speech || !lines.length || isSubtitled(lines, speech)) return;
  for (const t of titles.values()) {
    if (!t.sources.includes('ocr') || t.sources.includes('speech') || t.incidental || t.position !== undefined) continue;
    if (!heardNames(speech, [t.text], 0.84).length) continue;
    t.sources = [...t.sources, 'speech'];
    t.strength = Math.max(t.strength, 0.8);
  }
  for (const line of lines) {
    const words = normalize(line).split(' ');
    if (words.length < 2 || words.length > 6 || titles.has(words.join(' ')) || /[#@]/.test(line) || isFragment(line) || words.every((w) => COMMON.has(w) || FILLER.has(w))) continue;
    if (normalize(line).length < 12 || !heardNames(speech, [line], 0.9).length) continue;
    titles.set(words.join(' '), { text: line.replace(/^[\s"“”']+|[\s"“”',.;:]+$/gu, ''), year: null, mediaType: null, strength: 0.72, sources: ['ocr', 'speech'], incidental: isIncidental(speech, line, 'speech') });
  }
}

const SEQUEL = /^\s*[:\-–]?\s*(?:parte|part|vol(?:ume)?\.?|cap[ií]tulo)\s*(?:\d{1,2}|[ivx]{1,4}|um|dois|duas|tr[eê]s|quatro|cinco)\b/iu;
/** "Duna" na hashtag e "Duna: Parte 3" na tela: o Reel fala da continuação. "Doomsday" e "Vingadores: Doomsday" são a mesma menção. */
function preferLonger(titles: Map<string, TitleClue>, all: Source[]): void {
  for (const [key, t] of [...titles]) {
    for (const { kind, text } of all) {
      for (const line of text.split('\n')) {
        if (key.length < 3 || !line.toLowerCase().startsWith(t.text.toLowerCase())) continue;
        const part = SEQUEL.exec(line.slice(t.text.length))?.[0];
        const longer = part && t.text + part;
        if (!longer || titles.has(normalize(longer))) continue;
        titles.set(normalize(longer), { ...t, text: longer, strength: Math.max(0.8, t.strength), sources: [...new Set([...t.sources, kind])] });
      }
    }
  }
  for (const [key, short] of [...titles]) {
    if (key.length < 4) continue;
    for (const [other, long] of titles) {
      if (long === short || long.incidental !== short.incidental || !` ${other} `.includes(` ${key} `) || other.split(' ').length > key.split(' ').length + 5) continue;
      const sequel = long.text.toLowerCase().startsWith(short.text.toLowerCase()) && SEQUEL.test(long.text.slice(short.text.length));
      const parts = long.text.split(/\s*[:–]\s*|\s+-\s+/).map(normalize);
      // "Filme: A Origem" é rótulo, não nome mais longo.
      const label = /\b(?:nome|titulo|filme|serie|temporada|episodio|plataforma|genero|ano|onde)\b/;
      const named = parts.length === 2 && !parts.some((p) => label.test(p)) && parts.includes(key) && parts.every((p) => p.split(' ').some((w) => w.length > 2 && !COMMON.has(w) && !FILLER.has(w)));
      if (!sequel && !named) continue;
      long.sources = [...new Set([...long.sources, ...short.sources])];
      long.strength = Math.max(long.strength, Math.min(0.8, short.strength + 0.2));
      short.strength = Math.min(short.strength, 0.4);
    }
  }
}

/** O nome vem logo depois de outro que é só comparação. */
function afterCompared(titles: Map<string, TitleClue>, key: string, all: Source[]): boolean {
  const compared = [...titles].filter(([k, t]) => t.incidental && k !== key).map(([k]) => k);
  const texts = all.filter((s) => s.kind !== 'ocr').map((s) => ` ${normalize(s.text)} `).filter((t) => t.includes(` ${key} `));
  return texts.length > 0 && compared.length > 0 && texts.every((t) => t.split(` ${key} `).length === 2 && compared.some((c) => t.includes(` ${c} ${key} `)));
}

export function readClues(sources: Source[]): Clues {
  const titles = new Map<string, TitleClue>();
  const people = new Map<string, { name: string; cued: boolean }>();
  const names = new Set<string>();

  const add = (c: Candidate & Pick<TitleClue, 'original' | 'named'>, kind: SourceKind, text: string, via?: string) => {
    const key = normalize(c.text);
    if (!key) return;
    const old = titles.get(key);
    const incidental = isIncidental(text, via ?? c.text, kind);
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
      original: old.original ?? c.original,
      named: old.named || c.named,
    });
  };

  const all = sources
    .map((s) => {
      const screen = s.kind === 'ocr' ? readScreen(s.text) : null;
      return { ...s, screen, text: s.kind === 'ocr' ? cleanScreenText(screen?.text ?? s.text) : s.text };
    })
    .filter((s) => s.text.trim());

  for (const { kind, text, screen } of all) {
    // "T3 E5", "temporada 2" e afins atrapalham a busca pelo nome.
    const plain = text.replace(/\b(?:[st]\d{1,2}\s*[:.]?\s*ep?\d{1,3}|(?:\d{1,2}[ªa]\s+)?temporada(?:\s+\d{1,2})?|epis[oó]dio\s+\d{1,3})\b/giu, ' ')
      // "filmaço", como o Whisper costuma escrever.
      .replace(/(filmes?)\s+["“]?ma[cs]so["”]?/giu, '$1');
    for (const c of extractTitles(plain, 14)) {
      // Fora de legendas, a "primeira linha" não tem significado especial.
      if (kind === 'speech' && c.strength <= 0.6) continue;
      // No vídeo, linhas numeradas e a primeira linha já foram lidas quadro a quadro.
      if (screen && c.strength <= 0.7) continue;
      add(c, kind, text);
    }
    if (screen) {
      for (const t of screen.titles) {
        add({ text: t.text, year: null, mediaType: null, strength: t.strength, original: t.original, named: t.named }, kind, text);
        const clue = titles.get(normalize(t.text));
        if (clue && t.position) clue.position ??= t.position;
      }
    }
    if (kind === 'ocr') {
      for (const item of screenItems(text)) {
        if (screen?.total) break;
        add({ text: item.text, year: null, mediaType: null, strength: 0.9 }, kind, text);
        const clue = titles.get(normalize(item.text));
        if (clue && item.position) clue.position ??= item.position;
      }
      const lines = text.split('\n');
      // Vídeo com a fala escrita na tela: quase tudo é pedaço de frase, não nome.
      const subtitled = lines.length >= 14;
      // Título quebrado em duas linhas: "O Exorcismo de" + "Emily Rose".
      for (const [i, line] of lines.entries()) {
        const next = lines[i + 1];
        if (next && ENDS_NAMED.test(line) && next.split(' ').length <= 8) add({ text: next, year: null, mediaType: null, strength: 0.9 }, kind, text);
        if (!next || line.length + next.length > 60 || !/^[^\p{L}\d]*[\p{Lu}\d]/u.test(line) || /[.!?,;]$/.test(line)) continue;
        const open = /:$/.test(line) || /\s(?:de|da|do|dos|das|e|of|the|and)$/iu.test(line);
        const goesOn = /^(?:de|da|do|dos|das|of) \p{Lu}/u.test(next);
        if ((open && /^\p{Lu}/u.test(next)) || goesOn) add({ text: `${line} ${next}`, year: null, mediaType: null, strength: 0.7 }, kind, text);
      }
      for (const line of lines) {
        const words = line.split(' ').length;
        if (subtitled && isFragment(line)) continue;
        // Num vídeo, só nomes com algum destaque contam; o resto é fala e cenário.
        if (screen) break;
        // Já lida como item numerado ou com a plataforma ao lado.
        if (screenItems(line).length) continue;
        if (words <= 7 && !COMMON.has(normalize(line)) && !/[#@]/.test(line)) add({ text: line, year: null, mediaType: null, strength: 0.6 }, kind, text);
      }
    }
    if (kind === 'speech') {
      for (const s of spokenTitles(plain)) add({ text: s.text, year: null, mediaType: null, strength: s.strength, named: s.strength >= 0.86 }, kind, text);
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
      // "a série do Harry Potter": pode ser gente ou a própria obra.
      if (screen && m.strength < 0.7) continue;
      if (!m.person || /(?:filme|s[eé]rie) d[oa]\s*$/iu.test(m.before)) add({ text: m.text, year: null, mediaType: null, strength: m.strength }, kind, text);
    }
    const padded = pad(text);
    for (const known of KNOWN) {
      if (!padded.includes(` ${known.alias} `)) continue;
      // Siglas curtas só valem com um sinal de que o assunto é série.
      if (known.kind === 'sigla' && !/s[eé]rie|temporada|epis[oó]dio|season|#/iu.test(text)) continue;
      add({ text: known.title, year: null, mediaType: known.mediaType, strength: 0.75 }, kind, text, known.alias);
    }
  }

  const spoken = all.map((s) => s.text).join('\n');
  for (const name of gluedTags(spoken)) add({ text: name, year: null, mediaType: null, strength: 0.6 }, 'text', spoken);
  const sponsor = sponsors(spoken);
  for (const [key, t] of titles) if (sponsor(t.text)) titles.delete(key);

  // O áudio repete o que a tela mostra, com a grafia da transcrição: é a mesma pista, agora confirmada.
  for (const [key, heard] of titles) {
    if (heard.sources.includes('ocr') || !heard.sources.includes('speech') || key.length < 5) continue;
    const written = [...titles.values()].find((t) => t !== heard && t.sources.includes('ocr') && !t.sources.includes('speech') && similarity(t.text, heard.text) >= 0.72);
    if (!written) continue;
    written.sources = [...written.sources, 'speech'];
    written.strength = Math.max(written.strength, heard.strength);
    written.named ||= heard.named;
    // "RCAS DA VIDA" é "Marcas da Vida" cortado na tela.
    const [a, b] = [normalize(written.text).replace(/ /g, ''), key.replace(/ /g, '')];
    // "OÚLTIMO PACIENTE": o artigo colado esconde o nome da busca.
    if (b.endsWith(a) && (b.length > a.length || key.split(' ').length > normalize(written.text).split(' ').length) && written.position === undefined) written.text = heard.text;
    titles.delete(key);
  }

  agreeWithSpeech(titles, all);
  preferLonger(titles, all);
  // "Do mesmo diretor de Seven, os sete crimes capitais": o subtítulo também é só comparação.
  for (const [key, t] of titles) if (!t.incidental && !t.named && t.position === undefined && key.includes(' ')) t.incidental = afterCompared(titles, key, all);

  const joined = all.map((s) => s.text).join('\n');
  // Transcrições partem palavras raras: "Metan-Fetamina".
  const padded = `${pad(joined)}${pad(joined.replace(/(\p{L})-(\p{L})/gu, '$1$2'))}`;
  const season = /(?:\bT|\bS|temporada\s+)(\d{1,2})\b|\b(\d{1,2})[ªa]\s+temporada/iu.exec(joined);
  const episode = /(?:\bEP?\.?\s?|epis[oó]dio\s+)(\d{1,3})\b/iu.exec(joined);
  const seasonNumber = season ? Number(season[1] ?? season[2]) : null;
  // "Dicas de filmes e séries no meu perfil" não diz de que tipo é a obra.
  const about = joined.replace(/(?:dicas?|indica[cç](?:[aã]o|[oõ]es)|recomenda[cç](?:[aã]o|[oõ]es)|v[aá]rios|muitos)?\s*(?:de\s+)?\b(?:filmes?\s*(?:,|e|ou|&)\s*(?:de\s+)?s[eé]ries?|s[eé]ries?\s*(?:,|e|ou|&)\s*(?:de\s+)?filmes?)\b/giu, ' ');
  const saysTv = /\bs[eé]ries?\b|temporada|epis[oó]dio|tv show|\bseason\b/iu.test(about);
  const saysMovie = /\bfilmes?\b|\bmovies?\b|longa-metragem/iu.test(about);

  const listed = all.map((s) => s.screen?.total).find(Boolean);
  return {
    titles: [...titles.values()].sort((a, b) => b.strength - a.strength || b.sources.length - a.sources.length),
    people: [...people.values()].sort((a, b) => Number(b.cued) - Number(a.cued)).slice(0, 6),
    names: [...names],
    concepts: CONCEPTS.filter((x) => x.words.some((w) => hasWord(padded, w))),
    mediaType: saysTv === saysMovie ? null : saysTv ? 'tv' : 'movie',
    // "Estou montando um top 10, e esse filme…" é conversa; se a legenda anuncia a lista, é lista.
    single: !listed && !announcedList(all.filter((s) => s.kind === 'text').map((s) => s.text).join('\n')) && (joined.match(/\b(?:n|d)?(?:ess[ea]|est[ea]) (?:filme|s[eé]rie|miniss[eé]rie|document[aá]rio)\b/giu)?.length ?? 0) >= 2,
    offTopic: about.split(/\s+/).length >= 60 && !SCREEN_WORLD.test(about),
    announced: listed ? { total: listed } : (announcedList(joined) ?? (all.some((s) => s.kind === 'speech' && byPlatform(s.text).length >= 3) ? { total: null } : null)),
    year: Number(/\b(?:de|do ano(?: de)?|em) (20\d{2})\b/iu.exec(all.filter((s) => s.kind !== 'speech').map((s) => s.text).join('\n'))?.[1]) || null,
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
export function matchPopular(clues: Clues, sources: Source[], popular: PopularTitle[], bySound = false): Clues {
  const titles = clues.titles.map((t) => ({ ...t }));
  const has = (name: string) => titles.some((t) => normalize(t.text) === normalize(name));

  for (const t of [...titles]) {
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
      // A grafia corrigida vale um pouco menos, e a original continua: "Zona de Interesse" não é "Pessoa de Interesse".
      titles.push({ ...t, text: best.name, strength: Math.max(0.5, t.strength - 0.08), named: false });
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
  // "no esferato": a transcrição partiu o nome, e a busca do TMDB não o encontraria.
  const speech = bySound && !clues.offTopic ? sources.filter((s) => s.kind === 'speech').map((s) => s.text).join('\n') : '';
  if (speech) {
    const known = [...new Set(popular.flatMap((p) => [p.title, p.original]))].filter((n) => !has(n));
    const written = ` ${normalize(sources.filter((s) => s.kind !== 'speech').map((s) => s.text).join(' '))} `;
    const echoed = (name: string) => normalize(name).split(' ').some((w) => w.length >= 7 && !COMMON.has(w) && !FILLER.has(w) && written.includes(` ${w} `));
    for (const h of heardNames(speech, known, 0.84).slice(0, 3)) {
      if (similarity(h.heard, h.name) === 1) continue;
      const flat = normalize(speech);
      const before = flat.slice(0, flat.indexOf(h.heard));
      titles.push({ text: h.name, year: null, mediaType: null, strength: 0.6, sources: ['speech'], incidental: COMPARISON.test(before.slice(-70)), sound: true, echoed: echoed(h.name) });
    }
  }
  return { ...clues, titles: titles.sort((a, b) => b.strength - a.strength) };
}
