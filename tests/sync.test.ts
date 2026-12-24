import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import type { DirtyItem } from '../src/core/db/store';
import { syncAll } from '../src/core/sync/engine';
import type { Page, Remote, RemoteLibrary } from '../src/core/sync/remote';
import type { Role, Title } from '../src/core/types';
import { openStore, title } from './helpers';

// Postgres real (WASM) com a migração de produção e RLS ativo. Só auth.uid() é emulado.
const ANA = '00000000-0000-0000-0000-00000000000a';
const BIA = '00000000-0000-0000-0000-00000000000b';
const EVA = '00000000-0000-0000-0000-00000000000e';
let pg: PGlite;

function as<T>(user: string | null, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return pg.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return fn(tx);
  });
}
const rpc = async (user: string, sql: string, args: unknown[]) =>
  as(user, async (tx) => (await tx.query<{ r: string }>(`select ${sql} as r`, args)).rows[0]!.r);

class PgRemote implements Remote {
  offline = false;
  constructor(private user: string) {}
  private run<T>(fn: (tx: Transaction) => Promise<T>) {
    if (this.offline) return Promise.reject(new Error('offline'));
    return as(this.user, fn);
  }
  libraries(): Promise<RemoteLibrary[]> {
    return this.run(async (tx) => (await tx.query<{ id: string; name: string; role: Role }>(
      `select l.id, l.name, m.role from library_members m join libraries l on l.id = m.library_id where m.user_id = $1`, [this.user])).rows);
  }
  push(lib: string, items: DirtyItem[]): Promise<void> {
    return this.run(async (tx) => {
      for (const i of items) await tx.query(
        `insert into library_items (library_id, title_key, title, reel_url, added_at, deleted) values ($1,$2,$3,$4,$5,$6)
         on conflict (library_id, title_key) do update set title = excluded.title, reel_url = excluded.reel_url, added_at = excluded.added_at, deleted = excluded.deleted`,
        [lib, i.title.key, i.title, i.reelUrl, new Date(i.addedAt).toISOString(), i.deleted]);
    });
  }
  pull(lib: string, cursor: string | null): Promise<Page> {
    return this.run(async (tx) => {
      const { rows } = await tx.query<{ title: Title; reel_url: string | null; added_by_name: string | null; added_at: Date; deleted: boolean; updated_at: Date }>(
        `select * from library_items where library_id = $1 and ($2::timestamptz is null or updated_at >= $2) order by updated_at`, [lib, cursor]);
      return {
        items: rows.map((r) => ({ title: r.title, reelUrl: r.reel_url, addedByName: r.added_by_name, addedAt: +r.added_at, deleted: r.deleted })),
        cursor: rows.at(-1)?.updated_at.toISOString() ?? cursor, more: false,
      };
    });
  }
}

before(async () => {
  pg = await PGlite.create();
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${ANA}'), ('${BIA}'), ('${EVA}');`);
  await pg.exec(readFileSync(new URL('../supabase/migrations/0001_cineshelf.sql', import.meta.url), 'utf8'));
  for (const [id, name] of [[ANA, 'Ana'], [BIA, 'Bia'], [EVA, 'Eva']])
    await as(id!, (tx) => tx.query('insert into profiles values ($1, $2)', [id, name]));
});
after(() => pg.close());

test('duas pessoas: convite, sincronização, estado individual, offline e remoção', async () => {
  const lib = await rpc(ANA, 'create_library($1)', ['Nós dois']);
  const code = await rpc(ANA, 'create_invite($1)', [lib]);
  assert.match(code, /^[A-HJ-NP-Z2-9]{10}$/);
  const ana = { store: await openStore(), remote: new PgRemote(ANA) };
  const bia = { store: await openStore(), remote: new PgRemote(BIA) };

  await syncAll(ana.store, ana.remote);
  await ana.store.addItem(lib, title(1, 'A Origem'), { reelUrl: 'https://r/1' });
  await syncAll(ana.store, ana.remote);

  // Antes do convite, Bia não enxerga nada.
  await syncAll(bia.store, bia.remote);
  assert.equal((await bia.store.libraries()).length, 1);
  assert.equal(await rpc(BIA, 'accept_invite($1)', [`${code.slice(0, 5).toLowerCase()}-${code.slice(5)}`]), lib);
  await syncAll(bia.store, bia.remote);
  const [seen] = await bia.store.items(lib);
  assert.deepEqual([seen!.title.title, seen!.addedByName, seen!.reelUrl], ['A Origem', 'Ana', 'https://r/1']);

  // Assistido e nota são individuais.
  await ana.store.setState('movie:1', { watched: true, rating: 5 });
  await syncAll(ana.store, ana.remote);
  await syncAll(bia.store, bia.remote);
  assert.equal((await bia.store.items(lib))[0]!.state.watched, false);

  // Sem conexão a adição fica local e é enviada depois.
  bia.remote.offline = true;
  await bia.store.addItem(lib, title(2, 'Dark', { mediaType: 'tv' }));
  await assert.rejects(syncAll(bia.store, bia.remote), /offline/);
  assert.equal((await bia.store.items(lib)).length, 2);
  bia.remote.offline = false;
  await syncAll(bia.store, bia.remote);
  await syncAll(ana.store, ana.remote);
  const dark = (await ana.store.items(lib)).find((i) => i.title.key === 'tv:2')!;
  assert.equal(dark.addedByName, 'Bia');

  // Mesmo título adicionado pelos dois não duplica.
  await ana.store.addItem(lib, title(3, 'Matrix'));
  await bia.store.addItem(lib, title(3, 'Matrix'));
  await syncAll(ana.store, ana.remote);
  await syncAll(bia.store, bia.remote);
  await syncAll(ana.store, ana.remote);
  assert.equal((await ana.store.items(lib)).filter((i) => i.title.key === 'movie:3').length, 1);

  // Bia remove o item de Ana; some para as duas, sem afetar a estante pessoal.
  await ana.store.addItem('personal', title(1, 'A Origem'));
  await bia.store.removeItem(lib, 'movie:1');
  await syncAll(bia.store, bia.remote);
  await syncAll(ana.store, ana.remote);
  assert.ok(!(await ana.store.items(lib)).some((i) => i.title.key === 'movie:1'));
  assert.equal((await ana.store.items('personal')).length, 1);

  // Removida da biblioteca, Bia perde a cópia local dela.
  await as(ANA, (tx) => tx.query('delete from library_members where library_id = $1 and user_id = $2', [lib, BIA]));
  assert.deepEqual((await syncAll(bia.store, bia.remote)).lost, ['Nós dois']);
  assert.equal((await bia.store.libraries()).length, 1);
});

test('segurança: estranhos, leitores e convites', async () => {
  const lib = await rpc(ANA, 'create_library($1)', ['Privada']);
  const add = (user: string, id = 1) => as(user, (tx) => tx.query(
    `insert into library_items (library_id, title_key, title, added_by, added_by_name) values ($1, $2, $4, $3, 'Falso')`, [lib, `movie:${id}`, BIA, title(id, 'T')]));
  await add(ANA);
  const count = (user: string, table: string) => as(user, async (tx) => (await tx.query(`select 1 from ${table} where library_id = $1`, [lib])).rows.length);

  assert.equal(await count(EVA, 'library_items'), 0);
  assert.equal(await count(EVA, 'library_members'), 0);
  await assert.rejects(add(EVA, 2), /row-level security/);
  await assert.rejects(rpc(EVA, 'create_invite($1)', [lib]), /NOT_ALLOWED/);
  await assert.rejects(as(EVA, (tx) => tx.query(`insert into library_members values ($1, $2, 'owner')`, [lib, EVA])), /permission denied/);
  await assert.rejects(as(ANA, (tx) => tx.query('select * from library_invites')), /permission denied/);
  await assert.rejects(as(null, (tx) => tx.query('select * from library_items')), /permission denied/);
  await assert.rejects(as(null, (tx) => tx.query(`select create_library('x')`)), /permission denied/);

  // Um título incompleto não derruba a sincronização de quem recebe.
  await as(ANA, (tx) => tx.query(`insert into library_items (library_id, title_key, title) values ($1, 'movie:77', '{"key":"movie:77"}')`, [lib]));

  // Autoria não pode ser falsificada.
  const author = await as(ANA, (tx) => tx.query<{ added_by_name: string }>('select added_by_name from library_items where library_id = $1', [lib]));
  assert.equal(author.rows[0]!.added_by_name, 'Ana');

  // Leitor vê, mas não altera nem se promove.
  await rpc(EVA, 'accept_invite($1)', [await rpc(ANA, 'create_invite($1, $2)', [lib, 'viewer'])]);
  assert.equal(await count(EVA, 'library_items'), 2);
  await assert.rejects(add(EVA, 3), /row-level security/);
  const promote = await as(EVA, (tx) => tx.query(`update library_members set role = 'editor' where user_id = $1`, [EVA]));
  assert.equal(promote.affectedRows, 0);
  const store = await openStore();
  await syncAll(store, new PgRemote(EVA));
  assert.deepEqual((await store.items(lib)).map((i) => i.title.key), ['movie:1']);
  await assert.rejects(store.addItem(lib, title(9, 'X')), /só tem permissão para ver/);

  // Convites vencidos e inventados falham.
  await assert.rejects(rpc(BIA, 'accept_invite($1)', ['AAAAABBBBB']), /INVITE_INVALID/);
  const old = await rpc(ANA, 'create_invite($1)', [lib]);
  await pg.query(`update library_invites set expires_at = now() - interval '1 day' where code = $1`, [old]);
  await assert.rejects(rpc(BIA, 'accept_invite($1)', [old]), /INVITE_INVALID/);
});

test('alteração feita durante o envio não se perde', async () => {
  const lib = await rpc(ANA, 'create_library($1)', ['Corrida']);
  const store = await openStore();
  const remote = new PgRemote(ANA);
  await syncAll(store, remote);
  await store.addItem(lib, title(1, 'A'));
  const push = remote.push.bind(remote);
  remote.push = async (id, items) => {
    await push(id, items);
    await store.removeItem(lib, 'movie:1');
  };
  await syncAll(store, remote);
  assert.equal((await store.items(lib)).length, 0);
  assert.equal((await store.dirtyItems(lib)).length, 1);
});
