import type { Db } from './db';

/** Cada entrada leva o banco da versão N para N+1. Nunca edite uma entrada já lançada. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE titles (
    key TEXT PRIMARY KEY NOT NULL,
    data TEXT NOT NULL,
    refreshed_at INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE libraries (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    shared INTEGER NOT NULL DEFAULT 0,
    cursor TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE items (
    library_id TEXT NOT NULL REFERENCES libraries(id) ON DELETE CASCADE,
    title_key TEXT NOT NULL REFERENCES titles(key),
    added_at INTEGER NOT NULL,
    added_by_name TEXT,
    reel_url TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    dirty INTEGER NOT NULL DEFAULT 0,
    rev INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (library_id, title_key)
  );
  CREATE TABLE states (
    title_key TEXT PRIMARY KEY NOT NULL,
    watched INTEGER NOT NULL DEFAULT 0,
    watched_at INTEGER,
    favorite INTEGER NOT NULL DEFAULT 0,
    rating INTEGER
  );
  CREATE TABLE links (
    id TEXT PRIMARY KEY NOT NULL,
    url TEXT,
    text TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL,
    title_key TEXT,
    received_at INTEGER NOT NULL
  );
  CREATE INDEX links_by_title ON links(title_key);
  CREATE INDEX links_by_url ON links(url);
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  INSERT INTO libraries (id, name, role, shared, created_at) VALUES ('personal', 'Minha estante', 'owner', 0, 0);
  `,
];

export async function migrate(db: Db): Promise<void> {
  await db.exec('PRAGMA foreign_keys = ON');
  const [row] = await db.all<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.exec('BEGIN');
    try {
      await db.exec(MIGRATIONS[version]!);
      await db.exec(`PRAGMA user_version = ${version + 1}`);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
  }
}
