import { all } from './data';
import { row, worstFirst, type Brief } from '../lib/brief';
import { layout, lines, fits, labelOf, type Trip, type Pick } from '../lib/map';
import { onChange, paintSaves } from './store';

const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const trips: Trip[] = JSON.parse($('#map-data').textContent!);
const box = $<HTMLElement>('#map'), svg = $<SVGElement>('#map svg'), says = $('#map-says'), clear = $<HTMLButtonElement>('#map-clear');
const start = $<HTMLElement>('#map-list'), found = $<HTMLElement>('#map-found');
const stops = [...box.querySelectorAll<HTMLButtonElement>('.stop')], tabs = document.querySelectorAll<HTMLButtonElement>('.map-bar .tabs button');
const NAMES = ['from', 'by', 'to'], SHOW = 12;
let pick: Pick = ['', '', ''], onlyX = false, limit = SHOW, shape = layout(trips, box.clientWidth);

function read() {
  const p = new URLSearchParams(location.search);
  pick = NAMES.map((n, i) => { const v = p.get(n) ?? ''; return stops.some((s) => s.dataset.stage === String(i) && s.dataset.key === v) ? v : ''; }) as Pick;
  onlyX = p.get('x') === '1'; limit = SHOW;
}
/** The number beside a stop answers "how many would I see if I picked this?", so it ignores the pick in its own column. */
const through = (stage: number, key: string, p: Pick) => { const q = [...p] as Pick; q[stage] = key; return trips.reduce((s, t) => s + (fits(t, q) ? (onlyX ? t[4] : t[3]) : 0), 0); };

function paint(p: Pick, travel = false) {
  svg.setAttribute('viewBox', `0 0 ${shape.w} ${shape.h}`);
  svg.innerHTML = lines(shape, trips, p, onlyX);
  svg.classList.toggle('travel', travel);
  for (const s of stops) {
    const i = Number(s.dataset.stage), n = through(i, s.dataset.key!, p);
    s.querySelector('b')!.textContent = String(n);
    s.classList.toggle('off', n === 0 || Boolean(p[i] && p[i] !== s.dataset.key));
    s.setAttribute('aria-pressed', String(pick[i] === s.dataset.key));
  }
}
async function draw(travel = true) {
  const picked = pick.some(Boolean);
  paint(pick, travel && (picked || onlyX));
  tabs.forEach((t) => t.setAttribute('aria-pressed', String((t.dataset.x === '1') === onlyX)));
  const mine = trips.filter((t) => fits(t, pick)), n = mine.reduce((s, t) => s + t[3], 0), x = mine.reduce((s, t) => s + t[4], 0);
  says.textContent = !picked ? 'Pick any stop to follow its lines.' : onlyX ? `${x} known exploited` : `${n} ${n === 1 ? 'advisory' : 'advisories'}, ${x || 'none'} known exploited`;
  clear.hidden = !picked; start.hidden = picked; found.hidden = !picked;
  if (!picked) return;
  let list: Brief[]; const now = pick.join();
  try { list = await all(); } catch { found.innerHTML = '<p>The advisories could not load.</p>'; return; }
  if (now !== pick.join()) return;
  const show = list.filter((b) => { const t = b.trip?.split(' '); return t && pick.every((k, i) => !k || t[i] === k) && (!onlyX || b.x); }).sort((a, b) => worstFirst(a, b) || b.day.localeCompare(a.day));
  found.innerHTML = `<h2>${pick.map((k, i) => (k ? labelOf(i, k) : '')).filter(Boolean).join(' → ')}</h2>` + (show.length
    ? `<ol class="rows">${show.slice(0, limit).map((b) => row(b)).join('')}</ol>${show.length > limit ? `<button type="button" class="btn" data-all>Show all ${show.length}</button>` : ''}`
    : '<p class="empty">No advisories make this journey.</p>');
  paintSaves(found);
}
function go(next: Pick, x = onlyX) {
  pick = next; onlyX = x; limit = SHOW;
  const p = new URLSearchParams(); pick.forEach((k, i) => { if (k) p.set(NAMES[i], k); }); if (onlyX) p.set('x', '1');
  history.replaceState(null, '', location.pathname + (p.size ? `?${p}` : ''));
  draw();
}
for (const s of stops) {
  const i = Number(s.dataset.stage), key = s.dataset.key!;
  s.addEventListener('click', () => { const next = [...pick] as Pick; next[i] = next[i] === key ? '' : key; go(next); });
  // Pointing at a stop previews its lines, until something is picked.
  s.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !pick.some(Boolean)) { const p: Pick = ['', '', '']; p[i] = key; paint(p); } });
  s.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !pick.some(Boolean)) paint(pick); });
}
tabs.forEach((t) => t.addEventListener('click', () => go(pick, t.dataset.x === '1')));
clear.addEventListener('click', () => go(['', '', '']));
start.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('[data-trip]');
  if (!a || e.metaKey || e.ctrlKey) return;
  e.preventDefault(); go(a.dataset.trip!.split(' ') as Pick, Boolean(a.dataset.only)); $('.map-bar').scrollIntoView({ block: 'start' });
});
found.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-all]')) { limit = 9999; draw(false); } });
onChange(() => paintSaves(found));
new ResizeObserver(() => { if (Math.abs(box.clientWidth - shape.w) > 1) { shape = layout(trips, box.clientWidth); paint(pick); } }).observe(box);
read(); draw(false);
// On a narrow screen the map is wider than the page, so a shared link opens at the stop it names.
const named = [...pick].reverse().findIndex(Boolean), pan = $<HTMLElement>('.map-pan');
if (named > -1 && pan.scrollWidth > pan.clientWidth) { const s = stops.find((s) => s.getAttribute('aria-pressed') === 'true' && s.dataset.stage === String(2 - named)); if (s && 2 - named > 0) pan.scrollLeft = s.getBoundingClientRect().left + pan.scrollLeft - (pan.clientWidth - s.offsetWidth) / 2; }
