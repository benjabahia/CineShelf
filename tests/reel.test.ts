import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ATTEMPTS } from '../src/core/identify/queue';
import { canonicalUrl } from '../src/core/share/parse-share';
import { DOWNLOAD_PREFIX, parseReelPage, reelCode, ReelError, type ReelPage, type ReelReader } from '../src/core/share/reel-page';
import type { SharedMedia } from '../src/core/types';
import { REEL, setup } from './queue-setup';

const VIDEO_URL = 'https://scontent.cdninstagram.com/v/a.mp4?x=1';
const page = (media: unknown) => `<html><script>{"contextJSON":${JSON.stringify(JSON.stringify({ gql_data: { shortcode_media: media } }))}}</script></html>`;
const caption = (text: string) => ({ edge_media_to_caption: { edges: [{ node: { text } }] } });

test('página do Reel: legenda, vídeo e duração', () => {
  assert.deepEqual(parseReelPage(page({ ...caption('Filme "Duna" 🎬\nassista'), video_url: VIDEO_URL, owner: { username: 'perfil' }, video_duration: 41.5 })), {
    caption: 'Filme "Duna" 🎬\nassista',
    videoUrl: VIDEO_URL,
    imageUrl: null,
    isVideo: true,
    seconds: 41.5,
    author: 'perfil',
  });
});

test('página do Reel: carrossel usa o primeiro vídeo; vídeo de outro site é recusado', () => {
  const children = { edge_sidecar_to_children: { edges: [{ node: {} }, { node: { video_url: VIDEO_URL } }] } };
  assert.equal(parseReelPage(page({ ...caption('x'), ...children }))?.videoUrl, VIDEO_URL);
  assert.equal(parseReelPage(page({ ...caption('x'), video_url: 'https://cdninstagram.com.exemplo.net/a.mp4' }))?.videoUrl, null);
});

test('página do Reel: foto, login exigido e página mudada', () => {
  const photo =
    '<img class="EmbeddedMediaImage" alt="x" src="https://scontent.cdninstagram.com/a.jpg?a=1&amp;b=2" /><div class="Caption"><a class="CaptionUsername" href="#">perfil</a><br /><br />Filme: Duna &amp; mais&#33;<div class="CaptionComments">ver</div></div>';
  assert.deepEqual(parseReelPage(photo), {
    caption: 'Filme: Duna & mais!',
    videoUrl: null,
    imageUrl: 'https://scontent.cdninstagram.com/a.jpg?a=1&b=2',
    isVideo: false,
    seconds: null,
  });
  assert.equal(parseReelPage('<html>Entrar no Instagram</html>'), null);
  assert.equal(parseReelPage('{"contextJSON":"{quebrado"}'), null);
  assert.equal(parseReelPage(page(null)), null);
});

test('código do Reel; link de compartilhamento precisa ser aberto antes', () => {
  assert.equal(reelCode('https://www.instagram.com/perfil/reel/DhL16dDTzEQ/?igsh=1'), 'DhL16dDTzEQ');
  assert.equal(reelCode('https://www.instagram.com/share/reel/BAabc123/'), null);
  assert.equal(canonicalUrl('https://www.instagram.com/share/reel/BAabc123?igsh=1'), 'https://www.instagram.com/share/reel/BAabc123/');
});

const FILE: SharedMedia = { uri: `${DOWNLOAD_PREFIX}1.mp4`, kind: 'video' };
const reader = (result: ReelPage | null) => {
  const calls: string[] = [];
  const reel: ReelReader = {
    open: async (url) => (calls.push(url), result),
    download: async () => (calls.push('vídeo'), FILE),
  };
  return { reel, calls };
};
const only = (text: string, videoUrl: string | null = VIDEO_URL): ReelPage => ({ caption: text, videoUrl, imageUrl: 'https://scontent.cdninstagram.com/capa.jpg', isVideo: true, seconds: 40 });

test('só o link: a legenda basta e o vídeo nem é baixado', async () => {
  const { reel, calls } = reader(only('Filme: A Origem'));
  const { s, queue } = await setup({ reel });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.status, link.titleKeys, link.methods, link.text], ['linked', ['movie:27205'], ['caption'], 'Filme: A Origem']);
  assert.deepEqual(calls, [REEL]);
});

test('só o link: legenda vaga, então tela e áudio decidem e o vídeo é apagado', async () => {
  const { reel } = reader(only('Olha isso 😱'));
  const ready = { model: false };
  const media = {
    ocr: async () => '',
    speech: async () => (ready.model ? 'Eu estou falando do filme A Origem.' : null),
    speechReady: () => ready.model,
    prepareSpeech: async () => void (ready.model = true),
  };
  const discarded: string[] = [];
  const { s, queue, phases } = await setup({ reel, media: { ...media, discard: async (m) => void discarded.push(m.uri) } });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.status, link.titleKeys, link.media], ['linked', ['movie:27205'], null]);
  assert.deepEqual(discarded, [FILE.uri]);
  assert.deepEqual(phases.filter((p) => ['reel', 'video', 'ocr', 'model', 'speech'].includes(p)), ['reel', 'video', 'ocr', 'model', 'speech']);
});

/** Frases de um Reel real: o filme da comparação aparece na tela várias vezes; a recomendação só é dita no fim. */
const COMPARED = {
  ocr: 'A Netflix lançou o seu\nmais novo suspense\nMelhor filme de 2026\nGostei bem parecido com O\nContratempo...mt bom\n"Gostei. Bem parecido\ncom Um Contratempo"\nSim, ele é do mesmo\ndiretor de "Um Contratempo"\ntem o Mário Casas\nmas não tá no meu Top 10',
  speech: 'Gostei bem parecido com um contra tempo. Sim, ele é do mesmo diretor de um contra tempo. Tem um Mario Casas. Eu gostei, mas não está no meu top 10 melhores filmes de 2016. Se vocês quiserem ver esse top 10, me sigam. E se você gostou de um contra tempo, ele tem sim a mesma pegada. Ele se chama em nome do outro, está disponível na Netflix.',
};
test('filme citado como comparação não toma o lugar do recomendado', async () => {
  const { reel } = reader(only('O mais novo sucesso da Netflix\n\n#netflix #filmes'));
  const { s, queue } = await setup({ reel, media: { ocr: async () => COMPARED.ocr, speech: async () => COMPARED.speech, discard: async () => undefined } });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.status, link.titleKeys], ['linked', ['movie:1623160']]);
});

test('só a comparação foi lida: pergunta em vez de salvar o filme errado', async () => {
  const { reel } = reader(only('O mais novo sucesso da Netflix'));
  const { s, queue } = await setup({ reel, media: { ocr: async () => COMPARED.ocr, speech: async () => null, discard: async () => undefined } });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.status, link.titleKeys], ['pending', []]);
  assert.ok(link.suggestions.every((x) => x.incidental || x.title.tmdbId !== 411088));
});

test('lista: continua procurando até achar o total anunciado; vídeo apagado mesmo em revisão', async () => {
  const { reel } = reader(only('3 filmes imperdíveis'));
  const discarded: string[] = [];
  const media = {
    ocr: async () => '3 FILMES IMPERDÍVEIS\n1. A Origem\n2. Interestelar (Netflix)',
    speech: async () => 'E em primeiro lugar eu vou colocar A Chegada.',
    discard: async (m: SharedMedia) => void discarded.push(m.uri),
  };
  const { s, queue } = await setup({ reel, media });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.deepEqual([link.phase, link.isList, link.media], ['review', true, null]);
  assert.deepEqual(link.suggestions.filter((x) => !x.incidental && x.level !== 'low').map((x) => x.title.tmdbId).sort(), [157336, 27205, 329865].sort());
  assert.deepEqual(discarded, [FILE.uri]);
});

test('vídeo que o Instagram não libera: lê a capa e, sem título, explica o motivo', async () => {
  const cover: SharedMedia = { uri: `${DOWNLOAD_PREFIX}1.jpg`, kind: 'image' };
  for (const [text, phase] of [['A ORIGEM', 'review'], ['', 'unknown']] as const) {
    const discarded: string[] = [];
    const media = { ocr: async () => text, speech: async () => assert.fail('capa não tem som'), discard: async (m: SharedMedia) => void discarded.push(m.uri) };
    const { s, queue } = await setup({ reel: { open: async () => only('Olha isso', null), download: async () => cover }, media });
    await s.recordLink({ id: 'a', url: REEL, text: '' });
    await queue.run();
    const link = (await s.link('a'))!;
    assert.deepEqual([link.phase, link.media, link.speech], [phase, null, null]);
    if (phase === 'unknown') assert.match(link.error ?? '', /só libera o vídeo/);
    assert.deepEqual(discarded, [cover.uri]);
  }
});

test('Reel fechado: avisa o motivo e não insiste', async () => {
  const { reel, calls } = reader(null);
  const { s, queue } = await setup({ reel });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  await queue.run();
  const link = (await s.link('a'))!;
  assert.equal(link.phase, 'unknown');
  assert.match(link.error ?? '', /login/);
  assert.deepEqual(calls, [REEL]);
});

test('Instagram limitou os acessos: espera e desiste após o limite', async () => {
  let opened = 0;
  const reel: ReelReader = { open: async () => (opened++, Promise.reject(new ReelError('busy', 'limitado'))), download: async () => null };
  const { s, queue, advance } = await setup({ reel });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  for (let i = 0; i < MAX_ATTEMPTS + 2; i++) {
    await queue.run();
    advance(400_000);
  }
  queue.stop();
  assert.deepEqual([opened, (await s.link('a'))!.phase], [MAX_ATTEMPTS, 'failed']);
});

test('modelo de voz não baixou: tenta de novo e, no fim, segue sem áudio', async () => {
  const { reel } = reader(only('Olha isso'));
  let tries = 0;
  const media = { ocr: async () => '', speech: async () => null, discard: async () => undefined, speechReady: () => false, prepareSpeech: async () => (tries++, Promise.reject(new Error('cortado'))) };
  const { s, queue, advance } = await setup({ reel, media });
  await s.recordLink({ id: 'a', url: REEL, text: '' });
  for (let i = 0; i < MAX_ATTEMPTS + 1; i++) {
    await queue.run();
    advance(400_000);
  }
  queue.stop();
  assert.deepEqual([tries, (await s.link('a'))!.phase], [MAX_ATTEMPTS, 'unknown']);
});
