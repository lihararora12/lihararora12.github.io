// Naming a dot: the nearest one to the pointer, taken from the same list that placed it.
import { all } from './data';
import { clusters, count, spot, SIDE, GRAB, type Cluster } from '../lib/dots';
import { dayMonth, localToday, scoreText, type Brief } from '../lib/brief';

const root = document.querySelector<HTMLElement>('.kinds')!, tip = root.querySelector<HTMLElement>('.tip')!;
let data: Map<string, Cluster> | undefined, asked = false, touch = false;
export function paint(list: Brief[], mine?: (b: Brief) => boolean) {
  const cs = clusters(list, localToday(), mine); data = new Map(cs.map((c) => [c.key, c]));
  for (const c of cs) { const li = root.querySelector(`[data-kind="${c.key}"]`)!; li.querySelector('svg')!.innerHTML = c.svg + '<g class="hit"></g>'; li.querySelector('.kind-n')!.innerHTML = count(c, Boolean(mine)); }
}
const clear = () => { tip.hidden = true; root.querySelectorAll('.hit').forEach((g) => { g.innerHTML = ''; }); };
function find(e: MouseEvent) {
  const svg = (e.target as Element).closest('svg'), c = data?.get(svg?.closest<HTMLElement>('[data-kind]')?.dataset.kind ?? ''); if (!svg || !c) return;
  const r = svg.getBoundingClientRect(), k = SIDE / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; let best = -1, near = GRAB;
  c.list.forEach((_, i) => { const [a, b] = spot(i), d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = i; } });
  return best < 0 ? undefined : { svg, b: c.list[best], i: best, k };
}
function show(e: MouseEvent) {
  const f = find(e); clear(); root.style.cursor = f ? 'pointer' : ''; if (!f) return;
  const [x, y] = spot(f.i); f.svg.querySelector('.hit')!.innerHTML = `<circle cx="${x}" cy="${y}" r="7.5"/>`;
  const t = document.createElement(touch ? 'a' : 'strong'), p = document.createElement('p'); t.textContent = f.b.title; if (t instanceof HTMLAnchorElement) { t.href = f.b.url; t.className = 'link'; }
  p.textContent = [f.b.score === null ? 'No CVSS score yet' : `CVSS ${scoreText(f.b.score)}`, f.b.x && 'known exploited', f.b.due && `${f.b.due < localToday() ? 'was due' : 'due'} ${dayMonth(f.b.due)}`].filter(Boolean).join(', ');
  tip.replaceChildren(t, p); tip.classList.toggle('press', touch); tip.hidden = false;
  const o = root.getBoundingClientRect(), s = f.svg.getBoundingClientRect(), px = s.left - o.left + x / f.k, py = s.top - o.top + y / f.k;
  tip.style.left = `${Math.max(0, Math.min(o.width - tip.offsetWidth, px + 16 + tip.offsetWidth > o.width ? px - 16 - tip.offsetWidth : px + 16))}px`; tip.style.top = `${py + 14}px`;
}
const load = async () => { if (data || asked) return; asked = true; try { const l = await all(); if (!data) paint(l); } catch { asked = false; } };
root.addEventListener('pointerover', load);
root.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { touch = false; show(e); } });
root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') clear(); });
root.addEventListener('click', async (e) => { if (!(e.target as Element).closest('svg')) return; await load(); if (touch) return show(e); const f = find(e); if (f) location.href = f.b.url; });
