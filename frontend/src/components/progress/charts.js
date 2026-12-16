// Pure helpers for the progress charts (kept separate so they're easy to unit test).

const DAY_MS = 86_400_000;

export function isoDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function parseDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function localTodayIso(now = new Date()) {
  return isoDay(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/**
 * Build week columns (Sunday-first) ending at ``todayIso``.
 * Returns ``[{ date, count, passed, future }][]`` — 7 cells per week.
 */
export function buildHeatmapWeeks(entries, todayIso, weeks = 53) {
  const byDate = new Map((entries || []).map((e) => [e.date, e]));
  const today = parseDay(todayIso);
  const weekday = new Date(today).getUTCDay();
  const start = today - (weeks - 1) * 7 * DAY_MS - weekday * DAY_MS;
  const columns = [];
  for (let w = 0; w < weeks; w += 1) {
    const column = [];
    for (let d = 0; d < 7; d += 1) {
      const ms = start + (w * 7 + d) * DAY_MS;
      const date = isoDay(ms);
      const entry = byDate.get(date);
      column.push({
        date,
        count: entry?.count || 0,
        passed: entry?.passed || 0,
        future: ms > today,
      });
    }
    columns.push(column);
  }
  return columns;
}

/** 0 = none, 1..4 = intensity buckets relative to the busiest day. */
export function intensityLevel(count, max) {
  if (!count || !max) return 0;
  const ratio = count / max;
  if (ratio > 0.75) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}
