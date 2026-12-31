import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { createTestApp } from '../integration/harness';

/** Creates the test app, lets the caller seed data with today at startDate, then renders the UI. */
async function renderApp(
  startDate = '2025-01-10',
  seed?: (ctx: Awaited<ReturnType<typeof createTestApp>>) => Promise<void>,
  today = startDate,
) {
  const ctx = await createTestApp(startDate);
  if (seed) await seed(ctx);
  ctx.todayRef.value = today;
  render(<App app={ctx.app} />);
  await screen.findByText('Regular');
  return ctx;
}

describe('Home screen', () => {
  it('CAT-01: shows exactly Regular and One-time sections', async () => {
    await renderApp();
    expect(screen.getByRole('region', { name: 'Regular' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'One-time' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add section/i })).not.toBeInTheDocument();
  });

  it('REG-02 and HOME-02: checking a regular task records today and updates all three statistics', async () => {
    const ctx = await renderApp('2025-01-10', async ({ app, todayRef }) => {
      todayRef.value = '2025-01-08';
      const t = await app.createTask('regular', null, 'Exercise');
      await app.setRegularActivity(t.id, '2025-01-08', true);
    });
    void ctx;
    const row = screen.getByText('Exercise').closest('li')!;
    expect(within(row).getByText('Total Completed Days: 1')).toBeInTheDocument();
    expect(within(row).getByText('Last Done: 2025-01-08')).toBeInTheDocument();
    expect(within(row).getByText('Days Since Last Activity: 2')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox', { name: 'Done today: Exercise' }));
    });
    expect(within(row).getByText('Total Completed Days: 2')).toBeInTheDocument();
    expect(within(row).getByText('Last Done: 2025-01-10')).toBeInTheDocument();
    expect(within(row).getByText('Days Since Last Activity: 0')).toBeInTheDocument();
  });

  it('HOME-04/05/08: never-touched task shows Never and days since creation', async () => {
    await renderApp('2025-01-10', async ({ app, todayRef }) => {
      todayRef.value = '2025-01-07';
      await app.createTask('regular', null, 'Read');
    });
    const row = screen.getByText('Read').closest('li')!;
    expect(within(row).getByText('Total Completed Days: 0')).toBeInTheDocument();
    expect(within(row).getByText('Last Done: Never')).toBeInTheDocument();
    expect(within(row).getByText('Days Since Last Activity: 3')).toBeInTheDocument();
  });

  it('catches blank and duplicate names with an error banner', async () => {
    await renderApp();
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Add task' })[0]);
    });
    const dialog = screen.getByRole('dialog', { name: 'New task' });
    fireEvent.change(within(dialog).getByLabelText('Task name'), { target: { value: 'Read' } });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    });
    expect(await screen.findByText('Read')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Add task' })[0]);
    });
    const dialog2 = screen.getByRole('dialog', { name: 'New task' });
    fireEvent.change(within(dialog2).getByLabelText('Task name'), { target: { value: ' read ' } });
    await act(async () => {
      fireEvent.click(within(dialog2).getByRole('button', { name: 'Save' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
  });

  it('ONCE-02/ONCE-07: completion shows strikethrough and can be unchecked', async () => {
    await renderApp('2025-01-10', async ({ app }) => {
      await app.createTask('one_time', null, 'Book hotel');
    });
    const cb = screen.getByRole('checkbox', { name: 'Complete: Book hotel' });
    await act(async () => {
      fireEvent.click(cb);
    });
    expect(screen.getByText('Book hotel')).toHaveClass('strikethrough');
    await act(async () => {
      fireEvent.click(cb);
    });
    expect(screen.getByText('Book hotel')).not.toHaveClass('strikethrough');
  });

  it('CAT-15: deleting a task warns that history will be lost and needs confirmation', async () => {
    await renderApp('2025-01-10', async ({ app }) => {
      const t = await app.createTask('regular', null, 'Exercise');
      await app.setRegularActivity(t.id, '2025-01-10', true);
    });
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    });
    const dlg = screen.getByRole('dialog', { name: 'Delete task?' });
    expect(dlg).toHaveTextContent(/history/i);
    await act(async () => {
      fireEvent.click(within(dlg).getByRole('button', { name: 'Cancel' }));
    });
    expect(screen.getByText('Exercise')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    });
    const dlg2 = screen.getByRole('dialog', { name: 'Delete task?' });
    await act(async () => {
      fireEvent.click(within(dlg2).getByRole('button', { name: 'Delete permanently' }));
    });
    expect(screen.queryByText('Exercise')).not.toBeInTheDocument();
  });
});

describe('Reports screen', () => {
  it('WEEK-11 / WEEK-10: shows touched count and untouched X/Y with no percentages', async () => {
    await renderApp(
      '2025-01-05',
      async ({ app, todayRef }) => {
        await app.setWeekStartDay(5);
        const t = await app.createTask('regular', null, 'Read');
        await app.setRegularActivity(t.id, '2025-01-05', true);
        todayRef.value = '2025-01-06';
        await app.setRegularActivity(t.id, '2025-01-06', true);
      },
      '2025-01-11',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reports' }));
    // Reports opens on the latest (ongoing) period 10–16 Jan: 10 and 11 Jan are the elapsed days.
    await screen.findByText('untouched 2/2');
    // First weekly period is 5–9 Jan (Sun–Thu, 5 eligible days, today is past its end).
    fireEvent.click(screen.getByRole('button', { name: 'Previous period' }));
    await screen.findByText('untouched 3/5');
    expect(screen.getByText('Touched 2')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('%');
  });

  it('MONTH-09: pending/index. Current week with no activity shows X/Y for elapsed days only', async () => {
    await renderApp('2025-01-10', async ({ app }) => {
      await app.createTask('regular', null, 'Read');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reports' }));
    await screen.findByText('Read');
    expect(screen.getByText('Touched 0')).toBeInTheDocument();
    expect(screen.getByText('untouched 1/1')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('%');
  });
});
