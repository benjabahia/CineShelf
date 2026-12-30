import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readClues, type Source } from '../src/core/identify/clues';
import { identify, type Catalog } from '../src/core/identify/identify';
import { AUTO, scoreTitle } from '../src/core/identify/score';
import { FRAME, readScreen } from '../src/core/identify/screen';
import { normalize } from '../src/core/text';
import type { MediaType, TitleSummary } from '../src/core/types';

/**
 * Um teste para cada tipo de erro visto em Reels reais (docs/qa/QA_ERRORS.md). Os textos são curtos e
 * reproduzem só a forma do problema: o que o OCR leu em cada quadro.
 */
const video = (...frames: string[]) => frames.join(`\n${FRAME}\n`);
const talk = ['Esse filme conta a história', 'de uma família que chega', 'numa casa isolada', 'e tudo começa a mudar', 'sem ninguém entender', 'o que está acontecendo'];

let id = 0;
const title = (name: string, original = name, year = 2020, mediaType: MediaType = 'movie', popularity = 20): TitleSummary => ({
  key: `${mediaType}:${++id}`, tmdbId: id, mediaType, title: name, originalTitle: original, year, overview: '', poster: null, backdrop: null, voteAverage: 7, voteCount: 900, popularity, genreIds: [],
});
/** Busca como a do TMDB: todas as palavras precisam estar no nome. */
const catalog = (...titles: TitleSummary[]): Catalog => ({
  search: async (q) => titles.filter((t) => [t.title, t.originalTitle].some((n) => normalize(q).split(' ').every((w) => ` ${normalize(n)}`.includes(` ${w}`)))),
  searchPeople: async () => [], searchKeywords: async () => [], personTitles: async () => [], discover: async () => [],
  evidence: async () => ({ overview: '', keywords: [], cast: [], crew: [], otherTitles: [] }),
});
const run = async (sources: Source[], ...titles: TitleSummary[]) => {
  const r = await identify(sources, catalog(...titles));
  return { ...r, high: r.matches.filter((m) => m.level === 'high' && !m.incidental).map((m) => m.title.title) };
};
const ocr = (...frames: string[]): Source => ({ kind: 'ocr', text: video(...frames) });

test('E01 grade do perfil: as capas de outros vídeos não viram sugestão', async () => {
  const grid = 'ANIMAIS\nNOTURNOS\n▷ 86,9 mil\nFRAGMENTADO\nD 128 mil\nO URSO\n> 101 mil';
  const screen = readScreen(video(...talk, grid, 'FRAGMENTADO\nO URSO\n112 mil\ne me siga pra mais dicas', 'e assista O CONVITE'))!;
  assert.deepEqual(screen.titles.map((t) => t.text), ['O CONVITE']);
  const r = await run([ocr(...talk, grid, 'e assista O CONVITE')], title('O Convite', 'The Invite'), title('Fragmentado', 'Split'), title('O Urso', 'The Bear', 2022, 'tv'), title('Animais Noturnos'));
  assert.deepEqual([r.kind, r.high], ['auto', ['O Convite']]);
});

test('E02 cenário: placas e quadros na parede não são o assunto', async () => {
  const wall = 'The Office\nPIPOCA É JANTA';
  const frames = talk.map((t, i) => `${i % 2 ? wall : 'The Offic\nPIPOCA E JANTA'}\n${t}`);
  const r = await run([ocr(...frames, `${wall}\nele se chama UNDERTONE`)], title('The Office', 'The Office', 2005, 'tv', 300), title('Undertone'));
  assert.deepEqual([r.kind, r.matches.map((m) => m.title.title)], ['auto', ['Undertone']]);
  assert.equal((await run([ocr(...frames)], title('The Office', 'The Office', 2005, 'tv', 300))).kind, 'none');
});

test('E03 um pôster visto de relance só vira sugestão, nunca entra sozinho', async () => {
  const r = await run([ocr(...talk, 'SUNSHINE')], title('Sunshine'));
  assert.notEqual(r.kind, 'auto');
  assert.deepEqual(r.high, []);
});

test('E04 lista numerada: cada posição, o total e a leitura mais repetida', async () => {
  const frames = ['4.\n3.\n2.\n1.', '4. A ORDEM\n3.\n2.\n1.\numa história real', '4. A 0RDEM\n3. ATRAÇÃO PERIGOSA\n2.\n1.', '4. A ORDEM\n3. ATRAÇÃO PERIGOSA (Netflix)\n2. ANTEBELLUM\n1.', '4. A ORDEM\n3. ATRAÇA0 PERIGOSA\n2. ANTEBELLUM\n1. FACES DA VERDADE'];
  const screen = readScreen(video(...frames))!;
  assert.equal(screen.total, 4);
  assert.deepEqual(screen.titles.map((t) => [t.position, t.text]).sort(), [[1, 'FACES DA VERDADE'], [2, 'ANTEBELLUM'], [3, 'ATRAÇÃO PERIGOSA'], [4, 'A ORDEM']]);
  const names = ['A Ordem', 'Atração Perigosa', 'Antebellum', 'Faces da Verdade'];
  const r = await run([ocr(...frames)], ...names.map((n) => title(n)));
  assert.deepEqual([r.kind, r.complete, [...r.high].sort()], ['list', true, [...names].sort()]);
});

test('E05 lista com só um nome lido continua sendo lista: não guarda um e esquece os outros', async () => {
  const r = await run([ocr('4.\n3.\n2.\n1.', '4. A ORDEM\n3.\n2.\n1.', '4. A ORDEM\n3.\n2.\n1.')], title('A Ordem'));
  assert.deepEqual([r.kind, r.complete], ['list', false]);
});

test('E06 lista em duas colunas e número separado do nome', () => {
  const page = '10. O ANIVERSÁRIO 5.\nDEVORADORES DE ESTRELAS\n9.\nTONY\n7. DUNA: PARTE 3 2. TUDO PODE SER VISTO\n6. AMOR POSSÍVEL I. O CONVITE';
  const names = Object.fromEntries(readScreen(video(page, page, page))!.titles.map((t) => [t.position, t.text]));
  assert.deepEqual(names, { 10: 'O ANIVERSÁRIO', 5: 'DEVORADORES DE ESTRELAS', 9: 'TONY', 7: 'DUNA: PARTE 3', 2: 'TUDO PODE SER VISTO', 6: 'AMOR POSSÍVEL', 1: 'O CONVITE' });
});

test('E07 nome em destaque no meio da fala escrita, mesmo quebrado em duas linhas', () => {
  const last = (...frames: string[]) => readScreen(video(...talk, ...frames))!.titles.map((t) => t.text);
  assert.deepEqual(last('e assista A LESTE DO ÉDEN'), ['A LESTE DO ÉDEN']);
  assert.deepEqual(last('Ele se chama\nEM NOME DO OUTRO'), ['EM NOME DO OUTRO']);
  assert.deepEqual(last('por isso assista SEUS AMIGOS\nE VIZINHOS na Apple TV'), ['SEUS AMIGOS E VIZINHOS']);
  assert.deepEqual(last('UM FILME CHAMADO "0 ANIVERSÁRIO" e'), ['O ANIVERSÁRIO']);
});

test('E08 título com o nome original embaixo escolhe a obra certa entre as de mesmo nome', async () => {
  const r = await run([ocr(...talk, 'OS SUSPEITOS\n(Prisoners)')], title('Os Suspeitos', 'The Usual Suspects', 1995, 'movie', 40), title('Os Suspeitos', 'Prisoners', 2013, 'movie', 45));
  assert.deepEqual([r.kind, r.matches[0]!.title.originalTitle], ['auto', 'Prisoners']);
  // Só palavras comuns, mas apresentado como nome.
  const love = await run([ocr(...talk, 'O AMOR DE SUA VIDA\n(Love of Your Life)\nPrime Video')], title('O Amor de Sua Vida', 'Love of Your Life'));
  assert.deepEqual([love.kind, love.high], ['auto', ['O Amor de Sua Vida']]);
});

test('E09 título com a plataforma embaixo', () => {
  const [first] = readScreen(video(...talk, 'TIP TOE\nHBO Max'))!.titles;
  assert.deepEqual([first!.text, first!.named], ['TIP TOE', true]);
});

test('E10 a obra apresentada pelo nome vence as que só foram citadas', async () => {
  const r = await run([ocr('Não teve O EXORCISTA que', 'não teve INVOCAÇÃO DO MAL nada', ...talk, 'ele se chama UNDERTONE')], title('O Exorcista'), title('Invocação do Mal'), title('Undertone'));
  assert.deepEqual([r.kind, r.matches[0]!.title.title], ['auto', 'Undertone']);
});

test('E11 continuação com outro número não é o mesmo filme', () => {
  const clue = (text: string) => ({ text, year: null, mediaType: null, strength: 0.95, sources: ['ocr' as const], incidental: false });
  assert.ok(scoreTitle(clue('MORTAL KOMBAT 2'), title('Mortal Kombat'), null) < AUTO);
  assert.ok(scoreTitle(clue('ROCKY'), title('Rocky V'), null) < AUTO);
  assert.ok(scoreTitle(clue('DUNA: PARTE 3'), title('Duna: Parte Dois'), null) < AUTO);
  assert.ok(scoreTitle(clue('DUNA: PARTE 3'), title('Duna: Parte Três'), null) >= AUTO);
});

test('E12 artigo e número escritos de outro jeito ainda encontram o título', async () => {
  const page = '3. A LUZ ENTRE OS OCEANOS\n2. DUNA: PARTE 3\n1. POSSESSOR';
  const r = await run([ocr(page, page, page)], title('A Luz Entre Oceanos'), title('Duna: Parte Três'), title('Possessor'));
  assert.deepEqual([...r.high].sort(), ['A Luz Entre Oceanos', 'Duna: Parte Três', 'Possessor']);
});

test('E13 metade do nome em português e metade no original', async () => {
  const r = await run([{ kind: 'text', text: 'EU ASSISTINDO "VINGADORES: DOOMSDAY"' }], title('Vingadores: Doutor Destino', 'Avengers: Doomsday'), title('Os Vingadores', 'The Avengers'));
  assert.equal(r.matches[0]!.title.title, 'Vingadores: Doutor Destino');
});

test('E14 hashtag usada como nome da obra, com ano que faz parte do nome', async () => {
  const series = await run([{ kind: 'text', text: 'Todos os episódios de #BladeRunner2099 já estão disponíveis' }], title('Blade Runner 2099', 'Blade Runner 2099', 2026, 'tv'));
  assert.deepEqual([series.kind, series.high], ['auto', ['Blade Runner 2099']]);
  const film = await run([{ kind: 'text', text: '#EuSouORocky chega amanhã, somente nos cinemas' }], title('Eu Sou o Rocky', 'I Play Rocky', 2026), title('Rocky, Um Lutador', 'Rocky', 1976, 'movie', 90));
  assert.deepEqual([film.kind, film.matches[0]!.title.title], ['auto', 'Eu Sou o Rocky']);
});

test('E15 recomendação falada no fim do vídeo', async () => {
  const say = (text: string) => run([{ kind: 'speech', text }], title('Incêndios', 'Incendies'), title('O Convite', 'The Invite'), title('A Leste do Éden', 'East of Eden', 2026, 'tv'));
  assert.deepEqual((await say('Eu posto dicas aqui no perfil. E se você tiver coragem, assista um incêndios, disponível no Prime Video.')).high, ['Incêndios']);
  assert.deepEqual((await say('A recomendação é simples também. Só assista ou convite no Prime Video e me conta.')).high, ['O Convite']);
  assert.deepEqual((await say('Então me segue para não perder mais nada e assista a leste do éden disponível na Netflix.')).high, ['A Leste do Éden']);
});

test('E16 "estou montando um top 10" não transforma em lista o Reel de um filme só', async () => {
  const r = await run([{ kind: 'speech', text: 'Estou montando um top 10 filmes do ano, e esse filme é o melhor. Tudo nesse filme é excelente. Só assista o convite no Prime Video.' }], title('O Convite', 'The Invite'));
  assert.equal(r.kind, 'auto');
});

test('E17 viagem, receita ou compras: lugar e marca soltos na conversa não são título', async () => {
  const trip = 'Quem tem boca come em Roma. Eu cheguei cedo e fui direto procurar uma massa bem barata perto da estação, ' + 'porque estava com muita fome e pouco dinheiro no bolso naquele dia. '.repeat(4);
  assert.equal((await run([{ kind: 'text', text: trip }], title('Roma'))).kind, 'none');
});

test('E18 "dicas de filmes e séries no meu perfil" não diz o tipo da obra', () => {
  const kind = (text: string) => readClues([{ kind: 'speech', text }]).mediaType;
  assert.equal(kind('Essa série é ótima. Me siga para mais dicas de filmes e séries.'), 'tv');
  assert.equal(kind('Esse filme é ótimo. Me siga para mais dicas de séries e filmes.'), 'movie');
});

test('E19 nome que entra no meio do vídeo e fica na tela, sem número', () => {
  const frames = talk.map((t, i) => [i >= 1 ? 'Amor Possível' : '', i >= 2 ? 'Hallow Road' : '', t].filter(Boolean).join('\n'));
  assert.deepEqual(readScreen(video(...frames))!.titles.map((t) => t.text).sort(), ['Amor Possível', 'Hallow Road']);
});

test('E20 contagem que mostra um item por vez, com "9º)" lido como "90)"', async () => {
  const frames = ['10?) Dia D', '10?) Dia D\nele não me ganhou', '90) Outra Mamãe\ncenas de susto', '70) Ponto Sem Retorno\nEm sétimo lugar', 'tinha um elenco bom', '20) A Última Casa', '10) O Sorveteiro\nEm primeiro lugar'];
  const screen = readScreen(video(...frames))!;
  assert.equal(screen.total, 10);
  assert.deepEqual(screen.titles.map((t) => [t.position, t.text]).sort((a, b) => Number(b[0]) - Number(a[0])), [[10, 'Dia D'], [9, 'Outra Mamãe'], [7, 'Ponto Sem Retorno'], [2, 'A Última Casa'], [1, 'O Sorveteiro']]);
  // Números soltos na fala, fora de ordem, não são uma lista.
  assert.equal(readScreen(video(...talk, '3) Um', '9) Dois', '4) Três'))!.total, null);
});

test('E21 item da lista quebrado em duas linhas ou lido só em parte', () => {
  const full = '3. AS MENINAS SUPER\nPODEROSAS\n2. POWER RANGERS\n1. DIGIMON';
  const names = readScreen(video(full, full, full, '3. AS MENINAS SUPER\nPODEROSAS\n2. POWER\n1. DIGIMON', '3. AS MENINAS SUPER\nPODEROSAS\n2. POWER\n1. DIGIMON'))!.titles;
  assert.deepEqual(names.map((t) => t.text).sort(), ['AS MENINAS SUPER PODEROSAS', 'DIGIMON', 'POWER RANGERS']);
});

test('E22 hashtag apresentada como lançamento', async () => {
  const r = await run([{ kind: 'text', text: '#CorridaDosBichos é o mais novo lançamento do Prime Video. Grande elenco! #filmes #publi' }], title('Corrida dos Bichos'));
  assert.deepEqual([r.kind, r.high], ['auto', ['Corrida dos Bichos']]);
});

test('E23 "diretor de X" e "na pré-estreia de X" não são o assunto do Reel', async () => {
  const said = await run([ocr(...talk, 'que é o diretor de "Corra!"', 'e vários filmes de terror')], title('Corra!', 'Get Out'));
  assert.notEqual(said.kind, 'auto');
  assert.deepEqual(said.high, []);
});

test('E24 "tão certeira quanto X" elogia X; não é comparação', async () => {
  const r = await run([{ kind: 'text', text: 'Poucas produções foram tão certeiras quanto “Years and Years”\n\n#séries #dicasdeséries' }], title('Years and Years', 'Years and Years', 2019, 'tv'));
  assert.deepEqual([r.kind, r.high], ['auto', ['Years and Years']]);
});

test('E25 "já te falo o nome": a resposta é o nome mostrado no fim', async () => {
  const r = await run([ocr(...talk, 'Eu já te conto o nome', 'mas me segue primeiro', 'THE PERFECTION', 'THE PERFECTION\no que você achou')], title('The Perfection'));
  assert.deepEqual([r.kind, r.high], ['auto', ['The Perfection']]);
});

test('E26 nome entre aspas e em letras comuns, quebrado em duas linhas', () => {
  const [first] = readScreen(video(...talk, 'Então assista "Stuart Não\nConsegue Salvar o Universo"'))!.titles;
  assert.deepEqual([first!.text, first!.named], ['Stuart Não Consegue Salvar o Universo', true]);
});

test('E27 números soltos num pôster não formam uma lista', () => {
  const poster = '5-YEAR-OLD GIRL\n1 LOSES MOTHER';
  assert.equal(readScreen(video(...talk, poster, poster, '5) YEAR-OLD GIRL\n1) LOSES HER MOTHER', '5) YEAR-OLD GIRL\n1) LOSES HER MOTHER'))!.total, null);
});

test('E28 hashtag em minúsculas ganha as palavras ditas no vídeo', async () => {
  const r = await run([{ kind: 'text', text: 'INCRÉDULO! #filmes #tudopodeservisto' }, { kind: 'speech', text: 'Foi assim que eu fiquei depois de assistir a tudo pode ser visto um dos grandes filmes do ano.' }], title('Tudo Pode Ser Visto'));
  assert.deepEqual([r.kind, r.high], ['auto', ['Tudo Pode Ser Visto']]);
});

test('E29 marca que patrocina o vídeo não é título', async () => {
  const r = await run([{ kind: 'text', text: 'Minha camiseta é da @insiderstore. Use o cupom AILTON!\n#Insider #publi #filmes' }], title('Insider'));
  assert.equal(r.kind, 'none');
});

test('E30 legenda animada, uma palavra em maiúsculas por vez, não destaca nome nenhum', async () => {
  const words = ['LAURA', 'QUARTO', 'HOTEL', 'CHAVE', 'RECEPCIONISTA', 'LAURA', 'PORTA', 'RELÓGIO', 'LAURA', 'PASSADO'];
  const r = await run([{ kind: 'text', text: 'Laura está de volta! Ela saiu do quarto. #suspense' }, ocr(...words)], title('Laura'), title('Hotel'));
  assert.notEqual(r.kind, 'auto');
  assert.deepEqual(r.high, []);
});

test('E31 "X na Netflix, Y na Apple TV": lista falada sem número', async () => {
  const names = ['Marcas da Vida', 'Eternidade', '18 Presentes'];
  const r = await run([{ kind: 'speech', text: 'Se você gostou desse, veja também Marcas da Vida na Netflix. Eternidade na Apple TV e 18 Presentes na Netflix.' }], ...names.map((n) => title(n)));
  assert.deepEqual([r.kind, [...r.high].sort()], ['list', [...names].sort()]);
});

test('E32 só palpites fracos: melhor dizer que não achou', async () => {
  assert.equal((await run([{ kind: 'text', text: 'Hoje eu fui conhecer a Mestre da Culinária do meu bairro' }], title('Mestre dos Mares'))).kind, 'none');
});

test('E33 legenda que anuncia uma lista não salva só o primeiro nome', async () => {
  const r = await run([{ kind: 'text', text: 'Indicando 4 filmes com carros' }, ocr(...talk, 'nesse filme A CORRIDA', 'e assista GRAN TORINO')], title('Gran Torino'));
  assert.equal(r.kind, 'list');
});

test('E34 "novo filme do diretor de Y #X #Y": a hashtag não promove o filme comparado', async () => {
  const r = await run([{ kind: 'text', text: '“Tudo Menos Fantasmas”, novo filme do diretor de “Obsessão”, ganha trailer.\n#TudoMenosFantasmas #Obsessão' }], title('Tudo Menos Fantasmas'), title('Obsessão'));
  assert.deepEqual([r.kind, r.high], ['auto', ['Tudo Menos Fantasmas']]);
});

test('E35 título entre aspas simples retas na legenda', async () => {
  const r = await run([{ kind: 'text', text: "ESTÁ DISPONÍVEL no streaming 'A TERRA DO MEU PAI', filme do cineasta polonês premiado em Cannes" }], title('A Terra do Meu Pai'));
  assert.deepEqual([r.kind, r.high], ['auto', ['A Terra do Meu Pai']]);
});

test('texto sem separação de quadros (print ou versão antiga) segue pelo caminho de antes', () => {
  assert.equal(readScreen('Filme: Duna\n2021'), null);
});

// ---------------------------------------------- erros vistos com as pistas do próprio iPhone (30/12/2026)

test('E36 o nome do canal não é um convite: "@precisamosassistir" antes de uma palavra solta', async () => {
  const words = ['UMA', 'PODE', 'AQUI', 'DICAS', 'ESTREIAS', 'PUMA', 'A CENA'];
  const frames = words.map((w) => `@precisamosassistir\n${w}`);
  assert.ok(readScreen(video(...frames))!.titles.every((t) => !t.named));
  const r = await run([ocr(...frames)], title('Puma'), title('Uma'));
  assert.deepEqual([r.kind === 'auto', r.high], [false, []]);
});

test('E37 "Ou o último paciente" na fala e "OÚLTIMO PACIENTE" na tela são o mesmo nome', async () => {
  const r = await run([ocr(...talk, 'OÚLTIMO\nPACIENTE\nPRIME VIDEO'), { kind: 'speech', text: 'Um suspense e tanto. Ou o último paciente acabou de chegar no prime vídeo.' }], title('O Último Paciente'));
  assert.deepEqual([r.kind, r.high], ['auto', ['O Último Paciente']]);
});

test('E38 catálogo do streaming ao fundo: os cartazes e o "TOP 10" não são o assunto', async () => {
  const shelf = 'EXCELENTES FILMES\nComece pelas novidades\nO NEGOCIADOR\nLUTA\nPELO\nAMANHÃ\nTOP 10';
  const speech = 'Esse filme é sobre um hacker. Esse filme prende. O filme invasores, nenhum sistema está a salvo está disponível lá no catálogo.';
  const r = await run([ocr(...talk, shelf), { kind: 'speech', text: speech }], title('O Negociador'), title('Invasores: Nenhum Sistema Está a Salvo'));
  assert.deepEqual([r.kind, r.matches.map((m) => m.title.title)], ['auto', ['Invasores: Nenhum Sistema Está a Salvo']]);
});

test('E39 lançamento ouvido errado: a palavra escrita na legenda apoia o som, sem salvar sozinho', async () => {
  const film = title('Vingadores: Doutor Destino', 'Avengers: Doomsday');
  const popular = [{ title: film.title, original: film.originalTitle, mediaType: film.mediaType, year: film.year }];
  const speech: Source = { kind: 'speech', text: 'Esse filme é longo. Eu gostei de vingadores doutor de steam, e esse filme é caro.' };
  const heard = async (caption: string) => (await identify([{ kind: 'text', text: caption }, speech], catalog(film), { popular, bySound: true })).matches[0];
  const [echoed, alone] = [await heard('Fui ver um filme dos VINGADORES'), await heard('Fui ao cinema')];
  assert.equal(echoed?.title.title, film.title);
  assert.ok(echoed.confidence > alone!.confidence && echoed.confidence < AUTO);
});

test('E40 "3. a revelação": tópico em letras minúsculas não é item de lista', async () => {
  const r = await run([ocr(...talk, 'o filme tem 3 partes:', '3. a revelação\ndo plano do vilão')], title('A Revelação'));
  assert.deepEqual([r.kind === 'auto', r.high], [false, []]);
});

test('E41 cartazes com palavras empilhadas não são legenda animada; "OALFAIATE" é "O ALFAIATE"', async () => {
  const posters = ['GEORGE\nFOREMAN\nSUA HISTÓRIA', 'OALFAIATE\nDO PANAMA', 'CLIFF\nBOOTH', 'CIDADE\nPERDIDA'];
  const r = await run([ocr('4 FILMAÇOS QUE\nCHEGARAM', ...talk, ...posters)], title('George Foreman: Sua História'), title('O Alfaiate do Panamá'), title('Cidade Perdida'));
  assert.equal(r.kind, 'list');
  const found = r.matches.map((m) => m.title.title);
  for (const name of ['George Foreman: Sua História', 'O Alfaiate do Panamá', 'Cidade Perdida']) assert.ok(found.includes(name), name);
});

test('E42 o iPhone lê "4." como "4%" e "Netflix" como "Nettix"', async () => {
  const frames = ['5. DRIVE\n4% A Onda', '5. DRIVE\n4% A Onda\n3. Argo (Nettix e Prime Video)', '5. DRIVE\n4% A Onda\n3. Argo (Nettix e Prime Video)\n2. RUSH\n1% Bastardos Inglórios', '5. DRIVE\n4% A Onda\n3. Argo (Nettix e Prime Video)\n2. RUSH\n1% Bastardos Inglórios'];
  const names = Object.fromEntries(readScreen(video(...frames))!.titles.map((t) => [t.position, t.text]));
  assert.deepEqual([names[4], names[3], names[1]], ['A Onda', 'Argo', 'Bastardos Inglórios']);
  assert.equal(readScreen(video(...talk, '99% DE APROVAÇÃO', '7% Dos Votos'))!.total, null);
});

test('E43 dois filmes com o mesmo nome: a história contada no Reel separa', async () => {
  const wave = title('Prova Final', 'Prova Final', 2015, 'movie', 30);
  const class_ = { ...title('Prova Final', 'Prova Final', 2008, 'movie', 12), overview: 'Um professor cria um experimento fascista com seus alunos para mostrar como nasce uma ditadura.' };
  const speech: Source = { kind: 'speech', text: 'O professor decide criar um experimento fascista com os alunos e a ditadura sai do controle.' };
  const r = await run([{ kind: 'text', text: '2 filmes imperdíveis\nFilme: Prova Final\nFilme: Rush' }, speech], wave, class_, title('Rush'));
  assert.equal(r.matches.find((m) => m.title.title === 'Prova Final')!.title.year, 2008);
});

test('E44 a obra de nome exato e muito mais conhecida vale mais que a derivada', async () => {
  const r = await run([{ kind: 'text', text: 'Série: Clínica Norte' }, { kind: 'speech', text: 'A série se chama Clínica Norte.' }], title('Clínica Norte', 'Clínica Norte', 2005, 'tv', 200), title('Clínica Norte: B', 'Clínica Norte: B', 2018, 'tv', 3));
  assert.deepEqual([r.kind, r.high], ['auto', ['Clínica Norte']]);
});

test('E45 lista completa: um nome fora das posições foi só citado', async () => {
  const names = ['A Ordem', 'Atração Perigosa', 'Antebellum'];
  const frame = '3. A ORDEM\n2. ATRAÇÃO PERIGOSA\n1. ANTEBELLUM';
  const r = await run([ocr(frame, `${frame}\nno filme GRAN TORINO também`, frame, `${frame}\nno filme GRAN TORINO também`)], ...names.map((n) => title(n)), title('Gran Torino'));
  assert.deepEqual([r.kind, [...r.high].sort()], ['list', [...names].sort()]);
});

test('E46 "do mesmo diretor de X, o subtítulo": o subtítulo também é só comparação', () => {
  const popular = { kind: 'speech' as const, text: 'É do mesmo diretor de Seven, Os Sete Crimes Capitais. O filme se chama Rush.' };
  const clue = readClues([popular]).titles.find((t) => normalize(t.text) === 'os sete crimes capitais');
  assert.ok(!clue || clue.incidental);
});
