import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { addDays, compareDates, diffDays, daysInMonth, formatMonthDay, monthOf, weekdayOf, type LocalDate } from '../../domain/localDate';

export const HISTORY_UNLOCK_HOLD_MS = 3000;
export const HISTORY_AUTO_LOCK_MS = 3 * 60 * 1000;

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * History screen with the temporary History Unlock mode (PRD §7, D-015/D-022).
 * Unlock state lives only in this component's memory; leaving the screen, backgrounding,
 * closing the app or restarting always returns to locked.
 */
export function HistoryScreen({ onBackHome }: { onBackHome: () => void }) {
  const { app, state, act } = useApp();
  const { today, weekStartDay, tasks, activity } = state;

  const [cursor, setCursor] = useState(() => monthOf(today));
  const [selected, setSelected] = useState<LocalDate>(today);
  const [unlocked, setUnlocked] = useState(false);
  const autoLockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdingRef = useRef(false);

  const lock = useCallback(() => {
    setUnlocked(false);
    if (autoLockTimer.current) clearTimeout(autoLockTimer.current);
    autoLockTimer.current = null;
  }, []);

  const resetAutoLock = useCallback(() => {
    if (autoLockTimer.current) clearTimeout(autoLockTimer.current);
    autoLockTimer.current = setTimeout(() => setUnlocked(false), HISTORY_AUTO_LOCK_MS);
  }, []);

  // Any interaction while unlocked resets the 3-minute inactivity timer.
  const onUserActivity = useCallback(() => {
    if (unlocked) resetAutoLock();
  }, [unlocked, resetAutoLock]);

  // Leaving the History screen locks immediately; timers are cleared on unmount.
  useEffect(() => {
    return () => {
      if (autoLockTimer.current) clearTimeout(autoLockTimer.current);
      if (holdTimer.current) clearTimeout(holdTimer.current);
    };
  }, []);

  // Backgrounding / closing the app locks immediately.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') lock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    let removeNative: (() => void) | undefined;
    void (async () => {
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (!Capacitor.isNativePlatform()) return;
        const { App } = await import('@capacitor/app');
        const handle = await App.addListener('appStateChange', (s) => {
          if (!s.isActive) lock();
        });
        removeNative = () => void handle.remove();
      } catch {
        // Web/test environment: visibilitychange covers it.
      }
    })();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeNative?.();
    };
  }, [lock]);

  const startHold = () => {
    if (unlocked) return;
    holdingRef.current = true;
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => {
      holdingRef.current = false;
      setUnlocked(true);
      resetAutoLock();
    }, HISTORY_UNLOCK_HOLD_MS);
  };
  const cancelHold = () => {
    if (holdingRef.current && holdTimer.current) clearTimeout(holdTimer.current);
    holdingRef.current = false;
  };

  // A future date is never editable; today is editable while locked; past dates require unlock.
  const canEdit = (date: LocalDate) => {
    if (compareDates(date, today) > 0) return false;
    if (date === today) return true;
    return unlocked;
  };

  const regularTasks = useMemo(() => tasks.filter((t) => t.sectionKind === 'regular'), [tasks]);
  const touchedByDate = useMemo(() => {
    const map = new Map<LocalDate, Set<string>>();
    for (const a of activity) {
      const set = map.get(a.activityDate) ?? new Set<string>();
      set.add(a.taskId);
      map.set(a.activityDate, set);
    }
    return map;
  }, [activity]);

  const { year, month } = cursor;
  const firstDay = `${year}-${String(month).padStart(2, '0')}-01`;
  const leadingBlanks = (weekdayOf(firstDay) - weekStartDay + 7) % 7;
  const totalDays = daysInMonth(year, month);
  const cells: (LocalDate | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => addDays(firstDay, i)),
  ];

  const moveMonth = (delta: number) => {
    const d = addDays(firstDay, delta < 0 ? -1 : daysInMonth(year, month));
    setCursor(monthOf(d));
  };

  const selectedEntries = regularTasks
    .filter((t) => compareDates(t.createdOn, selected) <= 0)
    .map((task) => ({ task, touched: touchedByDate.get(selected)?.has(task.id) ?? false }));
  const selectedIsFuture = compareDates(selected, today) > 0;
  const selectedEditable = canEdit(selected);

  return (
    <div
      className="screen"
      onPointerDown={onUserActivity}
      onKeyDown={onUserActivity}
      onTouchStart={onUserActivity}
    >
      <header className="screen-header">
        <h1>History</h1>
        <div className={`lock-status ${unlocked ? 'unlocked' : 'locked'}`} role="status">
          {unlocked ? 'Editing enabled' : 'History is locked'}
        </div>
      </header>

      <div className="lock-controls">
        {unlocked ? (
          <button type="button" onClick={lock}>
            Lock now
          </button>
        ) : (
          <button
            type="button"
            className="hold-button"
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold();
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') cancelHold();
            }}
          >
            Press and hold for 3 seconds to unlock editing
          </button>
        )}
      </div>

      <div className="calendar">
        <div className="calendar-header">
          <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>
            ‹
          </button>
          <span className="calendar-title">
            {MONTH_NAMES[month - 1]} {year}
          </span>
          <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}>
            ›
          </button>
        </div>
        <div className="calendar-grid" role="grid">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={`h${i}`} className="calendar-weekday" role="columnheader">
              {WEEKDAY_LABELS[(weekStartDay + i) % 7]}
            </div>
          ))}
          {cells.map((date, i) =>
            date === null ? (
              <div key={`b${i}`} className="calendar-cell blank" />
            ) : (
              (() => {
                const hasActivity = (touchedByDate.get(date)?.size ?? 0) > 0;
                const isFuture = compareDates(date, today) > 0;
                const classes = ['calendar-cell'];
                if (date === selected) classes.push('selected');
                if (date === today) classes.push('today');
                if (isFuture) classes.push('future');
                if (hasActivity) classes.push('has-activity');
                return (
                  <button
                    key={date}
                    type="button"
                    role="gridcell"
                    className={classes.join(' ')}
                    aria-label={`${formatMonthDay(date)}${hasActivity ? ', has activity' : ''}`}
                    aria-pressed={date === selected}
                    disabled={isFuture}
                    onClick={() => setSelected(date)}
                  >
                    {Number(date.slice(8))}
                    {hasActivity && <span className="activity-dot" aria-hidden="true" />}
                  </button>
                );
              })()
            ),
          )}
        </div>
      </div>

      <section className="day-panel" aria-label="Selected day">
        <h2>{formatMonthDay(selected)}</h2>
        {selectedIsFuture && <p className="empty">Future dates cannot be edited.</p>}
        {!selectedIsFuture && !selectedEditable && <p className="note">Read-only. Press and hold the unlock control to edit past dates.</p>}
        {!selectedIsFuture && selected !== today && selectedEditable && <p className="note">Editing enabled for this past date.</p>}
        {!selectedIsFuture && selectedEntries.length === 0 && <p className="empty">No regular tasks existed on this date.</p>}
        {!selectedIsFuture && selectedEntries.length > 0 && (
          <ul className={`task-list ${selectedEditable ? '' : 'faded'}`}>
            {selectedEntries.map(({ task, touched }) => (
              <li key={task.id} className="task-row">
                <label className="task-check">
                  <input
                    type="checkbox"
                    checked={touched}
                    disabled={!selectedEditable}
                    aria-label={`Touched on ${selected}: ${task.name}`}
                    onChange={(e) => void act(() => app.setRegularActivity(task.id, selected, e.target.checked))}
                  />
                  <span className="task-name">{task.name}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button type="button" className="link-button" onClick={onBackHome}>
        Back to Home
      </button>
    </div>
  );
}

export { diffDays };
