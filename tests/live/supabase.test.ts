// Teste contra um Supabase de verdade (local ou um projeto de testes).
// SUPABASE_URL=... SUPABASE_KEY=... npm run test:supabase
// Cria duas contas sem e-mail e uma biblioteca, que é excluída no final.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { syncAll } from '../../src/core/sync/engine';
import { SupabaseRemote } from '../../src/core/sync/supabase-remote';
import { openStore, title } from '../helpers';

const { SUPABASE_URL: url, SUPABASE_KEY: key } = process.env;

async function device(name: string) {
  const client = createClient(url!, key!, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInAnonymously();
  if (error) throw error;
  const remote = new SupabaseRemote(client, data.user!.id);
  await remote.saveProfile(name);
  return { client, remote, store: await openStore() };
}
const until = async (check: () => boolean, ms = 15_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) if (check()) return true;
  return false;
};

test('duas contas reais: convite, tempo real, papéis e exclusão', { skip: !url || !key, timeout: 60_000 }, async () => {
  const [ana, bia] = await Promise.all([device('Ana'), device('Bia')]);
  const lib = await ana.remote.createLibrary('Teste CineShelf');
  try {
    await assert.rejects(bia.remote.acceptInvite('AAAAABBBBB'), /Convite inválido/);
    await bia.remote.acceptInvite(await ana.remote.createInvite(lib, 'editor'));
    await syncAll(ana.store, ana.remote);
    await syncAll(bia.store, bia.remote);

    let events = 0;
    const stop = bia.remote.subscribe([lib], () => events++);
    await new Promise((r) => setTimeout(r, 4000)); // a inscrição leva um instante
    await ana.store.addItem(lib, title(27205, 'A Origem'), { reelUrl: 'https://www.instagram.com/reel/x/' });
    await syncAll(ana.store, ana.remote);
    assert.ok(await until(() => events > 0), 'aviso em tempo real não chegou');
    await syncAll(bia.store, bia.remote);
    const [item] = await bia.store.items(lib);
    assert.deepEqual([item!.title.title, item!.addedByName], ['A Origem', 'Ana']);

    await bia.store.removeItem(lib, 'movie:27205');
    await syncAll(bia.store, bia.remote);
    await syncAll(ana.store, ana.remote);
    assert.equal((await ana.store.items(lib)).length, 0);

    await ana.remote.setRole(lib, bia.remote.userId, 'viewer');
    await syncAll(bia.store, bia.remote);
    await assert.rejects(bia.store.addItem(lib, title(1, 'X')), /só tem permissão para ver/);
    assert.deepEqual((await ana.remote.members(lib)).map((m) => [m.name, m.role, m.isMe]), [['Ana', 'owner', true], ['Bia', 'viewer', false]]);
    stop();
  } finally {
    await ana.remote.deleteLibrary(lib);
  }
  assert.deepEqual((await syncAll(bia.store, bia.remote)).lost, ['Teste CineShelf']);
  ana.client.realtime.disconnect();
  bia.client.realtime.disconnect();
});
