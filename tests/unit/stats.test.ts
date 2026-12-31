// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { computeRegularStats } from '../../src/domain/stats';

describe('computeRegularStats', () => {
  it('HOME-01: counts distinct touched dates', () => {
    const s = computeRegularStats(
      { createdOn: '2025-01-01' },
      ['2025-01-01', '2025-01-03', '2025-01-05'],
      '2025-01-10',
    );
    expect(s.totalCompletedDays).toBe(3);
    expect(s.lastDoneDate).toBe('2025-01-05');
    expect(s.daysSinceLastActivity).toBe(5);
  });

  it('HOME-02: touched today gives last done today and 0', () => {
    const s = computeRegularStats({ createdOn: '2025-01-01' }, ['2025-01-10'], '2025-01-10');
    expect(s.lastDoneDate).toBe('2025-01-10');
    expect(s.daysSinceLastActivity).toBe(0);
  });

  it('HOME-03: touched yesterday gives 1', () => {
    const s = computeRegularStats({ createdOn: '2025-01-01' }, ['2025-01-09'], '2025-01-10');
    expect(s.daysSinceLastActivity).toBe(1);
  });

  it('HOME-04: never touched, created today gives 0', () => {
    const s = computeRegularStats({ createdOn: '2025-01-10' }, [], '2025-01-10');
    expect(s.totalCompletedDays).toBe(0);
    expect(s.lastDoneDate).toBeNull();
    expect(s.daysSinceLastActivity).toBe(0);
  });

  it('HOME-05: never touched, three days after creation gives 3', () => {
    const s = computeRegularStats({ createdOn: '2025-01-07' }, [], '2025-01-10');
    expect(s.lastDoneDate).toBeNull();
    expect(s.daysSinceLastActivity).toBe(3);
  });

  it('TZ-02: clock set backwards never produces a negative day count', () => {
    const s = computeRegularStats({ createdOn: '2025-01-10' }, ['2025-01-12'], '2025-01-08');
    expect(s.daysSinceLastActivity).toBe(0);
  });

  it('uses only activity on or after creation and ignores future activity defensively', () => {
    const s = computeRegularStats({ createdOn: '2025-01-05' }, ['2025-01-04', '2025-01-06'], '2025-01-10');
    expect(s.totalCompletedDays).toBe(1);
    expect(s.lastDoneDate).toBe('2025-01-06');
    expect(s.daysSinceLastActivity).toBe(4);
  });
});
