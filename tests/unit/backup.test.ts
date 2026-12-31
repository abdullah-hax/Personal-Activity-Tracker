// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup, validateBackup } from '../../src/domain/backup';

const validData = {
  appMeta: { appStartDate: '2025-01-01', weekStartDay: 5 },
  categories: [
    { id: 'c1', sectionKind: 'regular', name: 'Health', sortOrder: 1, createdAt: '2025-01-01T00:00:00.000Z' },
    { id: 'c2', sectionKind: 'one_time', name: 'Travel', sortOrder: 1, createdAt: '2025-01-01T00:00:00.000Z' },
  ],
  tasks: [
    { id: 't1', sectionKind: 'regular', categoryId: 'c1', name: 'Exercise', createdOn: '2025-01-01', sortOrder: 1, completedOn: null },
    { id: 't2', sectionKind: 'regular', categoryId: null, name: 'Read', createdOn: '2025-01-02', sortOrder: 1, completedOn: null },
    { id: 't3', sectionKind: 'one_time', categoryId: 'c2', name: 'Book hotel', createdOn: '2025-01-03', sortOrder: 1, completedOn: '2025-01-04' },
  ],
  activity: [{ taskId: 't1', activityDate: '2025-01-05', createdAt: '2025-01-05T10:00:00.000Z' }],
};

function withData(patch: Record<string, unknown>) {
  return { format: 'personal-activity-tracker-backup', formatVersion: 1, exportedAt: '2025-02-01T00:00:00.000Z', data: { ...validData, ...patch } } as { format: string; formatVersion: number; exportedAt: string; data: typeof validData };
}

describe('backup file validation', () => {
  it('accepts a valid backup and round-trips through buildBackup', () => {
    const json = buildBackup(validData as never, '2025-02-01T00:00:00.000Z');
    const parsed = JSON.parse(json);
    expect(parsed.format).toBe('personal-activity-tracker-backup');
    expect(parsed.formatVersion).toBe(1);
    const result = parseBackup(json);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.tasks).toHaveLength(3);
  });

  it('rejects non-JSON and wrong format/version', () => {
    expect(parseBackup('not json').ok).toBe(false);
    expect(validateBackup({ ...withData({}), format: 'other' }).ok).toBe(false);
    expect(validateBackup({ ...withData({}), formatVersion: 2 }).ok).toBe(false);
  });

  it('rejects invalid app meta', () => {
    expect(validateBackup(withData({ appMeta: { appStartDate: '2025-02-30', weekStartDay: 5 } })).ok).toBe(false);
    expect(validateBackup(withData({ appMeta: { appStartDate: '2025-01-01', weekStartDay: 7 } })).ok).toBe(false);
  });

  it('rejects blank, duplicate or cross-section category names', () => {
    const base = validData.categories[0];
    expect(validateBackup(withData({ categories: [{ ...base, name: '   ' }] })).ok).toBe(false);
    expect(validateBackup(withData({ categories: [base, { ...base, id: 'c9', name: 'health' }] })).ok).toBe(false);
    expect(validateBackup(withData({ categories: [base, { ...base, id: 'c9' }] })).ok).toBe(false);
    expect(
      validateBackup(
        withData({
          categories: [base, validData.categories[1], { ...base, id: 'c9', sectionKind: 'one_time', name: 'health' }],
        }),
      ).ok,
    ).toBe(true);
  });

  it('rejects tasks referencing missing or other-section categories', () => {
    const t = validData.tasks[0];
    expect(validateBackup(withData({ tasks: [{ ...t, categoryId: 'missing' }] })).ok).toBe(false);
    expect(validateBackup(withData({ tasks: [{ ...t, categoryId: 'c2' }] })).ok).toBe(false);
  });

  it('rejects completedOn on a regular task and duplicate names in a group', () => {
    const [t1, t2] = validData.tasks;
    expect(validateBackup(withData({ tasks: [{ ...t1, completedOn: '2025-01-02' }] })).ok).toBe(false);
    expect(validateBackup(withData({ tasks: [t2, { ...t2, id: 't9', name: 'READ' }] })).ok).toBe(false);
  });

  it('rejects activity for one-time tasks, before creation, duplicates, or bad dates', () => {
    const a = validData.activity[0];
    expect(validateBackup(withData({ activity: [{ ...a, taskId: 't3' }] })).ok).toBe(false);
    expect(validateBackup(withData({ activity: [{ ...a, taskId: 't2', activityDate: '2025-01-01' }] })).ok).toBe(false);
    expect(validateBackup(withData({ activity: [a, { ...a }] })).ok).toBe(false);
    expect(validateBackup(withData({ activity: [{ ...a, activityDate: '2025-13-40' }] })).ok).toBe(false);
  });
});
