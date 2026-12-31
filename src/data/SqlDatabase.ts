export type SqlValue = string | number | null;

/**
 * Thin async port over a local SQLite engine.
 * - Device: Capacitor SQLite adapter
 * - Tests: Node's built-in node:sqlite adapter
 * Repositories and migrations use only this interface.
 */
export interface SqlDatabase {
  /** Runs a multi-statement SQL script with no parameters. */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | undefined>;
  /**
   * Runs fn inside a single transaction. Commits if fn resolves, rolls back if it throws.
   * The transaction handle offers the same run/all/get methods without re-entering the queue.
   */
  transaction<T>(fn: (tx: SqlTransaction) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface SqlTransaction {
  /** Multi-statement script, executed inside the transaction. */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | undefined>;
}
