import { AppService } from '../../src/application/AppService';
import { NodeSqliteDatabase } from '../../src/data/nodeSqliteDatabase';
import { runMigrations } from '../../src/data/migrate';
import { Repository } from '../../src/data/repository';

export async function createTestApp(startDate = '2025-01-10', todayRef = { value: startDate }) {
  const db = new NodeSqliteDatabase(':memory:');
  await runMigrations(db);
  const repo = new Repository(db);
  const clock = () => {
    const [y, m, d] = todayRef.value.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  };
  const app = new AppService(repo, clock);
  await app.initialize();
  return { db, repo, app, todayRef };
}
