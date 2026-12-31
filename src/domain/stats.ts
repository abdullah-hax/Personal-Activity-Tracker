import { compareDates, diffDays, type LocalDate } from './localDate';

export interface RegularTaskStats {
  totalCompletedDays: number;
  lastDoneDate: LocalDate | null;
  daysSinceLastActivity: number;
}

/**
 * Home statistics for a Regular task (PRD §5, Technical Design §5.1).
 * - total: distinct activity dates (on/after creation, never in the future)
 * - lastDone: latest such date, or null ("Never")
 * - daysSince: calendar days since lastDone, or since createdOn if never touched; clamped to >= 0
 */
export function computeRegularStats(
  task: { createdOn: LocalDate },
  activityDates: Iterable<LocalDate>,
  today: LocalDate,
): RegularTaskStats {
  const distinct = new Set<LocalDate>();
  for (const date of activityDates) {
    if (compareDates(date, task.createdOn) >= 0 && compareDates(date, today) <= 0) {
      distinct.add(date);
    }
  }
  let lastDoneDate: LocalDate | null = null;
  for (const date of distinct) {
    if (lastDoneDate === null || compareDates(date, lastDoneDate) > 0) lastDoneDate = date;
  }
  const reference = lastDoneDate ?? task.createdOn;
  const daysSinceLastActivity = Math.max(0, diffDays(reference, today));
  return { totalCompletedDays: distinct.size, lastDoneDate, daysSinceLastActivity };
}
