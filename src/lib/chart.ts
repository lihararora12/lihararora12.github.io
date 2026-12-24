// The line charts. Drawn once at build time, and again in the browser at the reader's exact width, from the same functions.
import { dayMonth, daysUntil, type Brief } from './brief';

/** Advisories published per day: [all, exploited]. */
export type Tally = { days: Record<string, [number, number]> };
export function tally(list: Pick<Brief, 'day' | 'x'>[]): Tally {
  const t: Tally = { days: {} };
  for (const b of list) { const d = (t.days[b.day] ??= [0, 0]); d[0]++; if (b.x) d[1]++; }
  return t;
}

export const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
export type Point = { day: string; x: number; n: number[]; y: number[] };
export type Plot = { svg: string; points: Point[]; top: number; bottom: number };

const f = (n: number) => n.toFixed(1);
/** Round tick values, about four of them, whole numbers only. */
export function ticks(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => max / s <= 4.5) ?? 10000;
  const top = Math.max(1, Math.ceil(max / step)) * step;
  return { top, list: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
}
const svg = (w: number, h: number, body: string) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" aria-hidden="true">${body}<g class="cursor"></g></svg>`;
const grid = (list: number[], y: (n: number) => number, l: number, r: number) => list.map((n) => `<path class="${n ? 'grid' : 'base'}" d="M${l} ${f(y(n))}H${f(r)}"/><text class="tick" x="${l - 10}" y="${f(y(n) + 5)}" text-anchor="end">${n}</text>`).join('');
/** A date under the plot for every seventh day counted out from today, thinned where there is no room. */
function dates(from: string, to: string, today: string, x: (d: string) => number, y: number, r: number) {
  const gap = Math.ceil(74 / ((x(addDays(from, 7)) - x(from)) || 1)) * 7;
  let out = '';
  for (let d = addDays(today, -Math.floor(daysUntil(today, from) / gap) * gap); d <= to; d = addDays(d, gap)) if (d !== today && x(d) < r - 14) out += `<text class="tick" x="${f(x(d))}" y="${y}" text-anchor="middle">${dayMonth(d)}</text>`;
  return out + `<text class="tick now" x="${f(Math.min(x(today), r))}" y="${y}" text-anchor="${x(today) > r - 30 ? 'end' : 'middle'}">Today</text>`;
}

/** The total over the `span` days that end on each day. */
export function rolling(days: Tally['days'], today: string, back: number, span: number) {
  return Array.from({ length: back + 1 }, (_, i) => {
    const day = addDays(today, i - back), n = [0, 0];
    for (let k = 0; k < span; k++) { const d = days[addDays(day, -k)]; if (d) { n[0] += d[0]; n[1] += d[1]; } }
    return { day, n };
  });
}
const path = (ps: Point[], i: number) => 'M' + ps.map((p) => `${f(p.x)} ${f(p.y[i])}`).join('L');

/** Advisories published here in the seven days up to each day: all of them in ink, the exploited ones in red. */
export function published(t: Tally, today: string, w: number, h: number, picked = ''): Plot {
  const small = w < 620, rows = rolling(t.days, today, small ? 42 : 90, 7);
  const L = 44, R = w - (small ? 44 : 128), T = 16, B = h - 36, { top, list } = ticks(Math.max(...rows.map((r) => r.n[0])));
  const y = (n: number) => B - (n / top) * (B - T), x = (i: number) => L + (i / (rows.length - 1)) * (R - L);
  const points = rows.map((r, i): Point => ({ ...r, x: x(i), y: r.n.map(y) })), end = points.at(-1)!;
  // The two end labels keep a line apart even when the lines meet.
  const low = Math.min(end.y[1], B - 2), high = Math.min(end.y[0], low - 24);
  const mark = points.find((p) => p.day === picked);
  const body = grid(list, y, L, R) + `<path class="wash ink" d="${path(points, 0)}V${B}H${L}Z"/>`
    + (mark ? `<path class="picked" d="M${f(mark.x)} ${T}V${B}"/>` : '')
    + `<path class="trace" d="${path(points, 0)}"/><path class="trace red" d="${path(points, 1)}"/>`
    + `<circle class="dot ink" cx="${f(end.x)}" cy="${f(end.y[0])}" r="5"/><circle class="dot" cx="${f(end.x)}" cy="${f(end.y[1])}" r="5"/>`
    + (end.n[0] && end.n[0] === end.n[1] ? `<text class="end" x="${f(R + 14)}" y="${f(end.y[0] + 6)}"><tspan>${end.n[0]}</tspan>${small ? '' : ' all exploited'}</text>` : `<text class="end" x="${f(R + 14)}" y="${f(high + 6)}"><tspan>${end.n[0]}</tspan>${small ? '' : ' new'}</text><text class="end" x="${f(R + 14)}" y="${f(low + 6)}"><tspan>${end.n[1]}</tspan>${small ? '' : ' exploited'}</text>`)
    + dates(rows[0].day, today, today, (d) => x(daysUntil(d, rows[0].day)), h - 10, R);
  return { svg: svg(w, h, body), points, top: T, bottom: B };
}

const table = (head: string[], rows: (string | number)[][]) => `<table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export const publishedTable = (t: Tally, today: string) => table(['Date', 'New that day', 'New in 7 days', 'Exploited in 7 days'], rolling(t.days, today, 27, 7).reverse().map((r) => [dayMonth(r.day), t.days[r.day]?.[0] ?? 0, r.n[0], r.n[1]]));
