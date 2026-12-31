// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildReport,
  formatUntouched,
  monthPeriods,
  weekPeriods,
  type ReportPeriod,
} from '../../src/domain/reports';

const FRIDAY = 5;
const SATURDAY = 6;

describe('weekPeriods', () => {
  it('WEEK-01/02: app starts Tuesday, week starts Friday → Tue–Thu, then Fri–Thu', () => {
    // 2025-01-07 is Tuesday; next Friday is 2025-01-10.
    const periods = weekPeriods('2025-01-07', FRIDAY, '2025-01-20');
    expect(periods[0]).toEqual({ start: '2025-01-07', end: '2025-01-09' });
    expect(periods[1]).toEqual({ start: '2025-01-10', end: '2025-01-16' });
    expect(periods[2]).toEqual({ start: '2025-01-17', end: '2025-01-23' });
    expect(periods).toHaveLength(3);
  });

  it('WEEK-03: app starts on the week-start day → first period is a full 7-day week', () => {
    // 2025-01-10 is Friday
    const periods = weekPeriods('2025-01-10', FRIDAY, '2025-01-12');
    expect(periods[0]).toEqual({ start: '2025-01-10', end: '2025-01-16' });
    expect(periods).toHaveLength(1);
  });

  it('WEEK-04: changing week start recalculates boundaries without touching records', () => {
    const fri = weekPeriods('2025-01-07', FRIDAY, '2025-01-20');
    const sat = weekPeriods('2025-01-07', SATURDAY, '2025-01-20');
    expect(sat[0]).toEqual({ start: '2025-01-07', end: '2025-01-10' });
    expect(sat[1]).toEqual({ start: '2025-01-11', end: '2025-01-17' });
    expect(fri[0]).not.toEqual(sat[0]);
  });

  it('handles year boundary for periods', () => {
    const periods = weekPeriods('2025-12-29', FRIDAY, '2026-01-03');
    // 2025-12-29 is Monday; next Friday is 2026-01-02
    expect(periods[0]).toEqual({ start: '2025-12-29', end: '2026-01-01' });
    expect(periods[1]).toEqual({ start: '2026-01-02', end: '2026-01-08' });
  });

  it('returns a single period when today equals app start', () => {
    expect(weekPeriods('2025-01-10', FRIDAY, '2025-01-10')).toEqual([
      { start: '2025-01-10', end: '2025-01-16' },
    ]);
  });
});

describe('monthPeriods', () => {
  it('MONTH-01/02: app starts Dec 23 → Dec 23–31, then Jan 1–31', () => {
    const periods = monthPeriods('2025-12-23', '2026-02-10');
    expect(periods[0]).toEqual({ start: '2025-12-23', end: '2025-12-31' });
    expect(periods[1]).toEqual({ start: '2026-01-01', end: '2026-01-31' });
    expect(periods[2]).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });

  it('MONTH-04/05: February length in common and leap years', () => {
    const common = monthPeriods('2024-12-01', '2025-03-05');
    expect(common.find((p) => p.start === '2025-02-01')?.end).toBe('2025-02-28');
    const leap = monthPeriods('2024-01-01', '2024-03-05');
    expect(leap.find((p) => p.start === '2024-02-01')?.end).toBe('2024-02-29');
    expect(leap).toHaveLength(3);
  });

  it('MONTH-03: 30-day month', () => {
    const periods = monthPeriods('2025-04-01', '2025-05-02');
    expect(periods[0]).toEqual({ start: '2025-04-01', end: '2025-04-30' });
  });

  it('app starts on the first of a month → first period is the full month', () => {
    const periods = monthPeriods('2025-01-01', '2025-01-31');
    expect(periods).toEqual([{ start: '2025-01-01', end: '2025-01-31' }]);
  });
});

function row(
  period: ReportPeriod,
  appStart: string,
  taskCreatedOn: string,
  activityDates: string[],
  today: string,
) {
  const report = buildReport({
    period,
    appStartDate: appStart,
    today,
    tasks: [{ id: 't1', createdOn: taskCreatedOn, activityDates }],
  });
  return report.rows[0];
}

describe('eligible dates and untouched counts', () => {
  it('WEEK-05: completed full week with 2 touched', () => {
    const r = row({ start: '2025-01-10', end: '2025-01-16' }, '2025-01-01', '2025-01-01', ['2025-01-10', '2025-01-12'], '2025-01-20');
    expect(r.touchedDays).toBe(2);
    expect(r.eligibleDays).toBe(7);
    expect(r.untouchedDays).toBe(5);
    expect(r.notYetEligible).toBe(false);
    expect(formatUntouched(r)).toBe('untouched 5/7');
  });

  it('WEEK-06/ongoing: future dates excluded from untouched', () => {
    const r = row({ start: '2025-01-10', end: '2025-01-16' }, '2025-01-01', '2025-01-01', ['2025-01-10'], '2025-01-13');
    expect(r.eligibleDays).toBe(4);
    expect(r.touchedDays).toBe(1);
    expect(r.untouchedDays).toBe(3);
    expect(formatUntouched(r)).toBe('untouched 3/4');
  });

  it('WEEK-07/12: task created mid-week, today inside week', () => {
    // Period 2025-01-05..2025-01-11 (Sun..Sat), task created 2025-01-09, touched 9th and 10th, today 10th
    const r = row({ start: '2025-01-05', end: '2025-01-11' }, '2025-01-01', '2025-01-09', ['2025-01-09', '2025-01-10'], '2025-01-10');
    expect(r.eligibleDays).toBe(2);
    expect(r.touchedDays).toBe(2);
    expect(r.untouchedDays).toBe(0);
    expect(formatUntouched(r)).toBe('untouched 0/2');
  });

  it('example from D-028: task created 9th, touched 9th and 10th, week 5–11, today 11th → 1/3', () => {
    const r = row({ start: '2025-01-05', end: '2025-01-11' }, '2025-01-01', '2025-01-09', ['2025-01-09', '2025-01-10'], '2025-01-11');
    expect(r.touchedDays).toBe(2);
    expect(r.untouchedDays).toBe(1);
    expect(r.eligibleDays).toBe(3);
    expect(formatUntouched(r)).toBe('untouched 1/3');
  });

  it('WEEK-09/WEEK-13: task created after the period → not yet eligible', () => {
    const r = row({ start: '2025-01-05', end: '2025-01-11' }, '2025-01-01', '2025-01-20', [], '2025-01-25');
    expect(r.eligibleDays).toBe(0);
    expect(r.touchedDays).toBe(0);
    expect(r.notYetEligible).toBe(true);
    expect(formatUntouched(r)).toBe('Not yet eligible');
  });

  it('app start inside period limits eligible days', () => {
    const r = row({ start: '2025-01-07', end: '2025-01-09' }, '2025-01-07', '2025-01-01', [], '2025-01-20');
    expect(r.eligibleDays).toBe(3);
    expect(r.untouchedDays).toBe(3);
    expect(formatUntouched(r)).toBe('untouched 3/3');
  });

  it('MONTH-06: task created mid-month', () => {
    const r = row({ start: '2025-01-01', end: '2025-01-31' }, '2025-01-01', '2025-01-29', [], '2025-02-05');
    expect(r.eligibleDays).toBe(3);
    expect(formatUntouched(r)).toBe('untouched 3/3');
  });

  it('MONTH-07: current month excludes future dates', () => {
    const r = row({ start: '2025-01-01', end: '2025-01-31' }, '2025-01-01', '2025-01-01', ['2025-01-01'], '2025-01-05');
    expect(r.eligibleDays).toBe(5);
    expect(r.untouchedDays).toBe(4);
    expect(formatUntouched(r)).toBe('untouched 4/5');
  });

  it('ignores activity outside eligible range', () => {
    const r = row({ start: '2025-01-10', end: '2025-01-16' }, '2025-01-01', '2025-01-01', ['2025-01-09', '2025-01-17', '2025-01-11'], '2025-01-20');
    expect(r.touchedDays).toBe(1);
    expect(r.untouchedDays).toBe(6);
  });

  it('report is empty when period is entirely before app start', () => {
    const report = buildReport({
      period: { start: '2025-01-01', end: '2025-01-07' },
      appStartDate: '2025-01-10',
      today: '2025-01-20',
      tasks: [{ id: 't1', createdOn: '2025-01-10', activityDates: [] }],
    });
    expect(report.rows).toHaveLength(0);
    expect(report.periodHasAnyEligibleDate).toBe(false);
  });

  it('fmt: slash is always shown, never a percentage', () => {
    const r = row({ start: '2025-01-01', end: '2025-01-31' }, '2025-01-01', '2025-01-01', [], '2025-02-05');
    expect(formatUntouched(r)).toBe('untouched 31/31');
    expect(formatUntouched(r)).not.toContain('%');
  });

  it('never counts touched dates in the future for an ongoing period', () => {
    const r = row({ start: '2025-01-10', end: '2025-01-16' }, '2025-01-01', '2025-01-01', ['2025-01-15'], '2025-01-13');
    expect(r.touchedDays).toBe(0);
    expect(r.untouchedDays).toBe(4);
    expect(r.eligibleDays).toBe(4);
  });
});
