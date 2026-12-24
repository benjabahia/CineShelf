// Servidor local que imita o TMDB, para desenvolver e testar a interface sem chave.
// Uso: npm run mock  (e, em outro terminal, npm run web:mock)
import { createServer } from 'node:http';

const G = {
  28: 'Ação', 12: 'Aventura', 16: 'Animação', 35: 'Comédia', 80: 'Crime', 18: 'Drama', 14: 'Fantasia',
  9648: 'Mistério', 878: 'Ficção científica', 53: 'Thriller', 10765: 'Sci-Fi & Fantasy',
};
const NOLAN = [525, 'Christopher Nolan'];
const VILL = [137427, 'Denis Villeneuve'];
const TIME = [4379, 'viagem no tempo'];
const MIND = [1523, 'realidade'];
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
  [1396, 'tv', 'Breaking Bad: A Química do Mal', 'Breaking Bad', 2008, 'ztkUQFLlC19CCMYHW9o1zWhJRNq', 'tsRy63Mu5cu8etL1X7ZLyf7UP1M', [5, 62], 8.9, [18, 80], [66633, 'Vince Gilligan'], [], 'Um professor de química com câncer passa a fabricar metanfetamina.'],
  [70523, 'tv', 'Dark', 'Dark', 2017, 'apbrbWs8M9lyOpJYU5WXrpFbk1Z', null, [3, 26], 8.4, [80, 18, 9648, 10765], [1, 'Baran bo Odar'], [TIME], 'O sumiço de duas crianças revela segredos de quatro famílias.'],
  [66732, 'tv', 'Stranger Things', 'Stranger Things', 2016, '49WJfeN0moxb9IPfGn8AIqMGskD', '56v2KjBlU4XaOv9rVYEQypROD7P', [5, 42], 8.6, [10765, 9648], [1179419, 'Matt Duffer'], [], 'Um menino some e uma cidade pequena descobre forças assustadoras.'],
  [100088, 'tv', 'The Last of Us', 'The Last of Us', 2023, 'uKvVjHNqB5VmOrdxqAt2F7J78ED', null, [2, 16], 8.6, [18], [35796, 'Craig Mazin'], [], 'Vinte anos após o fim da civilização, Joel escolta Ellie pelo país.'],
];

const summary = ([id, media, title, original, year, poster, backdrop, , vote, genres]) => ({
  id, media_type: media, genre_ids: genres, vote_average: vote, vote_count: 9000, popularity: vote * 10, overview: '',
  poster_path: poster && `/${poster}.jpg`, backdrop_path: backdrop && `/${backdrop}.jpg`,
  ...(media === 'movie'
    ? { title, original_title: original, release_date: `${year}-05-01` }
    : { name: title, original_name: original, first_air_date: `${year}-05-01` }),
});
function details(t) {
  const [id, media, , , , , , length, , genres, [pid, pname], themes, overview] = t;
  const person = { id: pid, name: pname };
  const keywords = themes.map(([k, name]) => ({ id: k, name }));
  return {
    ...summary(t), overview, genres: genres.map((g) => ({ id: g, name: G[g] })),
    ...(media === 'movie' ? { runtime: length } : { number_of_seasons: length[0], number_of_episodes: length[1], created_by: [person] }),
    credits: { cast: [{ id: id + 1, name: 'Ator de Exemplo', character: 'Protagonista' }, { id: id + 2, name: 'Atriz de Exemplo', character: 'Antagonista' }], crew: media === 'movie' ? [{ ...person, job: 'Director' }] : [] },
    keywords: media === 'movie' ? { keywords } : { results: keywords },
    images: { posters: [] },
    'watch/providers': { results: id % 3 === 0 ? {} : { BR: { link: 'https://www.themoviedb.org', flatrate: [{ provider_id: 8, provider_name: 'Netflix' }], rent: [{ provider_id: 2, provider_name: 'Apple TV' }] } } },
  };
}
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const port = Number(process.env.PORT ?? 8790);
createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace(/^\/3/, '');
  const send = (status, body) => {
    res.writeHead(status, {
      'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
      'cross-origin-resource-policy': 'cross-origin',
    });
    res.end(JSON.stringify(body));
  };
  if (req.method === 'OPTIONS') return send(200, {});
  if (!/mock/.test(req.headers.authorization ?? '')) return send(401, { status_code: 7 });
  if (path === '/configuration') return send(200, {});
  if (path === '/search/multi') {
    const q = plain(url.searchParams.get('query') ?? '');
    return send(200, { results: T.filter((t) => plain(`${t[2]} ${t[3]}`).includes(q)).map(summary) });
  }
  const m = /^\/(movie|tv)\/(\d+)(\/recommendations)?$/.exec(path);
  if (m) {
    const t = T.find((x) => x[1] === m[1] && x[0] === Number(m[2]));
    if (!t) return send(404, {});
    if (m[3]) return send(200, { results: T.filter((x) => x !== t && x[1] === m[1] && x[9].some((g) => t[9].includes(g))).map(summary) });
    return send(200, details(t));
  }
  const d = /^\/discover\/(movie|tv)$/.exec(path);
  if (d) {
    const crew = Number(url.searchParams.get('with_crew'));
    const kw = (url.searchParams.get('with_keywords') ?? '').split('|').map(Number);
    return send(200, { results: T.filter((t) => t[1] === d[1] && (crew ? t[10][0] === crew : kw[0] ? t[11].some(([k]) => kw.includes(k)) : true)).map(summary) });
  }
  send(404, {});
}).listen(port, '127.0.0.1', () => console.log(`TMDB de mentira em http://127.0.0.1:${port}/3`));
