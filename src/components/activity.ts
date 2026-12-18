import type { Brief } from './briefing';

export function activity(entries: Brief[], dates: string[]) {
  const counts = new Map(dates.map((date) => [date, 0]));
  const totals = { latest: 0, 'act-now': 0, exploited: 0 };
  for (const item of entries) {
    const count = counts.get(item.day);
    if (count === undefined) continue;
    counts.set(item.day, count + 1);
    totals.latest++;
    if (item.priority === 'act-now') totals['act-now']++;
    if (item.exploited) totals.exploited++;
  }
  const maximum = Math.max(1, ...counts.values());
  const heights = Array.from(
    counts.values(),
    (count) => 11 + (78 * count) / maximum,
  );
  const points = heights
    .map((height, i) => i + 0.5 + ',' + (100 - height))
    .join(' ');
  return { counts, totals, heights, points };
}
