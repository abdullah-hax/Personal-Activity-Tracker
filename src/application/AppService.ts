import { randomUUID } from '../shared/id';
import {
  buildBackup,
  normalizeNameKey,
  parseBackup,
  type ActivityRecord,
  type BackupData,
  type CategoryRecord,
  type SectionKind,
  type TaskRecord,
} from '../domain/backup';
import { AppError } from '../domain/errors';
import { compareDates, diffDays, isValidDate, todayLocal, weekdayOf, type LocalDate } from '../domain/localDate';
import { buildReport, monthPeriods, weekPeriods, type Report, type ReportPeriod } from '../domain/reports';
import { META_APP_START_DATE, META_WEEK_START_DAY, Repository } from '../data/repository';

export const DEFAULT_WEEK_START_DAY = 5; // Friday

export interface AppState {
  today: LocalDate;
  appStartDate: LocalDate;
  weekStartDay: number;
  categories: CategoryRecord[];
  tasks: TaskRecord[];
  activity: ActivityRecord[];
}

export interface HistoryDay {
  date: LocalDate;
  isToday: boolean;
  isFuture: boolean;
  /** Regular tasks created on or before the date, with whether they were touched on that date. */
  entries: { task: TaskRecord; touched: boolean }[];
}

export type Clock = () => Date;

/** Application layer: validates user-facing rules and orchestrates repositories and domain calculations. */
export class AppService {
  constructor(
    private readonly repo: Repository,
    private readonly clock: Clock = () => new Date(),
  ) {}

  today(): LocalDate {
    return todayLocal(this.clock());
  }

  /** First-run initialization: persists App Start Date once; week start defaults to Friday. */
  async initialize(): Promise<void> {
    const existing = await this.repo.getMeta(META_APP_START_DATE);
    if (existing === undefined) {
      await this.repo.setMeta(META_APP_START_DATE, this.today());
      const week = await this.repo.getMeta(META_WEEK_START_DAY);
      if (week === undefined) await this.repo.setMeta(META_WEEK_START_DAY, String(DEFAULT_WEEK_START_DAY));
    }
  }

  async getState(): Promise<AppState> {
    const appStartDate = await this.repo.getMeta(META_APP_START_DATE);
    if (appStartDate === undefined) throw new AppError('PERSISTENCE_ERROR', 'App is not initialized.');
    const weekStartDay = Number((await this.repo.getMeta(META_WEEK_START_DAY)) ?? DEFAULT_WEEK_START_DAY);
    return {
      today: this.today(),
      appStartDate,
      weekStartDay,
      categories: await this.repo.listCategories(),
      tasks: await this.repo.listTasks(),
      activity: await this.repo.listActivity(),
    };
  }

  // ---------- settings ----------
  async setWeekStartDay(day: number): Promise<void> {
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      throw new AppError('INVALID_DATE', 'Week start day must be a weekday.');
    }
    // Only the setting changes; activity records are never rewritten.
    await this.repo.setMeta(META_WEEK_START_DAY, String(day));
  }

  // ---------- categories ----------
  private cleanName(raw: string): { name: string; nameKey: string } {
    const name = raw.trim();
    if (name.length === 0) throw new AppError('BLANK_NAME', 'Name cannot be empty.');
    return { name, nameKey: normalizeNameKey(name) };
  }

  async createCategory(sectionKind: SectionKind, rawName: string): Promise<CategoryRecord> {
    const { name, nameKey } = this.cleanName(rawName);
    const existing = await this.repo.listCategories();
    if (existing.some((c) => c.sectionKind === sectionKind && normalizeNameKey(c.name) === nameKey)) {
      throw new AppError('DUPLICATE_CATEGORY_NAME', 'A category with this name already exists in this section.');
    }
    const sortOrder = Math.max(0, ...existing.filter((c) => c.sectionKind === sectionKind).map((c) => c.sortOrder)) + 1;
    const category: CategoryRecord = {
      id: randomUUID(),
      sectionKind,
      name,
      sortOrder,
      createdAt: this.clock().toISOString(),
    };
    await this.repo.insertCategory(category);
    return category;
  }

  async renameCategory(id: string, rawName: string): Promise<void> {
    const { name, nameKey } = this.cleanName(rawName);
    const existing = await this.repo.listCategories();
    const target = existing.find((c) => c.id === id);
    if (!target) throw new AppError('CATEGORY_NOT_FOUND', 'Category not found.');
    if (existing.some((c) => c.id !== id && c.sectionKind === target.sectionKind && normalizeNameKey(c.name) === nameKey)) {
      throw new AppError('DUPLICATE_CATEGORY_NAME', 'A category with this name already exists in this section.');
    }
    await this.repo.updateCategory(id, name, nameKey);
  }

  async deleteCategory(id: string): Promise<void> {
    const tasks = await this.repo.listTasks();
    if (tasks.some((t) => t.categoryId === id)) {
      throw new AppError('CATEGORY_HAS_TASKS', 'This category still contains tasks. Move or delete them first.');
    }
    await this.repo.deleteCategory(id);
  }

  // ---------- tasks ----------
  private async assertNameFreeInGroup(sectionKind: SectionKind, categoryId: string | null, nameKey: string, exceptId?: string) {
    const tasks = await this.repo.listTasks();
    const clash = tasks.some(
      (t) => t.id !== exceptId && t.sectionKind === sectionKind && t.categoryId === categoryId && normalizeNameKey(t.name) === nameKey,
    );
    if (clash) throw new AppError('DUPLICATE_TASK_NAME', 'A task with this name already exists in this category.');
  }

  private async resolveCategory(sectionKind: SectionKind, categoryId: string | null): Promise<void> {
    if (categoryId === null) return;
    const categories = await this.repo.listCategories();
    const category = categories.find((c) => c.id === categoryId);
    if (!category) throw new AppError('CATEGORY_NOT_FOUND', 'Category not found.');
    if (category.sectionKind !== sectionKind) {
      throw new AppError('CROSS_SECTION', 'A category from another section cannot be used.');
    }
  }

  async createTask(sectionKind: SectionKind, categoryId: string | null, rawName: string): Promise<TaskRecord> {
    const { name, nameKey } = this.cleanName(rawName);
    await this.resolveCategory(sectionKind, categoryId);
    await this.assertNameFreeInGroup(sectionKind, categoryId, nameKey);
    const tasks = await this.repo.listTasks();
    const siblings = tasks.filter((t) => t.sectionKind === sectionKind && t.categoryId === categoryId);
    const task: TaskRecord = {
      id: randomUUID(),
      sectionKind,
      categoryId,
      name,
      createdOn: this.today(),
      sortOrder: Math.max(0, ...siblings.map((t) => t.sortOrder)) + 1,
      completedOn: null,
    };
    await this.repo.insertTask(task);
    return task;
  }

  private async requireTask(id: string): Promise<TaskRecord> {
    const task = (await this.repo.listTasks()).find((t) => t.id === id);
    if (!task) throw new AppError('TASK_NOT_FOUND', 'Task not found.');
    return task;
  }

  async renameTask(id: string, rawName: string): Promise<void> {
    const { name, nameKey } = this.cleanName(rawName);
    const task = await this.requireTask(id);
    await this.assertNameFreeInGroup(task.sectionKind, task.categoryId, nameKey, id);
    await this.repo.updateTaskName(id, name, nameKey);
  }

  /** Moves a task to another category or No Category within its own section; history and completion state are kept. */
  async moveTask(id: string, categoryId: string | null): Promise<void> {
    const task = await this.requireTask(id);
    await this.resolveCategory(task.sectionKind, categoryId);
    await this.assertNameFreeInGroup(task.sectionKind, categoryId, normalizeNameKey(task.name), id);
    await this.repo.updateTaskCategory(id, categoryId);
  }

  /** Permanently deletes the task and its activity history. The UI must show a warning and get confirmation first. */
  async deleteTask(id: string): Promise<void> {
    await this.requireTask(id);
    await this.repo.deleteTask(id);
  }

  // ---------- one-time tasks ----------
  async setOneTimeCompleted(id: string, completed: boolean): Promise<void> {
    const task = await this.requireTask(id);
    if (task.sectionKind !== 'one_time') throw new AppError('NOT_ONE_TIME_TASK', 'Only one-time tasks can be completed.');
    await this.repo.updateTaskCompleted(id, completed ? this.today() : null);
  }

  // ---------- regular activity ----------
  async setRegularActivity(taskId: string, date: LocalDate, touched: boolean): Promise<void> {
    const task = await this.requireTask(taskId);
    if (task.sectionKind !== 'regular') throw new AppError('NOT_REGULAR_TASK', 'Only regular tasks have daily activity.');
    if (!isValidDate(date)) throw new AppError('INVALID_DATE', 'Invalid date.');
    if (compareDates(date, task.createdOn) < 0) {
      throw new AppError('DATE_BEFORE_CREATION', 'A task cannot be marked before its creation date.');
    }
    if (compareDates(date, this.today()) > 0) {
      throw new AppError('FUTURE_DATE', 'Future dates cannot be edited.');
    }
    if (touched) await this.repo.addActivity(taskId, date, this.clock().toISOString());
    else await this.repo.removeActivity(taskId, date);
  }

  // ---------- history ----------
  async getHistoryForDate(date: LocalDate): Promise<HistoryDay> {
    if (!isValidDate(date)) throw new AppError('INVALID_DATE', 'Invalid date.');
    const today = this.today();
    const { tasks, activity } = await this.getState();
    const touchedSet = new Set(activity.filter((a) => a.activityDate === date).map((a) => a.taskId));
    return {
      date,
      isToday: date === today,
      isFuture: compareDates(date, today) > 0,
      entries: tasks
        .filter((t) => t.sectionKind === 'regular' && compareDates(t.createdOn, date) <= 0)
        .map((task) => ({ task, touched: touchedSet.has(task.id) })),
    };
  }

  // ---------- reports ----------
  async getPeriods(mode: 'weekly' | 'monthly'): Promise<ReportPeriod[]> {
    const { today, appStartDate, weekStartDay } = await this.getState();
    return mode === 'weekly' ? weekPeriods(appStartDate, weekStartDay, today) : monthPeriods(appStartDate, today);
  }

  async getReport(period: ReportPeriod): Promise<Report> {
    const { today, appStartDate, tasks, activity } = await this.getState();
    const regular = tasks.filter((t) => t.sectionKind === 'regular');
    const byTask = new Map<string, LocalDate[]>();
    for (const a of activity) {
      const list = byTask.get(a.taskId) ?? [];
      list.push(a.activityDate);
      byTask.set(a.taskId, list);
    }
    return buildReport({
      period,
      appStartDate,
      today,
      tasks: regular.map((t) => ({ id: t.id, createdOn: t.createdOn, activityDates: byTask.get(t.id) ?? [] })),
    });
  }

  // ---------- backup ----------
  async exportBackup(): Promise<string> {
    const data = await this.repo.dumpAll();
    if (!data) throw new AppError('PERSISTENCE_ERROR', 'App is not initialized.');
    return buildBackup(data, this.clock().toISOString());
  }

  /** Validates first; only a fully valid file replaces existing data (in one transaction). */
  async importBackup(json: string): Promise<BackupData> {
    const parsed = parseBackup(json);
    if (!parsed.ok) {
      throw new AppError('INVALID_BACKUP', `This file cannot be imported: ${parsed.errors[0]}`, parsed.errors.join('\n'));
    }
    await this.repo.replaceAll(parsed.data);
    return parsed.data;
  }
}

export { diffDays, weekdayOf };
