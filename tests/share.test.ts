import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractTitles } from '../src/core/share/extract-titles';
import { identify } from '../src/core/share/identify';
import { canonicalUrl, isInstagram, parseShare } from '../src/core/share/parse-share';
import type { TitleSummary } from '../src/core/types';
import { summary } from './helpers';

test('normaliza links do Instagram para um endereço único', () => {
  const want = 'https://www.instagram.com/reel/DAbc_1-2/';
  for (const u of [
    'https://www.instagram.com/reel/DAbc_1-2/?igsh=MTIz==',
    'https://instagram.com/reels/DAbc_1-2',
    'http://www.instagram.com/usuario/reel/DAbc_1-2/?utm_source=x',
    'https://m.instagram.com/reel/DAbc_1-2/).',
  ]) assert.equal(canonicalUrl(u), want);
  assert.equal(canonicalUrl('https://youtu.be/abc?si=1&t=9'), 'https://youtu.be/abc?t=9');
  assert.equal(canonicalUrl('nada'), null);
  assert.ok(!isInstagram(canonicalUrl('https://instagram.com.golpe.io/reel/x')));
});

test('separa link e texto do compartilhamento', () => {
  assert.deepEqual(parseShare({ id: '1', text: 'Veja isso: https://www.instagram.com/reel/abc/?igsh=1' }), {
    id: '1', url: 'https://www.instagram.com/reel/abc/', text: 'Veja isso:',
  });
  assert.deepEqual(parseShare({ id: '2', url: 'https://www.instagram.com/reel/abc/', text: null }), {
    id: '2', url: 'https://www.instagram.com/reel/abc/', text: '',
  });
  assert.equal(parseShare({ id: '3', text: 'só texto' }).url, null);
});

const first = (t: string) => extractTitles(t)[0];

test('encontra títulos nos formatos comuns de legenda', () => {
  assert.equal(first('Que final! 🤯\nFilme: Ilha do Medo\nDisponível na Netflix')!.text, 'Ilha do Medo');
  assert.deepEqual(first('Interestelar (2014) é uma obra-prima'), { text: 'Interestelar', year: 2014, mediaType: null, strength: first('Interestelar (2014) é uma obra-prima')!.strength });
  assert.equal(first('Assistam “Tudo em Todo o Lugar ao Mesmo Tempo” hoje')!.text, 'Tudo em Todo o Lugar ao Mesmo Tempo');
  assert.equal(first('🎬 O Poço\n#filmes #netflix')!.text, 'O Poço');
  const serie = first('Nome da série: Dark')!;
  assert.deepEqual([serie.text, serie.mediaType], ['Dark', 'tv']);
  assert.equal(first('cena incrível demais pra ficar sem ver hoje de noite com amigos #OSextoSentido #filmes')!.text, 'O Sexto Sentido');
  assert.equal(first('Filme: 1917')!.text, '1917');
});

test('reconhece listas com vários títulos', () => {
  const t = extractTitles('3 filmes que explodem a mente:\n1. A Origem (2010)\n2. Amnésia (2000)\n3. O Predestinado (2014)');
  assert.deepEqual(t.slice(0, 3).map((c) => c.text).sort(), ['A Origem', 'Amnésia', 'O Predestinado']);
});

test('ignora ruído e hashtags genéricas', () => {
  assert.deepEqual(extractTitles(''), []);
  assert.deepEqual(extractTitles('Siga para mais dicas! #filmes #series #netflix #fyp'), []);
});

const db: TitleSummary[] = [
  summary(1, 'A Origem', { originalTitle: 'Inception', year: 2010, popularity: 80 }),
  summary(2, 'Origem', { year: 2019, voteCount: 5 }),
  summary(3, 'Duna', { originalTitle: 'Dune', year: 1984, popularity: 20 }),
  summary(4, 'Duna', { originalTitle: 'Dune', year: 2021, popularity: 90 }),
  summary(5, 'Amnésia', { originalTitle: 'Memento', year: 2000 }),
];
const search = { search: async (q: string) => db.filter((t) => `${t.title} ${t.originalTitle}`.toLowerCase().includes(q.toLowerCase())) };

test('certeza só quando não há dúvida', async () => {
  assert.equal((await identify('Filme: A Origem', search)).certain?.tmdbId, 1);
  assert.equal((await identify('Filme: Inception', search)).certain?.tmdbId, 1);
  const duna = await identify('Filme: Duna', search);
  assert.equal(duna.certain, null, 'refilmagens pedem confirmação');
  assert.deepEqual(duna.matches.map((m) => m.title.tmdbId), [4, 3]);
  assert.equal((await identify('Filme: Duna (2021)', search)).certain?.tmdbId, 4);
  const list = await identify('1. A Origem (2010)\n2. Amnésia (2000)', search);
  assert.equal(list.certain, null, 'listas pedem escolha');
  assert.equal(list.matches.length >= 2, true);
});

test('sem texto não consulta nada e cai na busca manual', async () => {
  const r = await identify('', { search: async () => assert.fail('não deveria buscar') });
  assert.deepEqual(r, { certain: null, matches: [], suggestedQuery: '' });
});
