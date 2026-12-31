import { MIGRATIONS } from './schema';
import type { SqlDatabase } from './SqlDatabase';

/**
 * Applies pending migrations one at a time, each in its own transaction, tracked by PRAGMA user_version.
 * On failure the database is left at its previous version and the error is surfaced — never reset.
 */
export async function runMigrations(db: SqlDatabase): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) {
    throw new Error(`Database schema version ${current} is newer than this app supports (${MIGRATIONS.length}).`);
  }
  for (let v = current + 1; v <= MIGRATIONS.length; v++) {
    try {
      await db.transaction(async (tx) => {
        await tx.exec(MIGRATIONS[v - 1]);
        await tx.run(`PRAGMA user_version = ${v}`);
      });
    } catch (err) {
      throw new Error(`Database migration to version ${v} failed: ${(err as Error).message}`);
    }
  }
  return MIGRATIONS.length;
}
