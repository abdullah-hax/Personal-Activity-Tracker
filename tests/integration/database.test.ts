// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../../src/data/schema';
import { runMigrations } from '../../src/data/migrate';
import { NodeSqliteDatabase } from '../../src/data/nodeSqliteDatabase';
import { createTestApp } from './harness';

let open: NodeSqliteDatabase[] = [];
afterEach(async () => {
  for (const db of open) await db.close().catch(() => {});
  open = [];
});

describe('schema, migrations and constraints (DB-*)', () => {
  it('DB-07: first launch initializes schema once', async () => {
    const db = new NodeSqliteDatabase(':memory:');
    open.push(db);
    await runMigrations(db);
    expect((await db.get<{ user_version: number }>('PRAGMA user_version'))?.user_version).toBe(SCHEMA_VERSION);
    await runMigrations(db); // idempotent
    expect((await db.get<{ user_version: number }>('PRAGMA user_version'))?.user_version).toBe(SCHEMA_VERSION);
  });

  it('DB-08: migration on an existing database preserves data', async () => {
    const db = new NodeSqliteDatabase(':memory:');
    open.push(db);
    await runMigrations(db);
    await db.run("INSERT INTO app_meta (key, value) VALUES ('app_start_date', '2025-01-01')");
    await runMigrations(db);
    expect(await db.get("SELECT value FROM app_meta WHERE key = 'app_start_date'")).toEqual({ value: '2025-01-01' });
  });

  it('fails visibly on a failed migration and rolls back, never resets', async () => {
    const db = new NodeSqliteDatabase(':memory:');
    open.push(db);
    await db.exec('CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)'); // partial leftover
    await expect(runMigrations(db)).rejects.toThrow(/migration/i);
    expect((await db.get<{ user_version: number }>('PRAGMA user_version'))?.user_version).toBe(0);
  });

  it('DB-01: duplicate task/date activity is prevented', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    open.push(db);
    const task = await app.createTask('regular', null, 'Exercise');
    await app.setRegularActivity(task.id, '2025-01-10', true);
    await app.setRegularActivity(task.id, '2025-01-10', true);
    expect(await db.all('SELECT * FROM activity WHERE task_id = ?', [task.id])).toHaveLength(1);
    await expect(
      db.run("INSERT INTO activity (task_id, activity_date, created_at) VALUES (?, '2025-01-10', 'x')", [task.id]),
    ).rejects.toThrow();
  });

  it('DB-02: database rejects activity for a one-time task', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    open.push(db);
    const task = await app.createTask('one_time', null, 'Book hotel');
    await expect(
      db.run("INSERT INTO activity (task_id, activity_date, created_at) VALUES (?, '2025-01-10', 'x')", [task.id]),
    ).rejects.toThrow();
  });

  it('DB-03: database rejects activity before creation date', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    open.push(db);
    const task = await app.createTask('regular', null, 'Exercise');
    await expect(
      db.run("INSERT INTO activity (task_id, activity_date, created_at) VALUES (?, '2025-01-09', 'x')", [task.id]),
    ).rejects.toThrow();
  });

  it('schema rejects invalid calendar dates and Regular completed_on', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    open.push(db);
    const task = await app.createTask('regular', null, 'Exercise');
    await expect(
      db.run("INSERT INTO activity (task_id, activity_date, created_at) VALUES (?, '2025-02-30', 'x')", [task.id]),
    ).rejects.toThrow();
    await expect(db.run("UPDATE tasks SET completed_on = '2025-01-10' WHERE id = ?", [task.id])).rejects.toThrow();
  });

  it('DB-04: renaming a task keeps foreign-key links and activity intact', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    open.push(db);
    const task = await app.createTask('regular', null, 'Exercise');
    await app.setRegularActivity(task.id, '2025-01-10', true);
    await app.renameTask(task.id, 'Workout');
    expect(task.id).toBe((await db.get<{ id: string }>('SELECT id FROM tasks WHERE name = ?', ['Workout']))?.id);
    expect(await db.all('SELECT * FROM activity WHERE task_id = ?', [task.id])).toHaveLength(1);
  });

  it('DB-05: data persists after app restart (reopen same database file)', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'pat-'));
    const file = join(dir, 'test.db');
    try {
      const db1 = new NodeSqliteDatabase(file);
      await runMigrations(db1);
      const { AppService } = await import('../../src/application/AppService');
      const { Repository } = await import('../../src/data/repository');
      const clock = () => new Date(2025, 0, 10, 12);
      const app1 = new AppService(new Repository(db1), clock);
      await app1.initialize();
      const c = await app1.createCategory('regular', 'Health');
      const t = await app1.createTask('regular', c.id, 'Exercise');
      const o = await app1.createTask('one_time', null, 'Trip');
      await app1.setRegularActivity(t.id, '2025-01-10', true);
      await app1.setOneTimeCompleted(o.id, true);
      await db1.close();

      const db2 = new NodeSqliteDatabase(file);
      const app2 = new AppService(new Repository(db2), clock);
      await runMigrations(db2);
      const state = await app2.getState();
      expect(state.categories.map((x) => x.name)).toEqual(['Health']);
      expect(state.activity).toHaveLength(1);
      expect(state.tasks.find((x) => x.id === o.id)?.completedOn).toBe('2025-01-10');
      await db2.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('DB-06: a failed write surfaces an error and changes nothing (transaction rollback)', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    open.push(db);
    const before = await app.getState();
    await expect(
      db.transaction(async (tx) => {
        await tx.run("INSERT INTO app_meta (key, value) VALUES ('tmp', '1')");
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.get("SELECT * FROM app_meta WHERE key = 'tmp'")).toBeUndefined();
    expect((await app.getState()).tasks).toHaveLength(before.tasks.length);
  });
});
