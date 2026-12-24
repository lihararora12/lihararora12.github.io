import { all } from './data';
import { row, groupBy, worstFirst, fullDay, countdown, localToday, topicsOf, haystack, slug, type Brief } from '../lib/brief';
import { tally, published, publishedTable, type Tally } from '../lib/chart';
import { plot } from './plot';
import { stack, inStack, saved, onChange, paintSaves } from './store';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const input = $<HTMLInputElement>('.explorer input'), list = $('#list'), more = $('#more'), sort = $<HTMLSelectElement>('#sort');
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-f]');
const PAGE = 100, today = localToday();
const chosen = new Map<string, Set<string>>();
let limit = PAGE;

const set = (key: string, values: string[]) => { if (values.length) chosen.set(key, new Set(values)); else chosen.delete(key); };

// Links shared from the earlier explorer named exact tags. They still work: each becomes an exact match on that tag.
const LEGACY = ['technology', 'weakness', 'impact', 'evidence', 'action', 'priority'];
const params = new URLSearchParams(location.search);
input.value = params.get('q') ?? '';
for (const key of ['x', 'due', 'score', 'watch', 'saved', 'area', 'weakness-type', 'vendor']) set(key, (params.get(key) ?? '').split(',').filter(Boolean));
for (const key of LEGACY) set(key, (params.get(key) ?? '').split(',').filter(Boolean));
if (chosen.get('evidence')?.has('cisa-kev')) { chosen.delete('evidence'); set('x', ['1']); }
if (['score', 'due'].includes(params.get('sort') ?? '')) sort.value = params.get('sort')!;

const tests: Record<string, (b: Brief, v: string) => boolean> = {
  x: (b) => b.x,
  due: (b, v) => Boolean(b.due) && (v === 'past' ? b.due! < today : b.due! >= today),
  score: (b, v) => (b.score ?? 0) >= Number(v),
  watch: (b) => inStack(topicsOf(b)),
  saved: (b) => saved.has(b.url),
  area: (b, v) => b.areas.includes(v),
  'weakness-type': (b, v) => b.families.includes(v),
  technology: (b, v) => b.tech.some((t) => slug(t) === v),
  vendor: (b, v) => slug(b.vendor) === v,
  priority: (b, v) => b.priority === v,
};
const other = (b: Brief, v: string) => `-${slug(b.more)}-`.includes(`-${v}-`);
const matches = (b: Brief, words: string[]) =>
  words.every((w) => haystack(b).includes(w)) && [...chosen].every(([k, vs]) => [...vs].some((v) => (tests[k] ?? other)(b, v)));

// The line follows the filters: whatever the list shows, this is when it was published.
let counts: Tally = JSON.parse($('#tally').textContent!);
const redraw = plot($('#found-chart'), {
  draw: (w, h) => published(counts, today, w, h),
  tell: (p) => ({ title: fullDay(p.day), lines: [{ value: String(p.n[0]), label: 'in the 7 days to here', cls: 'ink' }, { value: String(p.n[1]), label: 'of them exploited', cls: 'red' }] }),
});
function url() {
  const p = new URLSearchParams();
  if (input.value.trim()) p.set('q', input.value.trim());
  for (const [k, v] of chosen) p.set(k, [...v].join(','));
  if (sort.value !== 'new') p.set('sort', sort.value);
  history.replaceState(null, '', location.pathname + (p.size ? `?${p}` : ''));
}
async function draw(keep = false) {
  if (!keep) limit = PAGE;
  url();
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(chosen.get(b.dataset.f!)?.has(b.dataset.v!) ?? false)));
  $('#stack-count').textContent = stack.size ? `${stack.size} chosen` : 'none chosen';
  $('#saved-count').textContent = String(saved.size);
  let data: Brief[];
  try { data = await all(); } catch { $('#count-of').textContent = 'advisories. Search could not load, so this is the full list.'; return; }
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = data.filter((b) => matches(b, words));
  const filtered = words.length > 0 || chosen.size > 0;
  $('#count').textContent = String(found.length);
  $('#count-of').textContent = filtered ? `of ${data.length} advisories${chosen.has('vendor') && found.length ? `, from ${found[0].vendor}` : ''}` : 'advisories';
  $('#clear').hidden = !filtered;
  counts = tally(found); $('#found-chart').hidden = !found.length; $('#found-chart .as-table > div').innerHTML = publishedTable(counts, today); redraw();
  let groups: [string, Brief[]][];
  if (sort.value === 'score') groups = [['', [...found].sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || Number(b.x) - Number(a.x)).slice(0, limit)]];
  else if (sort.value === 'due') {
    // What is still ahead comes first, soonest at the top; then what has passed, most recent first; then no deadline.
    const rank = (b: Brief) => (!b.due ? 2 : b.due < today ? 1 : 0);
    const s = [...found].sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? b.due!.localeCompare(a.due!) : (a.due ?? '').localeCompare(b.due ?? '')) || worstFirst(a, b)).slice(0, limit);
    groups = [...groupBy(s, (b) => (b.due ? `Due ${fullDay(b.due)}, ${countdown(b.due)}` : 'No deadline'))];
  } else groups = [...groupBy([...found].sort((a, b) => b.day.localeCompare(a.day) || worstFirst(a, b)).slice(0, limit), (b) => fullDay(b.day))];
  list.innerHTML = found.length
    ? groups.map(([h, l]) => `<section>${h ? `<h2 class="day">${h}</h2>` : ''}<ol class="rows">${l.map((b) => row(b, today)).join('')}</ol></section>`).join('')
    : `<div class="empty"><h2>No advisories match</h2><p>${chosen.has('watch') && !stack.size ? 'You have not chosen what you run yet.' : chosen.has('saved') && !saved.size ? 'Use the bookmark beside any advisory to keep it in this browser.' : 'Either the filters are too specific, or security has finally been solved. Probably the filters.'}</p></div>`;
  more.hidden = found.length <= limit;
  more.textContent = `Show more of the ${found.length - limit} left`;
  paintSaves(list);
}
buttons.forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.f!, v = b.dataset.v!, now = new Set(chosen.get(k));
  if (k === 'due' && !now.has(v)) now.clear();
  if (!now.delete(v)) now.add(v);
  set(k, [...now]); draw();
}));
input.addEventListener('input', () => draw());
input.form!.addEventListener('submit', (e) => e.preventDefault());
sort.addEventListener('change', () => draw());
more.addEventListener('click', () => { limit += PAGE; draw(true); });
$('#clear').addEventListener('click', () => { chosen.clear(); input.value = ''; draw(); input.focus(); });
document.addEventListener('keydown', (e) => { if (e.key === '/' && !e.metaKey && !e.ctrlKey && !(e.target as Element).closest('input,textarea,select,dialog')) { e.preventDefault(); input.focus(); } });
onChange(() => draw(true));
if (matchMedia('(max-width:900px)').matches) $<HTMLDetailsElement>('.filters').open = false;
// The full list is already on the page. Only redraw when something narrows it.
if (location.search) draw(); else { $('#stack-count').textContent = stack.size ? `${stack.size} chosen` : 'none chosen'; $('#saved-count').textContent = String(saved.size); }
