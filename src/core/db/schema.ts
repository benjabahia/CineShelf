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
  `
  ALTER TABLE links ADD COLUMN phase TEXT NOT NULL DEFAULT 'queued';
  ALTER TABLE links ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE links ADD COLUMN next_try_at INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE links ADD COLUMN error TEXT;
  ALTER TABLE links ADD COLUMN methods TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE links ADD COLUMN is_list INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE links ADD COLUMN suggestions TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE links ADD COLUMN media TEXT;
  ALTER TABLE links ADD COLUMN ocr TEXT;
  ALTER TABLE links ADD COLUMN speech TEXT;
  ALTER TABLE links ADD COLUMN library_id TEXT NOT NULL DEFAULT 'personal';
  UPDATE links SET phase = CASE status WHEN 'pending' THEN 'unknown' ELSE 'done' END;
  CREATE TABLE link_titles (
    link_id TEXT NOT NULL REFERENCES links(id) ON DELETE CASCADE,
    title_key TEXT NOT NULL,
    PRIMARY KEY (link_id, title_key)
  );
  CREATE INDEX link_titles_by_title ON link_titles(title_key);
  INSERT INTO link_titles (link_id, title_key) SELECT id, title_key FROM links WHERE title_key IS NOT NULL AND status = 'linked';
  CREATE TABLE corrections (
    id TEXT PRIMARY KEY NOT NULL,
    link_id TEXT NOT NULL,
    text TEXT NOT NULL,
    kind TEXT NOT NULL,
    wrong_key TEXT,
    wrong_title TEXT,
    right_title TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  `,
  `
  ALTER TABLE links ADD COLUMN trace TEXT;
  ALTER TABLE corrections ADD COLUMN detail TEXT;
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
