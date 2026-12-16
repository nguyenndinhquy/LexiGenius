import { describe, expect, it } from 'vitest';
import { buildHeatmapWeeks, intensityLevel, localTodayIso } from './charts';

describe('buildHeatmapWeeks', () => {
  // 2026-12-16 is a Wednesday.
  const weeks = buildHeatmapWeeks([{ date: '2026-12-14', count: 5, passed: 4 }], '2026-12-16', 2);

  it('builds Sunday-first columns of 7 days ending in the current week', () => {
    expect(weeks).toHaveLength(2);
    expect(weeks.every((col) => col.length === 7)).toBe(true);
    expect(weeks[0][0].date).toBe('2026-12-06');
    expect(weeks[1][0].date).toBe('2026-12-13');
    expect(weeks[1][6].date).toBe('2026-12-19');
  });

  it('fills counts and marks days after today as future', () => {
    expect(weeks[1][1]).toMatchObject({ date: '2026-12-14', count: 5, passed: 4, future: false });
    expect(weeks[1][3]).toMatchObject({ date: '2026-12-16', future: false });
    expect(weeks[1][4]).toMatchObject({ date: '2026-12-17', count: 0, future: true });
  });
});

describe('intensityLevel', () => {
  it('buckets counts relative to the busiest day', () => {
    expect(intensityLevel(0, 10)).toBe(0);
    expect(intensityLevel(1, 10)).toBe(1);
    expect(intensityLevel(4, 10)).toBe(2);
    expect(intensityLevel(6, 10)).toBe(3);
    expect(intensityLevel(10, 10)).toBe(4);
  });
});

describe('localTodayIso', () => {
  it('uses the local calendar date', () => {
    expect(localTodayIso(new Date(2026, 0, 2, 23, 30))).toBe('2026-01-02');
  });
});
