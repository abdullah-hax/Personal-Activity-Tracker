// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createTestApp } from './harness';
import { AppError } from '../../src/domain/errors';

describe('categories and tasks (CAT-*)', () => {
  it('CAT-03/04/05: categories are separate per section; same name allowed across sections', async () => {
    const { app } = await createTestApp();
    const reg = await app.createCategory('regular', 'Health');
    const once = await app.createCategory('one_time', 'Health');
    const state = await app.getState();
    expect(state.categories).toHaveLength(2);
    expect(reg.sectionKind).toBe('regular');
    expect(once.sectionKind).toBe('one_time');
  });

  it('CAT-06/07: duplicate (case-insensitive) and blank category names are rejected', async () => {
    const { app } = await createTestApp();
    await app.createCategory('regular', 'Health');
    await expect(app.createCategory('regular', '  health ')).rejects.toMatchObject({ code: 'DUPLICATE_CATEGORY_NAME' });
    await expect(app.createCategory('regular', '   ')).rejects.toMatchObject({ code: 'BLANK_NAME' });
  });

  it('CAT-08/09/13: task without category uses its own section No Category; category must match section', async () => {
    const { app } = await createTestApp();
    const t = await app.createTask('regular', null, 'Read');
    expect(t.categoryId).toBeNull();
    const cat = await app.createCategory('one_time', 'Travel');
    await expect(app.createTask('regular', cat.id, 'Book')).rejects.toMatchObject({ code: 'CROSS_SECTION' });
  });

  it('CAT-10: category with tasks cannot be deleted', async () => {
    const { app } = await createTestApp();
    const c = await app.createCategory('regular', 'Health');
    await app.createTask('regular', c.id, 'Exercise');
    await expect(app.deleteCategory(c.id)).rejects.toMatchObject({ code: 'CATEGORY_HAS_TASKS' });
    expect((await app.getState()).categories).toHaveLength(1);
  });

  it('CAT-11: rename category keeps tasks; CAT-12: rename task keeps identity', async () => {
    const { app } = await createTestApp();
    const c = await app.createCategory('regular', 'Health');
    const t = await app.createTask('regular', c.id, 'Exercise');
    await app.renameCategory(c.id, 'Fitness');
    await app.renameTask(t.id, 'Workout');
    const s = await app.getState();
    expect(s.categories[0].name).toBe('Fitness');
    expect(s.tasks[0]).toMatchObject({ id: t.id, name: 'Workout', categoryId: c.id });
  });

  it('CAT-14: duplicate task name in same group (any case) rejected; allowed in another category', async () => {
    const { app } = await createTestApp();
    const c = await app.createCategory('regular', 'Health');
    await app.createTask('regular', null, 'Read');
    await expect(app.createTask('regular', null, 'READ')).rejects.toMatchObject({ code: 'DUPLICATE_TASK_NAME' });
    await expect(app.createTask('regular', null, '  ')).rejects.toMatchObject({ code: 'BLANK_NAME' });
    await expect(app.createTask('regular', null, ' read ')).rejects.toMatchObject({ code: 'DUPLICATE_TASK_NAME' });
    await expect(app.createTask('regular', c.id, 'Read')).resolves.toBeTruthy();
  });

  it('CAT-15/16/17/18: delete removes history; move keeps history; move clash rejected', async () => {
    const { app } = await createTestApp();
    const c = await app.createCategory('regular', 'Health');
    const t = await app.createTask('regular', null, 'Read');
    await app.setRegularActivity(t.id, '2025-01-10', true);
    await app.moveTask(t.id, c.id);
    let s = await app.getState();
    expect(s.tasks[0].categoryId).toBe(c.id);
    expect(s.activity).toHaveLength(1);
    await app.createTask('regular', null, 'Read');
    await expect(app.moveTask(t.id, null)).rejects.toMatchObject({ code: 'DUPLICATE_TASK_NAME' });
    await app.deleteTask(t.id);
    s = await app.getState();
    expect(s.tasks.find((x) => x.id === t.id)).toBeUndefined();
    expect(s.activity.filter((a) => a.taskId === t.id)).toHaveLength(0);
  });
});

describe('regular daily activity and one-time tasks', () => {
  it('REG-02/03/04/05: check, repeated check, uncheck, independent tasks', async () => {
    const { app, todayRef } = await createTestApp('2025-01-10');
    const a = await app.createTask('regular', null, 'A');
    const b = await app.createTask('regular', null, 'B');
    await app.setRegularActivity(a.id, '2025-01-10', true);
    await app.setRegularActivity(a.id, '2025-01-10', true);
    expect((await app.getState()).activity).toHaveLength(1);
    await app.setRegularActivity(b.id, '2025-01-10', true);
    expect((await app.getState()).activity).toHaveLength(2);
    await app.setRegularActivity(a.id, '2025-01-10', false);
    expect((await app.getState()).activity.map((x) => x.taskId)).toEqual([b.id]);
    // activity before creation and in the future rejected
    todayRef.value = '2025-01-10';
    await expect(app.setRegularActivity(a.id, '2025-01-09', true)).rejects.toMatchObject({ code: 'DATE_BEFORE_CREATION' });
    await expect(app.setRegularActivity(a.id, '2025-01-11', true)).rejects.toMatchObject({ code: 'FUTURE_DATE' });
    await expect(app.setOneTimeCompleted(a.id, true)).rejects.toMatchObject({ code: 'NOT_ONE_TIME_TASK' });
  });

  it('REG-06/10: crossing midnight shows a new day and keeps prior activity', async () => {
    const { app, todayRef } = await createTestApp('2025-01-10');
    const a = await app.createTask('regular', null, 'A');
    await app.setRegularActivity(a.id, '2025-01-10', true);
    todayRef.value = '2025-01-11';
    const s = await app.getState();
    expect(s.today).toBe('2025-01-11');
    expect(s.activity).toEqual([expect.objectContaining({ taskId: a.id, activityDate: '2025-01-10' })]);
  });

  it('ONCE-02/07: one-time completion is reversible and never gets activity rows', async () => {
    const { app, todayRef } = await createTestApp('2025-01-10');
    const o = await app.createTask('one_time', null, 'Trip');
    await app.setOneTimeCompleted(o.id, true);
    expect((await app.getState()).tasks.find((t) => t.id === o.id)?.completedOn).toBe('2025-01-10');
    await app.setOneTimeCompleted(o.id, false);
    expect((await app.getState()).tasks.find((t) => t.id === o.id)?.completedOn).toBeNull();
    await expect(app.setRegularActivity(o.id, '2025-01-10', true)).rejects.toThrow(AppError);
    todayRef.value = '2025-01-12';
    await expect(app.setRegularActivity(o.id, '2025-01-12', true)).rejects.toMatchObject({ code: 'NOT_REGULAR_TASK' });
  });
});

describe('history, reports and backup through the service', () => {
  it('HIST-17: only regular tasks created on/before the selected date are listed', async () => {
    const { app, todayRef } = await createTestApp('2025-01-10');
    const early = await app.createTask('regular', null, 'Early');
    todayRef.value = '2025-01-12';
    const late = await app.createTask('regular', null, 'Late');
    await app.setRegularActivity(early.id, '2025-01-11', true);
    const h = await app.getHistoryForDate('2025-01-11');
    expect(h.entries.map((e) => e.task.id)).toEqual([early.id]);
    expect(h.entries[0].touched).toBe(true);
    expect((await app.getHistoryForDate('2025-01-13')).isFuture).toBe(true);
    expect((await app.getHistoryForDate('2025-01-10')).isToday).toBe(false);
    const h12 = await app.getHistoryForDate('2025-01-12');
    expect(h12.entries.map((e) => e.task.id).sort()).toEqual([early.id, late.id].sort());
  });

  it('WEEK-01/05 and MONTH-01: reports use app start and configured week start', async () => {
    const { app, todayRef } = await createTestApp('2025-01-07'); // Tuesday
    const t = await app.createTask('regular', null, 'Read');
    await app.setRegularActivity(t.id, '2025-01-07', true);
    todayRef.value = '2025-01-08';
    await app.setRegularActivity(t.id, '2025-01-08', true);
    todayRef.value = '2025-01-20';
    const periods = await app.getPeriods('weekly');
    expect(periods[0]).toEqual({ start: '2025-01-07', end: '2025-01-09' });
    const r1 = await app.getReport(periods[0]);
    expect(r1.rows[0]).toMatchObject({ touchedDays: 2, eligibleDays: 3, untouchedDays: 1 });
    const r2 = await app.getReport(periods[1]);
    expect(r2.period).toEqual({ start: '2025-01-10', end: '2025-01-16' });
    expect(r2.rows[0]).toMatchObject({ touchedDays: 0, eligibleDays: 7, untouchedDays: 7 });
  });

  it('changing week start recalculates reports without changing activity (WEEK-04)', async () => {
    const { app, todayRef } = await createTestApp('2025-01-07');
    const t = await app.createTask('regular', null, 'Read');
    await app.setRegularActivity(t.id, '2025-01-07', true);
    todayRef.value = '2025-01-20';
    const before = (await app.getState()).activity;
    await app.setWeekStartDay(6);
    const periods = await app.getPeriods('weekly');
    expect(periods[0]).toEqual({ start: '2025-01-07', end: '2025-01-10' });
    expect((await app.getState()).activity).toEqual(before);
  });

  it('BAK-01/02/03: export/import round-trip; invalid import leaves data unchanged', async () => {
    const { app } = await createTestApp('2025-01-10');
    const c = await app.createCategory('regular', 'Health');
    const t = await app.createTask('regular', c.id, 'Exercise');
    await app.setRegularActivity(t.id, '2025-01-10', true);
    const exported = await app.exportBackup();

    // Damage the data, then import the backup back.
    await app.deleteTask(t.id);
    await app.deleteCategory(c.id);
    expect((await app.getState()).tasks).toHaveLength(0);
    await app.importBackup(exported);
    let s = await app.getState();
    expect(s.categories).toHaveLength(1);
    expect(s.tasks[0].name).toBe('Exercise');
    expect(s.activity).toHaveLength(1);

    const snapshot = JSON.stringify(await app.getState());
    await expect(app.importBackup('{"format":"nope"}')).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
    await expect(app.importBackup('garbage')).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
    expect(JSON.stringify(await app.getState())).toBe(snapshot);
  });

  it('a database failure during import rolls back completely', async () => {
    const { app, db } = await createTestApp('2025-01-10');
    const keep = await app.createTask('regular', null, 'Keep');
    const exported = JSON.parse(await app.exportBackup());
    exported.data.categories = [{ id: 'c-new', sectionKind: 'regular', name: 'New', sortOrder: 1, createdAt: 'x' }];
    exported.data.tasks = [
      { id: 't-new', sectionKind: 'regular', categoryId: 'c-new', name: 'Fresh', createdOn: '2025-01-10', sortOrder: 1, completedOn: null },
    ];
    exported.data.activity = [{ taskId: 't-new', activityDate: '2025-01-10', createdAt: 'x' }];

    // Same database, but the activity insert fails like a full disk would.
    const failingDb = Object.assign(Object.create(Object.getPrototypeOf(db)), db, {
      transaction: (fn: Parameters<typeof db.transaction>[0]) =>
        db.transaction((tx) =>
          fn({
            ...tx,
            exec: tx.exec,
            run: async (sql, params) => {
              if (sql.startsWith('INSERT INTO activity')) throw new Error('disk full');
              return tx.run(sql, params);
            },
          } as typeof tx),
        ),
    });
    const { AppService } = await import('../../src/application/AppService');
    const { Repository } = await import('../../src/data/repository');
    const failingApp = new AppService(new Repository(failingDb), () => new Date(2025, 0, 10, 12));

    await expect(failingApp.importBackup(JSON.stringify(exported))).rejects.toThrow('disk full');
    const s = await app.getState();
    expect(s.tasks.map((x) => x.id)).toEqual([keep.id]);
    expect(s.categories).toHaveLength(0);
    expect(s.activity).toHaveLength(0);
  });
});
