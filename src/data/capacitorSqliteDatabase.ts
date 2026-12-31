import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { SqlDatabase, SqlTransaction, SqlValue } from './SqlDatabase';

const DB_NAME = 'personal_activity_tracker';

/**
 * Device adapter over @capacitor-community/sqlite.
 * Schema versioning is owned by our own `runMigrations` (PRAGMA user_version), so the plugin
 * connection is opened at version 0 to avoid its built-in upgrade path.
 */
export class CapacitorSqliteDatabase implements SqlDatabase {
  private readonly sqlite = new SQLiteConnection(CapacitorSQLite);
  private db: SQLiteDBConnection | null = null;

  async open(): Promise<void> {
    if (this.db) return;
    const consistency = await this.sqlite.checkConnectionsConsistency();
    const isConn = await this.sqlite.isConnection(DB_NAME, false);
    const db =
      consistency.result && isConn.result
        ? await this.sqlite.retrieveConnection(DB_NAME, false)
        : await this.sqlite.createConnection(DB_NAME, false, 'no-encryption', 0, false);
    await db.open();
    await db.execute('PRAGMA foreign_keys = ON;');
    this.db = db;
  }

  private require(): SQLiteDBConnection {
    if (!this.db) throw new Error('Database is not open.');
    return this.db;
  }

  async exec(sql: string): Promise<void> {
    await this.require().execute(sql);
  }

  async run(sql: string, params: SqlValue[] = []): Promise<{ changes: number }> {
    const res = await this.require().run(sql, params);
    return { changes: Number(res.changes?.changes ?? 0) };
  }

  async all<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    const res = await this.require().query(sql, params);
    return (res.values ?? []) as T[];
  }

  async get<T>(sql: string, params: SqlValue[] = []): Promise<T | undefined> {
    return (await this.all<T>(sql, params))[0];
  }

  async transaction<T>(fn: (tx: SqlTransaction) => Promise<T>): Promise<T> {
    const db = this.require();
    const tx: SqlTransaction = {
      exec: async (sql) => {
        await db.execute(sql);
      },
      run: async (sql, params = []) => {
        const res = await db.run(sql, params);
        return { changes: Number(res.changes?.changes ?? 0) };
      },
      all: async <R>(sql: string, params: SqlValue[] = []) => ((await db.query(sql, params)).values ?? []) as R[],
      get: async <R>(sql: string, params: SqlValue[] = []) => (((await db.query(sql, params)).values ?? []) as R[])[0],
    };
    await db.beginTransaction();
    try {
      const result = await fn(tx);
      await db.commitTransaction();
      return result;
    } catch (err) {
      await db.rollbackTransaction().catch(() => {});
      throw err;
    }
  }

  async close(): Promise<void> {
    if (!this.db) return;
    await this.db.close();
    await this.sqlite.closeConnection(DB_NAME, false);
    this.db = null;
  }
}
