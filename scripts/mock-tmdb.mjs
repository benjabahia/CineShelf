// Servidor local que imita o TMDB, para desenvolver e testar a interface sem chave.
// Uso: npm run mock  (e, em outro terminal, npm run web:mock)
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const G = {
  28: 'Ação', 12: 'Aventura', 16: 'Animação', 35: 'Comédia', 80: 'Crime', 18: 'Drama', 14: 'Fantasia',
  9648: 'Mistério', 878: 'Ficção científica', 53: 'Thriller', 10765: 'Sci-Fi & Fantasy',
};
// Elenco e palavras-chave usados pela identificação por contexto: id -> [[ator, personagem]...], [temas]
const LEO = [6193, 'Leonardo DiCaprio'];
const CHALAMET = [1190668, 'Timothée Chalamet'];
const DAMON = [1892, 'Matt Damon'];
const CASAS = [900002, 'Mario Casas'];
const X = {
  27205: [[[LEO, 'Dom Cobb'], [[24045, 'Joseph Gordon-Levitt'], 'Arthur']], ['dream', 'subconscious', 'heist']],
  157336: [[[[10297, 'Matthew McConaughey'], 'Cooper'], [[1813, 'Anne Hathaway'], 'Brand'], [DAMON, 'Mann']], ['astronaut', 'space', 'saving the world', 'time travel']],
  550: [[[[287, 'Brad Pitt'], 'Tyler Durden'], [[819, 'Edward Norton'], 'The Narrator']], ['split personality']],
  693134: [[[CHALAMET, 'Paul Atreides'], [[505710, 'Zendaya'], 'Chani']], ['desert', 'revenge']],
  438631: [[[CHALAMET, 'Paul Atreides'], [[505710, 'Zendaya'], 'Chani']], ['desert', 'prophecy']],
  841: [[[[6677, 'Kyle MacLachlan'], 'Paul Atreides']], ['desert']],
  475557: [[[[73421, 'Joaquin Phoenix'], 'Arthur Fleck']], ['clown', 'mental illness']],
  11324: [[[LEO, 'Teddy Daniels'], [[103, 'Mark Ruffalo'], 'Chuck Aule']], ['detective', 'island', 'psychiatric hospital']],
  106646: [[[LEO, 'Jordan Belfort'], [[234352, 'Margot Robbie'], 'Naomi']], ['stockbroker', 'wall street']],
  597: [[[LEO, 'Jack Dawson'], [[204, 'Kate Winslet'], 'Rose']], ['shipwreck', 'sinking ship']],
  286217: [[[DAMON, 'Mark Watney']], ['astronaut', 'mars', 'space', 'stranded', 'survival']],
  49047: [[[[18277, 'Sandra Bullock'], 'Ryan Stone']], ['astronaut', 'space', 'survival']],
  95: [[[[62, 'Bruce Willis'], 'Harry Stamper']], ['astronaut', 'space', 'saving the world', 'asteroid']],
  1396: [[[[17419, 'Bryan Cranston'], 'Walter White'], [[84497, 'Aaron Paul'], 'Jesse Pinkman']], ['methamphetamine', 'drug dealer', 'high school teacher']],
  70523: [[[[1, 'Louis Hofmann'], 'Jonas Kahnwald']], ['time travel']],
  411088: [[[CASAS, 'Adrián Doria']], ['murder', 'lawyer']],
  1623160: [[[CASAS, 'Protagonista']], ['murder']],
};
const NOLAN = [525, 'Christopher Nolan'];
const VILL = [137427, 'Denis Villeneuve'];
const TIME = [4379, 'viagem no tempo'];
const MIND = [1523, 'realidade'];
const PAULO = [900003, 'Oriol Paulo'];
// id, tipo, título, original, ano, pôster, fundo, minutos ou [temporadas, episódios], nota, gêneros, direção, temas, sinopse
const T = [
  [27205, 'movie', 'A Origem', 'Inception', 2010, 'oYuLEt3zVCKq57qu2F8dT7NIa6f', '8ZTVqvKDQ8emSGUEMjsS4yHAwrp', 148, 8.4, [28, 878, 12], NOLAN, [MIND], 'Um ladrão especializado em roubar segredos do subconsciente recebe a missão inversa: plantar uma ideia na mente de alguém.'],
  [157336, 'movie', 'Interestelar', 'Interstellar', 2014, 'gEU2QniE6E77NI6lCU6MxlNBvIx', 'xJHokMbljvjADYdit5fK5VQsXEG', 169, 8.5, [12, 18, 878], NOLAN, [TIME], 'Com a Terra à beira do colapso, um grupo atravessa um buraco de minhoca em busca de um novo lar.'],
  [550, 'movie', 'Clube da Luta', 'Fight Club', 1999, 'pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK', null, 139, 8.4, [18], [7467, 'David Fincher'], [], 'Um homem insone e um vendedor de sabonetes criam um clube clandestino que foge do controle.'],
  [496243, 'movie', 'Parasita', '기생충', 2019, '7IiTTgloJzvGI1TAYymCfbfl3vT', 'hiKmpZMGZsrkA3cdce8a7Dpos1j', 133, 8.5, [35, 53, 18], [21684, 'Bong Joon-ho'], [], 'Uma família desempregada se infiltra, um por um, na casa de uma família rica.'],
  [603, 'movie', 'Matrix', 'The Matrix', 1999, 'f89U3ADr1oiB1s9GkdPOEpXUk5H', null, 136, 8.2, [28, 878], [9340, 'Lana Wachowski'], [MIND], 'Um programador descobre que o mundo em que vive é uma simulação.'],
  [693134, 'movie', 'Duna: Parte Dois', 'Dune: Part Two', 2024, '1pdfLvkbY9ohJlCjQH2CZjjYVvJ', null, 167, 8.1, [878, 12], VILL, [], 'Paul Atreides se une aos Fremen em busca de vingança.'],
  [335984, 'movie', 'Blade Runner 2049', 'Blade Runner 2049', 2017, 'gajva2L0rPYkEWjzgFlBXCAVBE5', null, 164, 7.6, [878, 18], VILL, [], 'Um novo caçador de replicantes descobre um segredo enterrado há muito tempo.'],
  [680, 'movie', 'Pulp Fiction: Tempo de Violência', 'Pulp Fiction', 1994, 'd5iIlFn5s0ImszYzBPb8JPIfbXD', null, 154, 8.5, [53, 80], [138, 'Quentin Tarantino'], [], 'Histórias de criminosos de Los Angeles se cruzam.'],
  [475557, 'movie', 'Coringa', 'Joker', 2019, 'udDclJoHjfjb8Ekgsd4FDteOkCU', null, 122, 8.1, [80, 53, 18], [57130, 'Todd Phillips'], [], 'Um comediante fracassado mergulha na loucura em Gotham.'],
  [545611, 'movie', 'Tudo em Todo o Lugar ao Mesmo Tempo', 'Everything Everywhere All at Once', 2022, 'w3LxiVYdWWRvEVdn5RYq6jIqkb1', null, 140, 7.8, [28, 12, 878], [1383612, 'Daniel Kwan'], [MIND], 'Uma dona de lavanderia precisa salvar o multiverso.'],
  [129, 'movie', 'A Viagem de Chihiro', '千と千尋の神隠し', 2001, '39wmItIWsg5sZMyRUHLkWBcuVCM', null, 125, 8.5, [16, 14], [608, 'Hayao Miyazaki'], [], 'Uma menina entra em um mundo de espíritos.'],
  [299536, 'movie', 'O Poço Sem Pôster', 'El Hoyo', 2019, null, null, 94, 7, [53], [1, 'Galder Gaztelu-Urrutia'], [], ''],
  [438631, 'movie', 'Duna', 'Dune', 2021, 'd5NXSklXo0qyIYkgV94XAgMIckC', null, 155, 7.8, [878, 12], VILL, [], 'Paul Atreides viaja ao planeta mais perigoso do universo.'],
  [841, 'movie', 'Duna', 'Dune', 1984, null, null, 137, 6.2, [878, 12], [5602, 'David Lynch'], [], 'No ano 10191, um duque assume o controle do planeta deserto.'],
  [11324, 'movie', 'Ilha do Medo', 'Shutter Island', 2010, null, null, 138, 8.2, [18, 53], [1032, 'Martin Scorsese'], [], 'Um agente federal investiga o sumiço de uma paciente em um hospital psiquiátrico.'],
  [106646, 'movie', 'O Lobo de Wall Street', 'The Wolf of Wall Street', 2013, null, null, 180, 8, [80, 35], [1032, 'Martin Scorsese'], [], 'Um corretor da bolsa enriquece com fraudes.'],
  [597, 'movie', 'Titanic', 'Titanic', 1997, null, null, 194, 7.9, [18], [2710, 'James Cameron'], [], 'Um romance a bordo do navio que afunda na primeira viagem.'],
  [286217, 'movie', 'Perdido em Marte', 'The Martian', 2015, null, null, 141, 7.7, [878, 12], [578, 'Ridley Scott'], [], 'Um astronauta é dado como morto e precisa sobreviver sozinho em Marte.'],
  [49047, 'movie', 'Gravidade', 'Gravity', 2013, null, null, 91, 7.2, [878, 53], [11218, 'Alfonso Cuarón'], [], 'Dois astronautas ficam à deriva no espaço após um acidente.'],
  [95, 'movie', 'Armageddon', 'Armageddon', 1998, null, null, 151, 6.8, [28, 878], [865, 'Michael Bay'], [], 'Perfuradores viajam ao espaço para salvar a humanidade de um asteroide.'],
  [77, 'movie', 'Amnésia', 'Memento', 2000, null, null, 113, 8.2, [9648, 53], NOLAN, [], 'Um homem sem memória recente caça o assassino da esposa.'],
  [264660, 'movie', 'Ex_Machina: Instinto Artificial', 'Ex Machina', 2015, null, null, 108, 7.6, [18, 878], [2036, 'Alex Garland'], [], 'Um programador avalia uma androide com inteligência artificial.'],
  [329865, 'movie', 'A Chegada', 'Arrival', 2016, null, null, 116, 7.6, [18, 878], VILL, [], 'Uma linguista tenta se comunicar com alienígenas.'],
  [411088, 'movie', 'Um Contratempo', 'Contratiempo', 2016, null, null, 106, 8, [53, 9648], PAULO, [], 'Um empresário acusado de assassinato prepara a defesa com uma advogada.'],
  [1623160, 'movie', 'Em Nome de Outro', 'En nombre de otro', 2026, null, null, 110, 7, [53], PAULO, [], 'Um homem entra em uma delegacia e confessa um crime.'],
  [1396, 'tv', 'Breaking Bad: A Química do Mal', 'Breaking Bad', 2008, 'ztkUQFLlC19CCMYHW9o1zWhJRNq', 'tsRy63Mu5cu8etL1X7ZLyf7UP1M', [5, 62], 8.9, [18, 80], [66633, 'Vince Gilligan'], [], 'Um professor de química com câncer passa a fabricar metanfetamina.'],
  [70523, 'tv', 'Dark', 'Dark', 2017, 'apbrbWs8M9lyOpJYU5WXrpFbk1Z', null, [3, 26], 8.4, [80, 18, 9648, 10765], [1, 'Baran bo Odar'], [TIME], 'O sumiço de duas crianças revela segredos de quatro famílias.'],
  [66732, 'tv', 'Stranger Things', 'Stranger Things', 2016, '49WJfeN0moxb9IPfGn8AIqMGskD', '56v2KjBlU4XaOv9rVYEQypROD7P', [5, 42], 8.6, [10765, 9648], [1179419, 'Matt Duffer'], [], 'Um menino some e uma cidade pequena descobre forças assustadoras.'],
  [100088, 'tv', 'The Last of Us', 'The Last of Us', 2023, 'uKvVjHNqB5VmOrdxqAt2F7J78ED', null, [2, 16], 8.6, [18], [35796, 'Craig Mazin'], [], 'Vinte anos após o fim da civilização, Joel escolta Ellie pelo país.'],
];

const KEYWORDS = [...new Set(Object.values(X).flatMap((x) => x[1]))];
const PEOPLE = new Map([...Object.values(X).flatMap((x) => x[0].map((c) => c[0])), ...T.map((t) => t[10])].map((p) => [p[0], p[1]]));
const ALIASES = { 27205: ['El origen', 'Inception: A Origem'], 1396: ['Ruptura Total'] };

const summary = ([id, media, title, original, year, poster, backdrop, , vote, genres, , , overview]) => ({
  id, media_type: media, genre_ids: genres, vote_average: vote, vote_count: 9000, popularity: vote * 10, overview,
  poster_path: poster && `/${poster}.jpg`, backdrop_path: backdrop && `/${backdrop}.jpg`,
  ...(media === 'movie'
    ? { title, original_title: original, release_date: `${year}-05-01` }
    : { name: title, original_name: original, first_air_date: `${year}-05-01` }),
});
function details(t) {
  const [id, media, , , , , , length, , genres, [pid, pname], themes, overview] = t;
  const person = { id: pid, name: pname };
  const keywords = [...themes.map(([k, name]) => ({ id: k, name })), ...(X[id]?.[1] ?? []).map((name) => ({ id: KEYWORDS.indexOf(name) + 1, name }))];
  return {
    ...summary(t), overview, genres: genres.map((g) => ({ id: g, name: G[g] })),
    ...(media === 'movie' ? { runtime: length } : { number_of_seasons: length[0], number_of_episodes: length[1], created_by: [person] }),
    credits: { cast: X[id] ? X[id][0].map(([[k, name], character]) => ({ id: k, name, character })) : [{ id: id + 1, name: 'Ator de Exemplo', character: 'Protagonista' }, { id: id + 2, name: 'Atriz de Exemplo', character: 'Antagonista' }], crew: media === 'movie' ? [{ ...person, job: 'Director' }] : [] },
    keywords: media === 'movie' ? { keywords } : { results: keywords },
    images: { posters: [] },
    alternative_titles: { [media === 'movie' ? 'titles' : 'results']: (ALIASES[id] ?? []).map((title) => ({ title })) },
    'watch/providers': { results: id % 3 === 0 ? {} : { BR: { link: 'https://www.themoviedb.org', flatrate: [{ provider_id: 8, provider_name: 'Netflix' }], rent: [{ provider_id: 2, provider_name: 'Apple TV' }] } } },
  };
}
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Resposta para um endereço do TMDB. Os testes usam esta função sem abrir servidor. */
export function respond(href, authorization = '') {
  const url = new URL(href, 'http://x');
  const path = url.pathname.replace(/^\/3/, '');
  const ok = (body) => ({ status: 200, body });
  if (!/mock/.test(authorization)) return { status: 401, body: { status_code: 7 } };
  if (path === '/configuration') return ok({});
  const q = plain(url.searchParams.get('query') ?? '');
  if (path === '/search/multi') return ok({ results: T.filter((t) => plain([t[2], t[3], ...(ALIASES[t[0]] ?? [])].join('|')).includes(q)).map(summary) });
  if (path === '/search/person') {
    return ok({ results: [...PEOPLE].filter(([, name]) => plain(name).includes(q)).map(([id, name]) => ({ id, name, popularity: 20 })) });
  }
  if (path === '/search/keyword') return ok({ results: KEYWORDS.filter((k) => k.includes(q)).map((name) => ({ id: KEYWORDS.indexOf(name) + 1, name })) });
  const person = /^\/person\/(\d+)\/combined_credits$/.exec(path);
  if (person) {
    const id = Number(person[1]);
    return ok({
      cast: T.filter((t) => X[t[0]]?.[0].some((c) => c[0][0] === id)).map(summary),
      crew: T.filter((t) => t[10][0] === id).map((t) => ({ ...summary(t), job: t[1] === 'tv' ? 'Creator' : 'Director' })),
    });
  }
  const m = /^\/(movie|tv)\/(\d+)(\/recommendations)?$/.exec(path);
  if (m) {
    const t = T.find((x) => x[1] === m[1] && x[0] === Number(m[2]));
    if (!t) return { status: 404, body: {} };
    if (m[3]) return ok({ results: T.filter((x) => x !== t && x[1] === m[1] && x[9].some((g) => t[9].includes(g))).map(summary) });
    return ok(details(t));
  }
  const d = /^\/discover\/(movie|tv)$/.exec(path);
  if (d) {
    if (Number(url.searchParams.get('page') ?? 1) > 1) return ok({ results: [] });
    const crew = Number(url.searchParams.get('with_crew'));
    const kw = (url.searchParams.get('with_keywords') ?? '').split('|').map(Number);
    const has = (t) => details(t).keywords;
    return ok({ results: T.filter((t) => t[1] === d[1] && (crew ? t[10][0] === crew : kw[0] ? (has(t).keywords ?? has(t).results).some((k) => kw.includes(k.id)) : true)).map(summary) });
  }
  return { status: 404, body: {} };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 8790);
  createServer((req, res) => {
    const { status, body } = req.method === 'OPTIONS' ? { status: 200, body: {} } : respond(req.url, req.headers.authorization);
    res.writeHead(status, {
      'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
      'cross-origin-resource-policy': 'cross-origin',
    });
    res.end(JSON.stringify(body));
  }).listen(port, '127.0.0.1', () => console.log(`TMDB de mentira em http://127.0.0.1:${port}/3`));
}
