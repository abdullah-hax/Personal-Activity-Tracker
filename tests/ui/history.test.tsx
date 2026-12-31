import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/app/App';
import { createTestApp } from '../integration/harness';
import { HISTORY_AUTO_LOCK_MS, HISTORY_UNLOCK_HOLD_MS } from '../../src/features/history/HistoryScreen';

type Ctx = Awaited<ReturnType<typeof createTestApp>>;

async function openHistory(
  startDate = '2025-01-10',
  today = '2025-01-12',
  seed?: (ctx: Ctx) => Promise<void>,
) {
  const ctx = await createTestApp(startDate);
  if (seed) await seed(ctx);
  ctx.todayRef.value = today;
  render(<App app={ctx.app} />);
  // act + microtask flush works under fake timers too (findBy/waitFor would time out).
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'History' }));
  await act(async () => {});
  expect(screen.getByRole('heading', { name: 'History' })).toBeInTheDocument();
  return ctx;
}

async function holdUnlock() {
  const btn = screen.getByRole('button', { name: /press and hold for 3 seconds/i });
  fireEvent.pointerDown(btn);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(HISTORY_UNLOCK_HOLD_MS);
  });
  fireEvent.pointerUp(btn);
}

afterEach(() => {
  vi.useRealTimers();
});

describe('History lock/unlock lifecycle (HIST-*)', () => {
  it('HIST-09: opens locked; past dates show faded read-only task list', async () => {
    await openHistory('2025-01-10', '2025-01-12', async ({ app }) => {
      const t = await app.createTask('regular', null, 'Exercise');
      await app.setRegularActivity(t.id, '2025-01-10', true);
    });
    expect(screen.getByText('History is locked')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('gridcell', { name: /10 Jan 2025/ }));
    const cb = screen.getByRole('checkbox', { name: 'Touched on 2025-01-10: Exercise' });
    expect(cb).toBeChecked();
    expect(cb).toBeDisabled();
    expect(cb.closest('ul')).toHaveClass('faded');
  });

  it('HIST-19: today is editable while locked; HIST-16: future dates are not editable', async () => {
    await openHistory('2025-01-10', '2025-01-12', async ({ app }) => {
      await app.createTask('regular', null, 'Exercise');
    });
    // selected date defaults to today (12 Jan)
    const todayCb = screen.getByRole('checkbox', { name: 'Touched on 2025-01-12: Exercise' });
    expect(todayCb).toBeEnabled();
    await act(async () => {
      fireEvent.click(todayCb);
    });
    expect(todayCb).toBeChecked();
    expect(screen.getByRole('gridcell', { name: /13 Jan 2025/ })).toBeDisabled();
  });

  it('HIST-10: holding the unlock control for 3 seconds unlocks editing past dates', async () => {
    vi.useFakeTimers();
    const ctx = await openHistory('2025-01-10', '2025-01-12', async ({ app }) => {
      await app.createTask('regular', null, 'Exercise');
    });
    fireEvent.click(screen.getByRole('gridcell', { name: /10 Jan 2025/ }));
    expect(screen.getByRole('checkbox', { name: 'Touched on 2025-01-10: Exercise' })).toBeDisabled();

    // A short press does nothing.
    fireEvent.pointerDown(screen.getByRole('button', { name: /press and hold/i }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    fireEvent.pointerUp(screen.getByRole('button', { name: /press and hold/i }));
    expect(screen.queryByText('Editing enabled')).not.toBeInTheDocument();

    await holdUnlock();
    expect(screen.getByText('Editing enabled')).toBeInTheDocument();
    const cb = screen.getByRole('checkbox', { name: 'Touched on 2025-01-10: Exercise' });
    expect(cb).toBeEnabled();
    await act(async () => {
      fireEvent.click(cb);
    });
    let day!: Awaited<ReturnType<typeof ctx.app.getHistoryForDate>>;
    await act(async () => {
      day = await ctx.app.getHistoryForDate('2025-01-10');
    });
    expect(day.entries[0].touched).toBe(true);
  });

  it('HIST-11/12: auto-locks after 3 minutes of inactivity and resets on interaction', async () => {
    vi.useFakeTimers();
    await openHistory();
    await holdUnlock();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(HISTORY_AUTO_LOCK_MS - 60_000);
    });
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'History' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    });
    expect(screen.getByText('Editing enabled')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.getByText('History is locked')).toBeInTheDocument();
  });

  it('HIST-13: manual lock returns to read-only immediately', async () => {
    vi.useFakeTimers();
    await openHistory();
    await holdUnlock();
    fireEvent.click(screen.getByRole('button', { name: 'Lock now' }));
    expect(screen.getByText('History is locked')).toBeInTheDocument();
  });

  it('HIST-18: leaving the History screen locks it on return', async () => {
    vi.useFakeTimers();
    await openHistory();
    await holdUnlock();
    expect(screen.getByText('Editing enabled')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    await act(async () => {});
    expect(screen.getByText('Regular')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    await act(async () => {});
    expect(screen.getByRole('heading', { name: 'History' })).toBeInTheDocument();
    expect(screen.getByText('History is locked')).toBeInTheDocument();
  });

  it('HIST-14: backgrounding the app locks History immediately', async () => {
    vi.useFakeTimers();
    await openHistory();
    await holdUnlock();
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText('History is locked')).toBeInTheDocument();
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  });

  it('HIST-06: future dates are shown but disabled and cannot be selected', async () => {
    await openHistory('2025-01-10', '2025-01-12');
    expect(screen.getByRole('gridcell', { name: /20 Jan 2025/ })).toBeDisabled();
  });

  it('HIST-03/08: month navigation crosses year boundary and respects week start', async () => {
    await openHistory('2025-12-20', '2025-12-31', async ({ app }) => {
      await app.setWeekStartDay(6);
    });
    expect(screen.getByText('December 2025')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Sat');
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('December 2025')).toBeInTheDocument();
  });
});
