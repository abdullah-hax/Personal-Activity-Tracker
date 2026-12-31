import { useEffect, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { formatMonthDay, type LocalDate } from '../../domain/localDate';
import { formatTouched, formatUntouched, type Report, type ReportPeriod } from '../../domain/reports';
import type { TaskRecord } from '../../domain/backup';

type Mode = 'weekly' | 'monthly';

export function ReportsScreen() {
  const { app, state } = useApp();
  const [mode, setMode] = useState<Mode>('weekly');
  const [periods, setPeriods] = useState<ReportPeriod[]>([]);
  const [index, setIndex] = useState(0);
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    void (async () => {
      const list = await app.getPeriods(mode);
      setPeriods(list);
      setIndex(list.length - 1);
    })();
  }, [app, mode, state.today, state.weekStartDay, state.appStartDate]);

  useEffect(() => {
    const period = periods[index];
    if (!period) {
      setReport(null);
      return;
    }
    void app.getReport(period).then(setReport);
  }, [app, periods, index, state.activity, state.tasks]);

  const taskName = (id: string): string => (state.tasks as TaskRecord[]).find((t) => t.id === id)?.name ?? '';
  const period = periods[index];
  const isOngoing = period ? period.start <= state.today && state.today <= period.end : false;

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Reports</h1>
      </header>
      <div className="segmented" role="tablist" aria-label="Report type">
        <button type="button" role="tab" aria-selected={mode === 'weekly'} className={mode === 'weekly' ? 'active' : ''} onClick={() => setMode('weekly')}>
          Weekly
        </button>
        <button type="button" role="tab" aria-selected={mode === 'monthly'} className={mode === 'monthly' ? 'active' : ''} onClick={() => setMode('monthly')}>
          Monthly
        </button>
      </div>

      {period && (
        <div className="period-nav">
          <button type="button" aria-label="Previous period" disabled={index <= 0} onClick={() => setIndex(index - 1)}>
            ‹
          </button>
          <span className="period-range">
            {formatMonthDay(period.start)} – {formatMonthDay(period.end)}
            {isOngoing ? ' (in progress)' : ''}
          </span>
          <button type="button" aria-label="Next period" disabled={index >= periods.length - 1} onClick={() => setIndex(index + 1)}>
            ›
          </button>
        </div>
      )}

      {report && !report.periodHasAnyEligibleDate && <p className="empty">No eligible days in this period yet.</p>}
      {report && report.periodHasAnyEligibleDate && report.rows.length === 0 && <p className="empty">No regular tasks yet.</p>}
      {report && report.periodHasAnyEligibleDate && report.rows.length > 0 && (
        <ul className="report-list">
          {report.rows.map((row) => (
            <li key={row.taskId} className="report-row">
              <div className="report-task">{taskName(row.taskId)}</div>
              <div className="report-stats">
                <span>{formatTouched(row)}</span>
                <span>{formatUntouched(row)}</span>
                <span>Last Done: {row.lastDoneDate ?? 'Never'}</span>
                <span>Days Since Last Activity: {row.daysSinceLastActivity}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type { LocalDate };
