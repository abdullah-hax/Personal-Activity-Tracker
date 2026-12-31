import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SqlDatabase, SqlTransaction, SqlValue } from './SqlDatabase';

/**
 * node:sqlite adapter used for tests and Node-side verification.
 * All operations are serialized through a queue so an async transaction stays isolated
 * from concurrent callers. Not bundled into the Android app.
 */
export class NodeSqliteDatabase implements SqlDatabase {
  private readonly db: DatabaseSync;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(location = ':memory:') {
    this.db = new DatabaseSync(location);
    this.db.exec('PRAGMA foreign_keys = ON');
  }

  private enqueue<T>(fn: () => Promise<T> | T): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private rawRun(sql: string, params: SqlValue[]) {
    const result = this.db.prepare(sql).run(...(params as SQLInputValue[]));
    return { changes: Number(result.changes) };
  }

  private rawAll<T>(sql: string, params: SqlValue[]): T[] {
    return this.db.prepare(sql).all(...(params as SQLInputValue[])) as T[];
  }

  exec(sql: string): Promise<void> {
    return this.enqueue(() => {
      this.db.exec(sql);
    });
  }

  run(sql: string, params: SqlValue[] = []): Promise<{ changes: number }> {
    return this.enqueue(() => this.rawRun(sql, params));
  }

  all<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    return this.enqueue(() => this.rawAll<T>(sql, params));
  }

  async get<T>(sql: string, params: SqlValue[] = []): Promise<T | undefined> {
    const rows = await this.all<T>(sql, params);
    return rows[0];
  }

  transaction<T>(fn: (tx: SqlTransaction) => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      const tx: SqlTransaction = {
        exec: async (sql) => {
          this.db.exec(sql);
        },
        run: async (sql, params = []) => this.rawRun(sql, params),
        all: async <R>(sql: string, params: SqlValue[] = []) => this.rawAll<R>(sql, params),
        get: async <R>(sql: string, params: SqlValue[] = []) => this.rawAll<R>(sql, params)[0],
      };
      this.db.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(tx);
        this.db.exec('COMMIT');
        return result;
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    });
  }

  async close(): Promise<void> {
    await this.enqueue(() => {
      this.db.close();
    });
  }
}
