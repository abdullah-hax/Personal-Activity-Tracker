import {
  addDays,
  compareDates,
  daysInMonth,
  diffDays,
  maxDate,
  minDate,
  monthOf,
  weekdayOf,
  type LocalDate,
} from './localDate';
import { computeRegularStats, type RegularTaskStats } from './stats';

export interface ReportPeriod {
  start: LocalDate;
  end: LocalDate;
}

/**
 * Weekly periods (Technical Design §5.2).
 * First period starts on the App Start Date and ends the day before the next
 * configured week-start day (or is a full 7-day week if the app started on that day).
 * Later periods are consecutive 7-day periods starting on the week-start day.
 * Only periods whose start is on/before `today` are returned.
 */
export function weekPeriods(appStartDate: LocalDate, weekStartDay: number, today: LocalDate): ReportPeriod[] {
  const periods: ReportPeriod[] = [];
  const offset = (weekStartDay - weekdayOf(appStartDate) + 7) % 7;
  const firstLength = offset === 0 ? 7 : offset;
  let start = appStartDate;
  let end = addDays(start, firstLength - 1);
  while (compareDates(start, today) <= 0) {
    periods.push({ start, end });
    start = addDays(end, 1);
    end = addDays(start, 6);
  }
  return periods;
}

/**
 * Monthly periods (Technical Design §5.3).
 * First period starts on the App Start Date and ends on that month's final day;
 * later periods are full Gregorian calendar months.
 */
export function monthPeriods(appStartDate: LocalDate, today: LocalDate): ReportPeriod[] {
  const periods: ReportPeriod[] = [];
  let { year, month } = monthOf(appStartDate);
  let start = appStartDate;
  while (compareDates(start, today) <= 0) {
    const end = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(daysInMonth(year, month)).padStart(2, '0')}`;
    periods.push({ start, end });
    if (month === 12) {
      year += 1;
      month = 1;
    } else {
      month += 1;
    }
    start = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
  }
  return periods;
}

export interface ReportTaskInput {
  id: string;
  createdOn: LocalDate;
  activityDates: LocalDate[];
}

export interface ReportRow extends RegularTaskStats {
  taskId: string;
  touchedDays: number;
  untouchedDays: number;
  eligibleDays: number;
  notYetEligible: boolean;
}

export interface Report {
  period: ReportPeriod;
  periodHasAnyEligibleDate: boolean;
  rows: ReportRow[];
}

/**
 * Eligible dates (Technical Design §5.4):
 *   eligible start = latest of period start, App Start Date, task creation date
 *   eligible end   = earlier of period end and today
 * Touched = activity in range; untouched = eligible days − touched; future dates never counted.
 */
export function buildReport(input: {
  period: ReportPeriod;
  appStartDate: LocalDate;
  today: LocalDate;
  tasks: ReportTaskInput[];
}): Report {
  const { period, appStartDate, today, tasks } = input;
  const periodHasAnyEligibleDate = compareDates(minDate(period.end, today), appStartDate) >= 0;
  if (!periodHasAnyEligibleDate) return { period, periodHasAnyEligibleDate, rows: [] };

  const rows: ReportRow[] = tasks.map((task) => {
    const stats = computeRegularStats(task, task.activityDates, today);
    const start = maxDate(maxDate(period.start, appStartDate), task.createdOn);
    const end = minDate(period.end, today);
    const eligibleDays = compareDates(end, start) < 0 ? 0 : diffDays(start, end) + 1;
    let touchedDays = 0;
    if (eligibleDays > 0) {
      for (const date of new Set(task.activityDates)) {
        if (compareDates(date, start) >= 0 && compareDates(date, end) <= 0) touchedDays += 1;
      }
    }
    return {
      taskId: task.id,
      touchedDays,
      untouchedDays: eligibleDays - touchedDays,
      eligibleDays,
      notYetEligible: eligibleDays === 0,
      ...stats,
    };
  });
  return { period, periodHasAnyEligibleDate, rows };
}

/** Untouched is always a day-count fraction X/Y (D-028); never a percentage. */
export function formatUntouched(row: Pick<ReportRow, 'notYetEligible' | 'untouchedDays' | 'eligibleDays'>): string {
  if (row.notYetEligible) return 'Not yet eligible';
  return `untouched ${row.untouchedDays}/${row.eligibleDays}`;
}

export function formatTouched(row: Pick<ReportRow, 'touchedDays'>): string {
  return `Touched ${row.touchedDays}`;
}
