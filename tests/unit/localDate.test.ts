// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  addDays,
  compareDates,
  daysInMonth,
  diffDays,
  isLeapYear,
  isValidDate,
  todayLocal,
  weekdayOf,
} from '../../src/domain/localDate';

describe('localDate', () => {
  it('validates calendar dates including leap years', () => {
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('2023-02-29')).toBe(false);
    expect(isValidDate('2025-04-31')).toBe(false);
    expect(isValidDate('2025-13-01')).toBe(false);
    expect(isValidDate('2025-00-10')).toBe(false);
    expect(isValidDate('2025-1-10')).toBe(false);
    expect(isValidDate('')).toBe(false);
  });

  it('knows leap years', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2023)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
  });

  it('returns month lengths', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(2025, 4)).toBe(30);
    expect(daysInMonth(2025, 12)).toBe(31);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01');
    expect(addDays('2025-01-01', -1)).toBe('2024-12-31');
    expect(addDays('2025-03-01', -1)).toBe('2025-02-28');
  });

  it('computes calendar-day differences', () => {
    expect(diffDays('2025-01-01', '2025-01-01')).toBe(0);
    expect(diffDays('2025-01-01', '2025-01-04')).toBe(3);
    expect(diffDays('2025-01-04', '2025-01-01')).toBe(-3);
    expect(diffDays('2024-02-28', '2024-03-01')).toBe(2);
    expect(diffDays('2023-02-28', '2023-03-01')).toBe(1);
    expect(diffDays('2025-12-31', '2026-01-01')).toBe(1);
  });

  it('computes weekday with 0 = Sunday', () => {
    expect(weekdayOf('2025-01-05')).toBe(0); // Sunday
    expect(weekdayOf('2025-01-03')).toBe(5); // Friday
    expect(weekdayOf('2025-01-04')).toBe(6); // Saturday
    expect(weekdayOf('2024-02-29')).toBe(4); // Thursday
  });

  it('compares dates lexicographically', () => {
    expect(compareDates('2025-01-01', '2025-01-02')).toBeLessThan(0);
    expect(compareDates('2025-01-02', '2025-01-02')).toBe(0);
    expect(compareDates('2025-02-01', '2025-01-31')).toBeGreaterThan(0);
  });

  it('derives the local calendar date from a clock without UTC shift', () => {
    // 00:30 local on Jan 2 — in any timezone this must still be Jan 2 locally.
    const localDate = new Date(2025, 0, 2, 0, 30, 0);
    expect(todayLocal(localDate)).toBe('2025-01-02');
    const lateDate = new Date(2025, 0, 2, 23, 59, 59);
    expect(todayLocal(lateDate)).toBe('2025-01-02');
  });
});
