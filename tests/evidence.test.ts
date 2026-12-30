import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchPopular, readClues, type Source } from '../src/core/identify/clues';
import { identify, type Catalog } from '../src/core/identify/identify';
import { AUTO } from '../src/core/identify/score';
import { FRAME } from '../src/core/identify/screen';
import { normalize } from '../src/core/text';
import type { MediaType, TitleSummary } from '../src/core/types';

/** Erros E36 em diante (docs/qa/QA_ERRORS.md): o que confirma um título, e o que não basta para salvar sozinho. */
let id = 0;
const title = (name: string, original = name, year = 2020, mediaType: MediaType = 'movie', popularity = 20): TitleSummary => ({
  key: `${mediaType}:${++id}`, tmdbId: id, mediaType, title: name, originalTitle: original, year, overview: '', poster: null, backdrop: null, voteAverage: 7, voteCount: 900, popularity, genreIds: [],
});
const catalog = (titles: TitleSummary[], person?: { name: string; titles: TitleSummary[] }): Catalog => ({
  search: async (q) => titles.filter((t) => [t.title, t.originalTitle].some((n) => normalize(q).split(' ').every((w) => ` ${normalize(n)}`.includes(` ${w}`)))),
  searchPeople: async (q) => (person && normalize(q) === normalize(person.name) ? [{ id: 1, name: person.name, popularity: 9 }] : []),
  personTitles: async () => person?.titles ?? [],
  searchKeywords: async () => [], discover: async () => [],
  evidence: async () => ({ overview: '', keywords: [], cast: [], crew: [], otherTitles: [] }),
});
const text = (t: string): Source => ({ kind: 'text', text: t });
const speech = (t: string): Source => ({ kind: 'speech', text: t });
const ocr = (...frames: string[]): Source => ({ kind: 'ocr', text: frames.join(`\n${FRAME}\n`) });
const popular = (...titles: TitleSummary[]) => titles.map((t) => ({ title: t.title, original: t.originalTitle, mediaType: t.mediaType, year: t.year }));
const talk = ['Esse filme conta a história', 'de uma família que chega', 'numa casa isolada', 'e tudo começa a mudar'];

test('E36 nome certo não é trocado por outro parecido e mais conhecido', async () => {
  const right = title('Zona de Interesse', 'The Zone of Interest', 2023);
  const known = title('Pessoa de Interesse', 'Person of Interest', 2011, 'tv');
  const r = await identify([text('O filme se chama “Zona de Interesse”')], catalog([right, known]), { popular: popular(known) });
  assert.deepEqual([r.kind, r.matches[0]?.title.key], ['auto', right.key]);
});

test('E37 "Duna" na legenda e "Duna: Parte 3" na tela: não salva o primeiro filme', async () => {
  const first = title('Duna', 'Dune', 2021, 'movie', 80);
  const third = title('Duna: Parte Três', 'Dune: Part Three', 2026);
  const r = await identify([text('DUNA SUPREMACY!!!\n#duna #filmes'), ocr(...talk, 'Duna: Parte 3...?', 'Duna: Parte 3...?')], catalog([first, third]));
  assert.equal(r.matches[0]?.title.key, third.key);
});

test('E37 o rótulo "Filme:" não conta como nome mais longo', () => {
  const clue = readClues([text('Filme: A Origem')]).titles.find((t) => t.text === 'A Origem');
  assert.ok(clue && clue.strength >= 0.8);
});

test('E38 nome lido uma vez na tela, sem mais nada a favor, pede confirmação', async () => {
  const wrong = title('Sede de Vingança', 'Return to Sender', 2015);
  const r = await identify([text('De volta à programação normal'), ocr(...talk, 'Séries Filmes Jogos Minha Netflix\nSede de\nVingança\nPOLICIAL\nDRAMA SUSPENSE')], catalog([wrong]));
  assert.notEqual(r.kind, 'auto');
  assert.ok(r.matches.length && r.matches.every((m) => m.confidence < AUTO));
});

test('E39 palavra do dia a dia que também é filme não é salva fora do assunto', async () => {
  const sources = [text('Ele só queria comprar um sanduíche, mas o Pix virou uma confusão! #Pix'), speech('Seu Nestor fez um "Pix" para a pessoa errada. Recebi um "Pix" e o dinheiro não chegou. ' + 'Devolve o dinheiro, por favor, que eu estou com fome e quero almoçar hoje. '.repeat(4))];
  assert.notEqual((await identify(sources, catalog([title('Pix')]))).kind, 'auto');
});

test('E40 publicidade: a obra que só aparece no vídeo não é salva sozinha', async () => {
  const film = title('A Leste do Éden', 'East of Eden', 2026, 'tv');
  const video = [ocr(...talk, '"A Leste do Éden"'), speech('Hoje vou ver "A Leste do Éden" com essa roupa.')];
  assert.notEqual((await identify([text('Uma TV gigante e uma roupa confortável. Use o cupom AMIGO'), ...video], catalog([film]))).kind, 'auto');
  // Se a legenda também cita a obra, o anúncio não atrapalha.
  assert.equal((await identify([text('Hoje é dia de "A Leste do Éden"! Use o cupom AMIGO'), ...video], catalog([film]))).kind, 'auto');
});

test('E41 atriz na legenda e o nome de um filme dela na tela', async () => {
  const film = title('O Casamento do Meu Melhor Amigo', "My Best Friend's Wedding", 1997);
  const cast = { name: 'Julia Roberts', titles: [film] };
  const screen = ocr('bora falar sobre\nO casamento do Meu Melhor Amigo,', 'que tem uma das protagonistas\nmais DOIDAS que eu já vi', 'VERDADE!!!');
  const r = await identify([text('IMPOSSÍVEL defender a Julia Roberts nesse filme!!!'), screen], catalog([film], cast));
  assert.deepEqual([r.kind, r.matches[0]?.title.key], ['auto', film.key]);
  // Numa montagem, o elenco citado só na tela gera opção.
  const loose = await identify([text('Adivinhe os filmes'), ocr(...talk, 'é a Julia Roberts aqui?', 'acho que é\nO casamento do Meu Melhor Amigo')], catalog([film], cast));
  assert.notEqual(loose.kind, 'auto');
});

test('E42 falar de outra lista ou de episódios não transforma o Reel em lista', () => {
  for (const said of ['Estou montando um top 10 de melhores filmes', 'essa série que está no meu top 10 melhores séries do ano', 'Primeiras impressões dos dois primeiros episódios da nova série'])
    assert.equal(readClues([speech(said)]).announced, null, said);
  assert.deepEqual(readClues([speech('Aqui vai o top 10 filmes de terror')]).announced, { total: 10 });
});

test('E43 "Melhores e piores de 2026" é uma lista, mesmo sem número', () => {
  assert.deepEqual(readClues([text('Melhores e piores de 2026')]).announced, { total: null });
});

test('E44 palavra curta solta na fala não vira sugestão', async () => {
  const r = await identify([speech('Finalmente lançaram um bom romance. Me segue. Me conta depois.')], catalog([title('Me')]));
  assert.deepEqual(r.matches, []);
});

test('E45 som parecido: "no esferato" sugere Nosferatu, mas nunca salva sozinho', async () => {
  const film = title('Nosferatu', 'Nosferatu', 2024);
  const sources = [speech('Se você já assistiu no esferato, vai se lembrar da cena dos ratos')];
  assert.ok(matchPopular(readClues(sources), sources, popular(film), true).titles.some((t) => t.sound && t.text === 'Nosferatu'));
  const r = await identify(sources, catalog([film]), { popular: popular(film), bySound: true });
  assert.equal(r.matches[0]?.title.key, film.key);
  assert.notEqual(r.kind, 'auto');
});

// Erros vistos no grupo de 67 Reels inéditos, depois da medição.

test('E46 "O Gângster" na capa, nome inteiro na fala: vale o nome inteiro', async () => {
  const short = title('O Gângster', 'American Gangster', 2007, 'movie', 60);
  const full = title('O Gângster, o Policial e o Diabo', '악인전', 2019);
  const sources = [ocr(...talk, 'O GANGSTER', 'O GANGSTER'), speech('Esse filmaço está no streaming. O Gângster, o Policial e o Diabo acaba de chegar.')];
  const r = await identify(sources, catalog([short, full]));
  assert.equal(r.matches[0]?.title.key, full.key);
  assert.ok(!r.matches.some((m) => m.title.key === short.key && m.level === 'high'));
});

test('E47 continuação escrita na legenda: não salva o primeiro filme', async () => {
  const first = title('O Auto da Compadecida', 'O Auto da Compadecida', 2000, 'movie', 40);
  const r = await identify([text('“O Alto da Compadecida 2” foi oficialmente confirmado'), ocr(...talk, 'O AUTO DA\nCOMPADECIDA')], catalog([first]));
  assert.notEqual(r.kind, 'auto');
});

test('E47 "Parte 2" e "Parte II" são a mesma continuação', async () => {
  const second = title('Um Lugar Silencioso - Parte II', 'A Quiet Place Part II', 2020);
  const r = await identify([text('Filme: Um Lugar Silencioso Parte 2 (2020)')], catalog([second]));
  assert.deepEqual([r.kind, r.matches[0]?.title.key], ['auto', second.key]);
  const sixth = title('Pânico VI', 'Scream VI', 2023);
  const six = await identify([text('Filme: Pânico 6 (2023)')], catalog([sixth]));
  assert.deepEqual([six.kind, six.matches[0]?.title.key], ['auto', sixth.key]);
});

test('E48 nome de gente ouvido na fala não é salvo como filme', async () => {
  const film = title('Paul - O Alien Fugitivo', 'Paul', 2011);
  const r = await identify([text('Qual foi o último filme que te fez chorar?'), speech('Grande louco, esse filme Paul foi o último filme que te fez chorar?')], catalog([film]));
  assert.notEqual(r.kind, 'auto');
});

test('E49 cartão de trailer: o outro filme do diretor, só na tela, não é salvo', async () => {
  const other = title('Homem de Ferro 3', 'Iron Man 3', 2013);
  const base = catalog([other], { name: 'Shane Black', titles: [other] });
  const withCrew: Catalog = { ...base, evidence: async () => ({ overview: '', keywords: [], cast: [], crew: ['Shane Black'], otherTitles: [] }) };
  const r = await identify([text('A filha de uma funcionária é sequestrada, e o detetive investiga.'), ocr(...talk, 'Shane Black\n"Homem de Ferro 3"', 'Aqui te machucar')], withCrew);
  assert.notEqual(r.kind, 'auto');
});

test('E50 legenda que começa pelo nome: "Menina de Ouro, um filme com…"', async () => {
  const film = title('Menina de Ouro', 'Million Dollar Baby', 2004);
  const r = await identify([text('Menina de Ouro, um filme com um roteiro absurdo!')], catalog([film]));
  assert.deepEqual([r.kind, r.matches[0]?.title.key], ['auto', film.key]);
});

test('E51 duas obras na legenda, sem dizer qual é a do Reel: pergunta', async () => {
  const film = title('Ted 2', 'Ted 2', 2015, 'movie', 30);
  const series = title('Ted: A Série Animada', 'Ted: The Animated Series', 2026, 'tv');
  const r = await identify([text("Ted: A Série Animada continua a história dos filmes e conta com o elenco de 'Ted 2'.")], catalog([film, series]));
  assert.notEqual(r.kind, 'auto');
});
