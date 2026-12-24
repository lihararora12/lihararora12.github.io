// The vendor wheel. One spoke per vendor, gathered by what it mostly makes; vendors with one or two advisories are dots.
import { slug, type Brief } from './brief';
import { home } from './dots';
import { AREAS } from './taxonomy';

/** v name, q link filter, n advisories, x exploited, k deadlines ahead, d the next of them, a kind of product, m the reader runs it. */
export type Vendor = { v: string; q: string; n: number; x: number; k: number; d?: string; a: string; m?: 1 };
/** The same maker written two ways in the advisories. */
const SAME: Record<string, string> = { 'Apache Software Foundation': 'Apache', dromara: 'Dromara', fosrl: 'Fosrl', 'Google Cloud': 'Google', 'Grafana Labs': 'Grafana', 'XWiki SAS': 'XWiki' };
const KINDS = [...AREAS.map((a) => ({ key: a.key, label: a.label })), { key: 'other', label: 'Everything else' }];
const SHORT: Record<string, string> = { network: 'Network', identity: 'Identity', ai: 'AI', cloud: 'Cloud', os: 'OS', web: 'Web', dev: 'Dev tools', data: 'Data', collab: 'Email', industrial: 'Industrial', security: 'Security', enterprise: 'Enterprise', other: 'Other' };
export const kindLabel = (key: string) => KINDS.find((k) => k.key === key)!.label;

export function vendors(list: Brief[], today: string, mine: (b: Brief) => boolean = () => false): Vendor[] {
  const by = new Map<string, Brief[]>();
  for (const b of list) { const v = SAME[b.vendor] ?? b.vendor; (by.get(v) ?? by.set(v, []).get(v)!).push(b); }
  const all = [...by].map(([v, l]): Vendor => {
    const kinds = new Map<string, number>(); for (const b of l) { const k = home(b) ?? 'other'; kinds.set(k, (kinds.get(k) ?? 0) + 1); }
    const due = l.filter((b) => b.due && b.due >= today).map((b) => b.due!).sort();
    return { v, q: [...new Set(l.map((b) => slug(b.vendor)))].join(','), n: l.length, x: l.filter((b) => b.x).length, k: due.length, ...(due.length ? { d: due[0] } : {}), a: [...kinds].sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0]))[0][0], ...(l.some(mine) ? { m: 1 as const } : {}) };
  });
  const size = new Map<string, number>(); for (const s of all) size.set(s.a, (size.get(s.a) ?? 0) + s.n + (s.a === 'other' ? -1e6 : 0));
  return all.sort((p, q) => size.get(q.a)! - size.get(p.a)! || p.a.localeCompare(q.a) || q.n - p.n || q.x - p.x || p.v.localeCompare(q.v));
}

export type Wheel = { svg: string; cx: number; cy: number; ring: number; edge: number; mid: number[]; lit: (on: number[]) => string };
const f = (n: number) => n.toFixed(1);
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TOP = 15; // degrees left open at twelve o'clock for the scale

export function wheel(list: Vendor[], W: number, H: number): Wheel {
  const small = W < 620, cx = W / 2, cy = H / 2, R = small ? Math.min(W, H) / 2 - 3 : Math.min(W, H) / 2 - 104;
  const r = { cell: R * 0.962, tip: R * 0.935, base: R * 0.455, day1: R * 0.432, day0: R * (small ? 0.365 : 0.37) };
  const at = (q: number, a: number): [number, number] => [cx + q * Math.sin((a * Math.PI) / 180), cy - q * Math.cos((a * Math.PI) / 180)];
  const p = (q: number, a: number) => at(q, a).map(f).join(' ');
  const band = (r0: number, r1: number, a0: number, a1: number) => { const big = a1 - a0 > 180 ? 1 : 0; return `M${p(r1, a0)}A${f(r1)} ${f(r1)} 0 ${big} 1 ${p(r1, a1)}L${p(r0, a1)}A${f(r0)} ${f(r0)} 0 ${big} 0 ${p(r0, a0)}Z`; };

  // The more a vendor has, the wider its place. The long tail of one or two advisories shares slivers.
  const BREAK = 1.5, size = list.map((s) => (s.n > 2 ? Math.max(1, Math.min(2.6, 0.55 * Math.sqrt(s.n))) : 0.15)); let units = 0;
  const start = list.map((s, i) => { if (i && s.a !== list[i - 1].a) units += BREAK; const u = units; units += size[i]; return u; });
  const unit = (360 - TOP) / Math.max(units, 20), a0 = start.map((u) => TOP / 2 + u * unit), a1 = a0.map((a, i) => a + size[i] * unit), mid = a0.map((a, i) => (a + a1[i]) / 2);
  const kinds: [number, number][] = []; list.forEach((s, i) => { if (i && s.a === list[i - 1].a) kinds[kinds.length - 1][1] = i; else kinds.push([i, i]); });

  // Counts run from 1 to about 100, so the scale is logarithmic: each ring is roughly three times the one inside it.
  const most = Math.max(10, ...list.map((s) => s.n)), stub = R * 0.03;
  const long = (n: number) => r.base + stub + (Math.log(n) / Math.log(most)) * (r.tip - r.base - stub), wide = (i: number) => Math.min(17, ((unit * size[i] * Math.PI) / 180) * r.base * 0.68);
  const spoke = (i: number) => { const s = list[i], c = s.x ? ' hot' : ''; return s.n > 2
    ? `<path class="spoke${c}" pathLength="1" style="--i:${i}" stroke-width="${f(wide(i))}" d="M${p(r.base + wide(i) / 2, mid[i])}L${p(long(s.n) - wide(i) / 2, mid[i])}"/>`
    : `<path class="speck${c}" style="--i:${i}" stroke-width="${f(small ? 1.2 : 1.7)}" d="M${p(r.base + 1.5, mid[i])}L${p(s.n > 1 ? long(2) - 2 : r.base + 2.5, mid[i])}"/>`; };
  const cell = (i: number) => `<path class="cell${list[i].k ? ' due' : ''}" d="${band(r.cell, R, a0[i] + unit * size[i] * 0.07, a1[i] - unit * size[i] * 0.07)}"/>`;

  const scale = [3, 10, 30, 100].filter((n) => n <= most * 1.1).map((n) => `<path class="ringline" d="M${p(long(n), TOP / 2)}A${f(long(n))} ${f(long(n))} 0 1 1 ${p(long(n), 360 - TOP / 2)}"/><text class="tick" x="${f(cx)}" y="${f(cy - long(n) + 5)}" text-anchor="middle">${n}</text>`).join('');
  const rq = (r.day0 + r.day1) / 2, type = small ? 11 : 15;
  const ring = kinds.map(([i, j], k) => {
    const from = a0[i], to = a1[j], m = (from + to) / 2, arc = (((to - from) * Math.PI) / 180) * rq, key = list[i].a;
    const say = [kindLabel(key), SHORT[key]].find((t) => t.length * type * 0.45 + 5 < arc);
    // Words along the bottom run the other way round, so they are never upside down.
    const low = m > 95 && m < 265, q = rq + (low ? 1 : -1) * type * 0.34, line = low ? `M${p(q, to)}A${f(q)} ${f(q)} 0 0 0 ${p(q, from)}` : `M${p(q, from)}A${f(q)} ${f(q)} 0 0 1 ${p(q, to)}`;
    return `<path class="kindband" data-kind="${key}" d="${band(r.day0, r.day1, from, to)}"/>${say ? `<path id="kw${k}" d="${line}"/><text class="kindtext" font-size="${type}"><textPath href="#kw${k}" startOffset="50%" text-anchor="middle">${say}</textPath></text>` : ''}`;
  }).join('');
  const pitch = ((unit * Math.PI) / 180) * (R + 10), sizeOf = (i: number) => Math.min(17, Math.max(11.5, pitch * size[i] * 0.66));
  // Bigger vendors are named first; a name that would touch one already there is left to the middle of the wheel.
  const placed: { a: number; h: number }[] = [], named = new Set<number>(), px = ((R + 10) * Math.PI) / 180;
  if (!small) for (const i of list.map((_, k) => k).filter((k) => list[k].n > 2).sort((p, q) => Number(list[q].m ?? 0) - Number(list[p].m ?? 0) || list[q].n - list[p].n || list[q].x - list[p].x)) {
    const h = sizeOf(i); if (placed.every((o) => Math.abs(o.a - mid[i]) * px >= (o.h + h) * 0.46)) { placed.push({ a: mid[i], h }); named.add(i); }
  }
  const names = list.map((s, i) => {
    if (!named.has(i)) return '';
    const font = sizeOf(i), a = mid[i], t = (a * Math.PI) / 180, q = R + 9, [x, y] = at(q, a), left = a > 180;
    const room = Math.min(W / 2 / Math.max(Math.abs(Math.sin(t)), 0.01), H / 2 / Math.max(Math.abs(Math.cos(t)), 0.01)) - q, max = Math.floor(room / (font * 0.55));
    return `<text class="spokename${s.x ? ' hot' : ''}${s.m ? ' mine' : ''}" font-size="${f(font)}" x="${f(x)}" y="${f(y)}" dy=".34em" text-anchor="${left ? 'end' : 'start'}" transform="rotate(${f(left ? a + 90 : a - 90)} ${f(x)} ${f(y)})">${esc(s.v.length > max ? s.v.slice(0, max - 1).trimEnd() + '…' : s.v)}</text>`;
  }).join('');
  const body = `${scale}<g class="field">${ring}${list.map((_, i) => spoke(i) + cell(i)).join('')}${names}</g><g class="lit"></g>`;
  return { svg: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="none" aria-hidden="true">${body}</svg>`, cx, cy, ring: r.day1, edge: r.day0, mid, lit: (on) => on.map((i) => spoke(i) + cell(i).replace('class="cell', 'class="cell lit-cell')).join('') };
}
export const wheelTable = (list: Vendor[]) => `<table><thead><tr><th scope="col">Vendor</th><th scope="col">Advisories</th><th scope="col">Exploited</th><th scope="col">Deadlines ahead</th></tr></thead><tbody>${[...list].sort((a, b) => b.n - a.n || a.v.localeCompare(b.v)).map((s) => `<tr><th scope="row"><a class="link" href="/advisories/?vendor=${s.q}">${esc(s.v)}</a></th><td>${s.n}</td><td>${s.x}</td><td>${s.k}</td></tr>`).join('')}</tbody></table>`;
