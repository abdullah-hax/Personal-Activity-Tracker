import { normalizeNameKey, type ActivityRecord, type BackupData, type CategoryRecord, type SectionKind, type TaskRecord } from '../domain/backup';
import type { SqlDatabase, SqlTransaction } from './SqlDatabase';

export const META_APP_START_DATE = 'app_start_date';
export const META_WEEK_START_DAY = 'week_start_day';

interface CategorySqlRow {
  id: string;
  section_kind: SectionKind;
  name: string;
  sort_order: number;
  created_at: string;
}

interface TaskSqlRow {
  id: string;
  section_kind: SectionKind;
  category_id: string | null;
  name: string;
  created_on: string;
  sort_order: number;
  completed_on: string | null;
}

interface ActivitySqlRow {
  task_id: string;
  activity_date: string;
  created_at: string;
}

const toCategory = (r: CategorySqlRow): CategoryRecord => ({
  id: r.id,
  sectionKind: r.section_kind,
  name: r.name,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

const toTask = (r: TaskSqlRow): TaskRecord => ({
  id: r.id,
  sectionKind: r.section_kind,
  categoryId: r.category_id,
  name: r.name,
  createdOn: r.created_on,
  sortOrder: r.sort_order,
  completedOn: r.completed_on,
});

const toActivity = (r: ActivitySqlRow): ActivityRecord => ({
  taskId: r.task_id,
  activityDate: r.activity_date,
  createdAt: r.created_at,
});

/** All SQL lives here. Validation of user-facing rules happens in the application layer; constraints here are the backstop. */
export class Repository {
  constructor(private readonly db: SqlDatabase) {}

  // ---- app metadata ----
  async getMeta(key: string): Promise<string | undefined> {
    const row = await this.db.get<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', [key]);
    return row?.value;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.db.run(
      'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, value],
    );
  }

  // ---- categories ----
  async listCategories(): Promise<CategoryRecord[]> {
    const rows = await this.db.all<CategorySqlRow>(
      'SELECT id, section_kind, name, sort_order, created_at FROM categories ORDER BY section_kind, sort_order, created_at, id',
    );
    return rows.map(toCategory);
  }

  async insertCategory(c: CategoryRecord): Promise<void> {
    await this.db.run(
      'INSERT INTO categories (id, section_kind, name, name_key, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [c.id, c.sectionKind, c.name, normalizeNameKey(c.name), c.sortOrder, c.createdAt],
    );
  }

  async updateCategory(id: string, name: string, nameKey: string): Promise<void> {
    await this.db.run('UPDATE categories SET name = ?, name_key = ? WHERE id = ?', [name, nameKey, id]);
  }

  async deleteCategory(id: string): Promise<void> {
    await this.db.run('DELETE FROM categories WHERE id = ?', [id]);
  }

  // ---- tasks ----
  async listTasks(): Promise<TaskRecord[]> {
    const rows = await this.db.all<TaskSqlRow>(
      'SELECT id, section_kind, category_id, name, created_on, sort_order, completed_on FROM tasks ORDER BY section_kind, sort_order, created_on, id',
    );
    return rows.map(toTask);
  }

  async insertTask(t: TaskRecord): Promise<void> {
    await this.db.run(
      'INSERT INTO tasks (id, section_kind, category_id, name, name_key, created_on, sort_order, completed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [t.id, t.sectionKind, t.categoryId, t.name, normalizeNameKey(t.name), t.createdOn, t.sortOrder, t.completedOn],
    );
  }

  async updateTaskName(id: string, name: string, nameKey: string): Promise<void> {
    await this.db.run('UPDATE tasks SET name = ?, name_key = ? WHERE id = ?', [name, nameKey, id]);
  }

  async updateTaskCategory(id: string, categoryId: string | null): Promise<void> {
    await this.db.run('UPDATE tasks SET category_id = ? WHERE id = ?', [categoryId, id]);
  }

  async updateTaskCompleted(id: string, completedOn: string | null): Promise<void> {
    await this.db.run('UPDATE tasks SET completed_on = ? WHERE id = ?', [completedOn, id]);
  }

  /** Deletes the task and its activity rows (ON DELETE CASCADE) in one transaction. */
  async deleteTask(id: string): Promise<void> {
    await this.transaction(async (tx) => {
      await tx.run('DELETE FROM activity WHERE task_id = ?', [id]);
      await tx.run('DELETE FROM tasks WHERE id = ?', [id]);
    });
  }

  // ---- activity ----
  async listActivity(): Promise<ActivityRecord[]> {
    const rows = await this.db.all<ActivitySqlRow>('SELECT task_id, activity_date, created_at FROM activity');
    return rows.map(toActivity);
  }

  async addActivity(taskId: string, activityDate: string, createdAt: string): Promise<void> {
    await this.db.run('INSERT INTO activity (task_id, activity_date, created_at) VALUES (?, ?, ?) ON CONFLICT(task_id, activity_date) DO NOTHING', [
      taskId,
      activityDate,
      createdAt,
    ]);
  }

  async removeActivity(taskId: string, activityDate: string): Promise<void> {
    await this.db.run('DELETE FROM activity WHERE task_id = ? AND activity_date = ?', [taskId, activityDate]);
  }

  async transaction<T>(fn: (tx: SqlTransaction) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
  }

  // ---- backup ----
  async dumpAll(): Promise<BackupData | null> {
    const appStartDate = await this.getMeta(META_APP_START_DATE);
    const weekStartDay = await this.getMeta(META_WEEK_START_DAY);
    if (appStartDate === undefined) return null;
    return {
      appMeta: { appStartDate, weekStartDay: Number(weekStartDay ?? 5) },
      categories: await this.listCategories(),
      tasks: await this.listTasks(),
      activity: await this.listActivity(),
    };
  }

  /** Replaces all data in a single transaction. Throws and rolls back completely on any failure. */
  async replaceAll(data: BackupData): Promise<void> {
    await this.transaction(async (tx) => {
      await tx.run('DELETE FROM activity');
      await tx.run('DELETE FROM tasks');
      await tx.run('DELETE FROM categories');
      await tx.run('DELETE FROM app_meta');
      await tx.run('INSERT INTO app_meta (key, value) VALUES (?, ?)', [META_APP_START_DATE, data.appMeta.appStartDate]);
      await tx.run('INSERT INTO app_meta (key, value) VALUES (?, ?)', [META_WEEK_START_DAY, String(data.appMeta.weekStartDay)]);
      for (const c of data.categories) {
        await tx.run(
          'INSERT INTO categories (id, section_kind, name, name_key, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [c.id, c.sectionKind, c.name, normalizeNameKey(c.name), c.sortOrder, c.createdAt],
        );
      }
      for (const t of data.tasks) {
        await tx.run(
          'INSERT INTO tasks (id, section_kind, category_id, name, name_key, created_on, sort_order, completed_on) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [t.id, t.sectionKind, t.categoryId, t.name, normalizeNameKey(t.name), t.createdOn, t.sortOrder, t.completedOn],
        );
      }
      for (const a of data.activity) {
        await tx.run('INSERT INTO activity (task_id, activity_date, created_at) VALUES (?, ?, ?)', [a.taskId, a.activityDate, a.createdAt]);
      }
    });
  }
}
