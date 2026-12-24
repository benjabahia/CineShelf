import { openDatabaseAsync } from 'expo-sqlite';
import type { Db } from '@/core/db/db';

export async function openAppDatabase(): Promise<Db> {
  const db = await openDatabaseAsync('cineshelf.db');
  await db.execAsync('PRAGMA journal_mode = WAL');
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => (await db.runAsync(sql, params)).changes,
    all: (sql, params = []) => db.getAllAsync(sql, params),
  };
}
