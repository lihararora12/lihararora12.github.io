// Geometry for the attack map. Drawn once at build time, and again in the browser at the reader's exact width.
import { AREAS, FAMILIES, OUTCOMES } from './taxonomy';

/** [area, weakness, outcome, how many advisories, how many of those are known to be exploited] */
export type Trip = [string, string, string, number, number];
export type Pick = [string, string, string];
export const STAGES = [AREAS, FAMILIES, OUTCOMES] as const;
export const labelOf = (stage: number, key: string) => STAGES[stage].find((r) => r.key === key)!.label;
export const fits = (t: Trip, pick: Pick) => pick.every((k, i) => !k || t[i] === k);

const PX = 0.6, LEAST = 52, GAP = 12, SIGN = 236, BEND = 14;
type Stop = { key: string; stage: number; n: number; y: number; h: number };
type Edge = { a: Stop; b: Stop; n: number; x: number; ya: number; yb: number; shift: number };
export type Layout = { stops: Stop[]; edges: Edge[]; w: number; h: number; at: [number, number][] };

export function layout(trips: Trip[], w: number): Layout {
  // Order the stops so that lines cross as little as possible: outcomes by size, then each earlier column by where its lines go.
  const count = (i: number, key: string) => trips.reduce((s, t) => s + (t[i] === key ? t[3] : 0), 0);
  const rank = (i: number, order: string[]) => {
    const pull = (key: string) => { let s = 0, n = 0; for (const t of trips) if (t[i] === key) { s += order.indexOf(t[i + 1] as string) * t[3]; n += t[3]; } return s / n; };
    return STAGES[i].map((r) => r.key).filter((k) => count(i, k)).sort((a, b) => pull(a) - pull(b));
  };
  const outs = OUTCOMES.map((r) => r.key).filter((k) => count(2, k)).sort((a, b) => count(2, b) - count(2, a));
  const mids = rank(1, outs), froms = rank(0, mids);
  const columns = [froms, mids, outs].map((keys, stage) => keys.map((key): Stop => { const n = count(stage, key); return { key, stage, n, y: 0, h: Math.max(n * PX, LEAST) }; }));
  const h = Math.max(...columns.map((c) => c.reduce((s, x) => s + x.h, 0) + GAP * (c.length - 1)));
  for (const c of columns) { const gap = (h - c.reduce((s, x) => s + x.h, 0)) / (c.length - 1); let y = 0; for (const s of c) { s.y = y; y += s.h + gap; } }

  // Where each column's lines leave and arrive. The middle signs are as wide as their names.
  const left = 236, right = 236, mid = (left + w - right) / 2;
  const at: Layout['at'] = [[left - 18, left], [mid - SIGN / 2, mid + SIGN / 2], [w - right, w - right + 18]];
  const edges: Edge[] = [];
  for (const i of [0, 1]) for (const a of columns[i]) for (const b of columns[i + 1]) {
    let n = 0, x = 0; for (const t of trips) if (t[i] === a.key && t[i + 1] === b.key) { n += t[3]; x += t[4]; }
    if (n) edges.push({ a, b, n, x, ya: 0, yb: 0, shift: 0 });
  }
  // Stack the lines at each stop in the order of the stops they lead to.
  for (const c of columns) for (const s of c) for (const end of ['a', 'b'] as const) {
    const mine = edges.filter((e) => e[end] === s).sort((p, q) => (end === 'a' ? p.b.y - q.b.y : p.a.y - q.a.y));
    let y = s.y + (s.h - s.n * PX) / 2;
    for (const e of mine) { if (end === 'a') e.ya = y; else e.yb = y; y += e.n * PX; }
  }
  // Lines falling the same way start their diagonal in turn, so they run side by side instead of on top of each other.
  for (const i of [0, 1]) for (const a of columns[i]) {
    const out = edges.filter((e) => e.a === a), down = out.filter((e) => e.yb > e.ya).reverse(), up = out.filter((e) => e.yb <= e.ya);
    for (const l of [down, up]) { let x = 0; for (const e of l) { e.shift = x; x += e.n * PX * 0.45 + 3; } }
  }
  return { stops: columns.flat(), edges, w, h, at };
}

/** One line: level, a diagonal at 45 degrees where there is room, then level again. */
function track(l: Layout, e: Edge, from: number, width: number) {
  const x0 = l.at[e.a.stage][1], x1 = l.at[e.b.stage][0], y0 = e.ya + from + width / 2, y1 = e.yb + from + width / 2;
  const dy = y1 - y0, room = x1 - x0;
  if (Math.abs(dy) < 2) return `M${x0} ${y0.toFixed(1)}L${x1} ${y1.toFixed(1)}`;
  const run = Math.min(Math.abs(dy), room * 0.72), lead = Math.min(14 + e.shift, room - run - 14);
  const p = x0 + lead, q = p + run, len = Math.hypot(run, dy), b = Math.min(BEND, len / 2.2, lead), ux = (run / len) * b, uy = (dy / len) * b;
  const f = (n: number) => n.toFixed(1);
  return `M${x0} ${f(y0)}L${f(p - b)} ${f(y0)}Q${f(p)} ${f(y0)} ${f(p + ux)} ${f(y0 + uy)}L${f(q - ux)} ${f(y1 - uy)}Q${f(q)} ${f(y1)} ${f(q + b)} ${f(y1)}L${x1} ${f(y1)}`;
}

/** The lines as SVG: a quiet grey map with the exploited journeys in red. A pick draws its own journeys over it in black. */
export function lines(l: Layout, trips: Trip[], pick: Pick, onlyX: boolean) {
  const some = pick.some(Boolean) || onlyX, big = [...l.edges].sort((a, b) => b.n - a.n);
  const wide = (n: number) => Math.max(n * PX, 1.1);
  const stroke = (cls: string, d: string, w: number) => `<path class="${cls}" d="${d}" stroke-width="${w.toFixed(1)}"/>`;
  const base = big.map((e) => stroke('gap', track(l, e, 0, wide(e.n)), wide(e.n) + 1.6) + stroke(some ? 'pale' : 'calm', track(l, e, 0, wide(e.n)), wide(e.n))).join('');
  const over: string[] = [], reds: string[] = [];
  for (const e of big) {
    let n = 0, x = 0;
    for (const t of trips) if (t[e.a.stage] === e.a.key && t[e.b.stage] === e.b.key && fits(t, pick)) { n += t[3]; x += t[4]; }
    const red = wide(x), black = onlyX ? 0 : n - x;
    if (pick.some(Boolean) && black) over.push(stroke('gap', track(l, e, x * PX, wide(black)), wide(black) + 2), stroke('ink', track(l, e, x * PX, wide(black)), wide(black)));
    if (x) reds.push(stroke('gap', track(l, e, 0, red), red + 1.6), stroke('red', track(l, e, 0, red), Math.max(red, 1.6)));
  }
  return `<g>${base}</g><g class="over">${over.join('')}${reds.join('')}</g>`;
}
