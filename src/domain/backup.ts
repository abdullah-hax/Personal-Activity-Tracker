import { isValidDate } from './localDate';

export const BACKUP_FORMAT = 'personal-activity-tracker-backup';
export const BACKUP_FORMAT_VERSION = 1;

export type SectionKind = 'regular' | 'one_time';

export interface CategoryRecord {
  id: string;
  sectionKind: SectionKind;
  name: string;
  sortOrder: number;
  createdAt: string;
}

export interface TaskRecord {
  id: string;
  sectionKind: SectionKind;
  categoryId: string | null;
  name: string;
  createdOn: string;
  sortOrder: number;
  completedOn: string | null;
}

export interface ActivityRecord {
  taskId: string;
  activityDate: string;
  createdAt: string;
}

export interface AppMeta {
  appStartDate: string;
  weekStartDay: number;
}

export interface BackupData {
  appMeta: AppMeta;
  categories: CategoryRecord[];
  tasks: TaskRecord[];
  activity: ActivityRecord[];
}

export type ValidationResult = { ok: true; data: BackupData } | { ok: false; errors: string[] };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v);
}

function isSection(v: unknown): v is SectionKind {
  return v === 'regular' || v === 'one_time';
}

export function normalizeNameKey(name: string): string {
  return name.trim().normalize('NFKC').toLowerCase();
}

/** Validates an already-parsed backup object against the approved format (D-029). */
export function validateBackup(raw: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isObject(raw)) return { ok: false, errors: ['Backup root must be an object.'] };
  if (raw.format !== BACKUP_FORMAT) errors.push('Unrecognized backup format.');
  if (raw.formatVersion !== BACKUP_FORMAT_VERSION) errors.push('Unsupported backup format version.');
  if (typeof raw.exportedAt !== 'string') errors.push('Missing exportedAt.');
  if (!isObject(raw.data)) return { ok: false, errors: [...errors, 'Missing data section.'] };
  const d = raw.data;

  let appMeta: AppMeta | null = null;
  if (!isObject(d.appMeta)) {
    errors.push('Missing appMeta.');
  } else {
    const { appStartDate, weekStartDay } = d.appMeta;
    if (typeof appStartDate !== 'string' || !isValidDate(appStartDate)) errors.push('Invalid appStartDate.');
    if (!isInt(weekStartDay) || weekStartDay < 0 || weekStartDay > 6) errors.push('Invalid weekStartDay.');
    if (typeof appStartDate === 'string' && isValidDate(appStartDate) && isInt(weekStartDay) && weekStartDay >= 0 && weekStartDay <= 6) {
      appMeta = { appStartDate, weekStartDay };
    }
  }

  const categories: CategoryRecord[] = [];
  if (!Array.isArray(d.categories)) {
    errors.push('categories must be an array.');
  } else {
    const ids = new Set<string>();
    const nameKeys = new Set<string>();
    d.categories.forEach((c, i) => {
      if (
        !isObject(c) ||
        typeof c.id !== 'string' ||
        c.id === '' ||
        !isSection(c.sectionKind) ||
        !isNonEmptyString(c.name) ||
        !isInt(c.sortOrder) ||
        typeof c.createdAt !== 'string'
      ) {
        errors.push(`Invalid category at index ${i}.`);
        return;
      }
      if (ids.has(c.id)) errors.push(`Duplicate category id ${c.id}.`);
      const key = `${c.sectionKind}\u0000${normalizeNameKey(c.name)}`;
      if (nameKeys.has(key)) errors.push(`Duplicate category name "${c.name}" in ${c.sectionKind}.`);
      ids.add(c.id);
      nameKeys.add(key);
      categories.push({
        id: c.id,
        sectionKind: c.sectionKind,
        name: c.name.trim(),
        sortOrder: c.sortOrder,
        createdAt: c.createdAt,
      });
    });
  }

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const tasks: TaskRecord[] = [];
  if (!Array.isArray(d.tasks)) {
    errors.push('tasks must be an array.');
  } else {
    const ids = new Set<string>();
    const nameKeys = new Set<string>();
    d.tasks.forEach((t, i) => {
      if (
        !isObject(t) ||
        typeof t.id !== 'string' ||
        t.id === '' ||
        !isSection(t.sectionKind) ||
        !(t.categoryId === null || typeof t.categoryId === 'string') ||
        !isNonEmptyString(t.name) ||
        typeof t.createdOn !== 'string' ||
        !isValidDate(t.createdOn) ||
        !isInt(t.sortOrder) ||
        !(t.completedOn === null || typeof t.completedOn === 'string')
      ) {
        errors.push(`Invalid task at index ${i}.`);
        return;
      }
      if (ids.has(t.id)) errors.push(`Duplicate task id ${t.id}.`);
      if (t.categoryId !== null) {
        const category = categoryById.get(t.categoryId);
        if (!category) errors.push(`Task ${t.id} references a missing category.`);
        else if (category.sectionKind !== t.sectionKind) errors.push(`Task ${t.id} category belongs to another section.`);
      }
      if (t.completedOn !== null) {
        if (t.sectionKind !== 'one_time') errors.push(`Task ${t.id}: completedOn is only valid for one-time tasks.`);
        else if (!isValidDate(t.completedOn)) errors.push(`Task ${t.id}: invalid completedOn.`);
      }
      const key = `${t.sectionKind}\u0000${t.categoryId ?? ''}\u0000${normalizeNameKey(t.name)}`;
      if (nameKeys.has(key)) errors.push(`Duplicate task name "${t.name}" in its group.`);
      ids.add(t.id);
      nameKeys.add(key);
      tasks.push({
        id: t.id,
        sectionKind: t.sectionKind,
        categoryId: t.categoryId,
        name: t.name.trim(),
        createdOn: t.createdOn,
        sortOrder: t.sortOrder,
        completedOn: t.completedOn,
      });
    });
  }

  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const activity: ActivityRecord[] = [];
  if (!Array.isArray(d.activity)) {
    errors.push('activity must be an array.');
  } else {
    const pairs = new Set<string>();
    d.activity.forEach((a, i) => {
      if (
        !isObject(a) ||
        typeof a.taskId !== 'string' ||
        typeof a.activityDate !== 'string' ||
        !isValidDate(a.activityDate) ||
        typeof a.createdAt !== 'string'
      ) {
        errors.push(`Invalid activity at index ${i}.`);
        return;
      }
      const task = taskById.get(a.taskId);
      if (!task) errors.push(`Activity references a missing task ${a.taskId}.`);
      else {
        if (task.sectionKind !== 'regular') errors.push(`Activity for non-regular task ${a.taskId}.`);
        if (a.activityDate < task.createdOn) errors.push(`Activity for ${a.taskId} before task creation.`);
      }
      const key = `${a.taskId}\u0000${a.activityDate}`;
      if (pairs.has(key)) errors.push(`Duplicate activity for ${a.taskId} on ${a.activityDate}.`);
      pairs.add(key);
      activity.push({ taskId: a.taskId, activityDate: a.activityDate, createdAt: a.createdAt });
    });
  }

  if (errors.length > 0 || !appMeta) return { ok: false, errors };
  return { ok: true, data: { appMeta, categories, tasks, activity } };
}

export function parseBackup(json: string): ValidationResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, errors: ['The file is not valid JSON.'] };
  }
  return validateBackup(raw);
}

export function buildBackup(data: BackupData, exportedAt: string): string {
  return JSON.stringify(
    { format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, exportedAt, data },
    null,
    2,
  );
}
