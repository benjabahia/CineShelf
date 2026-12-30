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
