export type SqlValue = string | number | null;

/** Contrato mínimo de SQLite: expo-sqlite no app, node:sqlite nos testes. */
export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<number>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
}

const tails = new WeakMap<Db, Promise<unknown>>();

/** Transações serializadas por conexão: SQLite não aceita BEGIN aninhado. */
export function transaction<T>(db: Db, fn: () => Promise<T>): Promise<T> {
  const previous = tails.get(db) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      await db.exec('BEGIN');
      try {
        const result = await fn();
        await db.exec('COMMIT');
        return result;
      } catch (error) {
        await db.exec('ROLLBACK');
        throw error;
      }
    });
  tails.set(db, next);
  return next;
}
