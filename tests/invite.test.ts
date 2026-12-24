import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildInviteLink, inviteMessage, isServer, parseInvite } from '../src/core/sync/invite';

const server = { url: 'https://abc.supabase.co', key: 'sb_publishable_1234567890abcdef' };
const invite = { code: 'ABCDE23456', server };

test('convite sobrevive a mensagem inteira, link e código', () => {
  assert.deepEqual(parseInvite(inviteMessage('Nós dois', invite)), invite);
  assert.deepEqual(parseInvite(buildInviteLink(invite)), invite);
  assert.deepEqual(parseInvite(' abcde-23456 '), { code: 'ABCDE23456', server: null });
  assert.deepEqual(parseInvite('Oi!\nCódigo: ABCDE-23456\nBeijo'), { code: 'ABCDE23456', server: null });
});

test('recusa entradas sem convite e servidores inseguros', () => {
  for (const s of ['', 'oi tudo bem?', 'recomendação incrível', 'cineshelf://convite?c=curto']) assert.equal(parseInvite(s), null);
  assert.equal(isServer('http://mal.com', server.key), false);
  assert.equal(isServer(server.url, 'sb_secret_1234567890abcdefgh'), false);
  assert.equal(parseInvite(buildInviteLink({ code: 'ABCDE23456', server: { url: 'http://mal.com', key: server.key } }))!.server, null);
});
