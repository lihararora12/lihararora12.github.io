import { all } from './data';
import { row, rows, groupBy, worstFirst, fullDay, dayMonth, localToday, topicsOf, haystack, type Brief } from '../lib/brief';
import { tally, published, publishedTable, type Tally } from '../lib/chart';
import { vendors, wheelTable, type Vendor } from '../lib/wheel';
import { ahead, dates, skyline } from '../lib/when';
import { mount } from './wheel';
import { paint } from './dots';
import { plot } from './plot';
import { stack, stackOn, setStackOn, inStack, saved, onChange, paintSaves, paintTopics } from './store';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const due = $('#due'), fresh = $('#fresh'), status = $('#fresh-status');
const tabs = document.querySelectorAll<HTMLButtonElement>('.tabs button');
const limit = 8;
let view = 'all', day = '';
const open = new Set<string>();
const mine = (b: Brief) => !stackOn() || inStack(topicsOf(b));
const nameOf = (t: string) => t.slice(t.indexOf(':') + 1);


// The wheel and the line start from what is built into the page, and are drawn again when the reader picks something.
const turn = mount($('#wheel'), JSON.parse($('#vendors').textContent!) as Vendor[]);
let counts: Tally = JSON.parse($('#tally').textContent!);
const some = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const redrawNew = plot($('#new-chart'), {
  draw: (w, h) => published(counts, localToday(), w, h, day),
  tell: (p) => ({ title: fullDay(p.day), lines: [{ value: String(p.n[0]), label: 'in the 7 days to here', cls: 'ink' }, { value: String(p.n[1]), label: 'of them exploited', cls: 'red' }], more: `${some(counts.days[p.day]?.[0] ?? 0, 'advisory', 'advisories')} on the day itself` }),
  pick: (p) => { if (!counts.days[p.day]) return; day = day === p.day ? '' : p.day; view = 'all'; draw(); },
});
function drawCharts(list: Brief[]) {
  const today = localToday(), on = stackOn() ? mine : undefined, makers = vendors(list, today, on);
  turn.set(makers); $('#wheel-table').innerHTML = wheelTable(makers); paint(list, on);
  counts = tally(list.filter(mine)); $('#new-chart .as-table > div').innerHTML = publishedTable(counts, today); redrawNew();
}
function drawDue(list: Brief[]) {
  const today = localToday(), every = ahead(list, today), show = every.filter(mine), note = $('#due-note');
  $('#skyline').innerHTML = skyline(every, today, stackOn() ? mine : undefined);
  $('#due-title').textContent = `${every.length} ${every.length === 1 ? 'patch' : 'patches'} due`;
  note.hidden = !stackOn(); note.textContent = show.length ? `${show.length} of them ${show.length === 1 ? 'is' : 'are'} for what you run.` : 'None of them are for what you run.';
  due.innerHTML = dates(show, today, open);
}
function drawFresh(list: Brief[]) {
  let show = list.filter((b) => (view === 'saved' ? saved.has(b.url) : mine(b)) && (view !== 'x' || b.x));
  if (day) show = show.filter((b) => b.day === day);
  const groups = [...groupBy(show, (b) => b.day)], days = day ? groups : groups.slice(0, view === 'all' && !stackOn() ? 2 : 10);
  fresh.innerHTML = days.map(([d, l]) => {
    const top = [...l].sort(worstFirst).slice(0, day ? 999 : limit);
    return `<section><h3 class="day">${fullDay(d)}</h3><ol class="rows">${top.map((b) => row(b)).join('')}</ol>${top.length < l.length ? `<button type="button" class="link more" data-day="${d}">All ${l.length} from ${dayMonth(d)}</button>` : ''}</section>`;
  }).join('') || `<div class="empty"><h3>${view === 'saved' ? 'Nothing saved yet' : 'Nothing here'}</h3><p>${view === 'saved' ? 'Use the bookmark beside any advisory to keep it in this browser.' : stackOn() ? 'No recent advisories match what you run.' : 'No advisories match.'}</p></div>`;
  status.textContent = `${show.length} advisories`;
  paintSaves(fresh);
}
function paintBar() {
  const extra = $('#more-picks');
  const shown = new Set([...document.querySelectorAll<HTMLElement>('.picks > [data-topic]')].map((b) => b.dataset.topic));
  extra.replaceChildren(...[...stack].filter((t) => !shown.has(t)).map((t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pick'; b.dataset.topic = t; b.textContent = nameOf(t); return b; }));
  paintTopics();
  const off = $('#stack-off'); off.hidden = stack.size === 0; off.textContent = stackOn() ? 'Show everything' : 'Show only these';
  tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.view === view)));
  $('#day-off').hidden = !day;
}
async function draw() {
  paintBar();
  try { const list = await all(); drawCharts(list); drawDue(list); drawFresh(list); } catch { status.classList.remove('sr-only'); status.textContent = 'The advisory index could not load. The full list still works.'; }
}
tabs.forEach((t) => t.addEventListener('click', () => { view = t.dataset.view!; day = ''; draw(); }));
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-day]');
  if (!b) return;
  day = day === b.dataset.day ? '' : b.dataset.day!; view = 'all';
  draw().then(() => { if (b.classList.contains('more')) $('.fresh-bar').scrollIntoView(); });
});
$('#day-off').addEventListener('click', () => { day = ''; draw(); });
// A stack in the skyline goes to its day and opens it. With a filter on, the day may have nothing of the reader's.
$('#when').addEventListener('click', async (e) => {
  const t = (e.target as Element).closest<HTMLElement>('[data-goto],[data-open]'); if (!t) return;
  const d = t.dataset.goto ?? t.dataset.open!; open.add(d);
  try { drawDue(await all()); } catch { return; }
  const to = document.getElementById(`due-${d}`); if (t.dataset.goto) (to ?? $('#due-note')).scrollIntoView({ block: 'center' }); else to?.querySelectorAll<HTMLElement>('.row a')[6]?.focus({ preventScroll: true });
});
$('#stack-off').addEventListener('click', () => setStackOn(!stackOn()));
onChange(draw);

// Suggestions under the search box. Enter still goes to the full list.
const form = $('.search'), input = form.querySelector('input')!, hits = form.querySelector<HTMLElement>('.hits')!;
input.addEventListener('input', () => turn.find(input.value));
input.addEventListener('input', async () => {
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) { hits.hidden = true; return; }
  const found = (await all()).filter((b) => { const h = haystack(b); return words.every((w) => h.includes(w)); });
  if (input.value.trim().toLowerCase().split(/\s+/).join() !== words.join()) return;
  const rank = found.sort((a, b) => Number((b.name + b.id).toLowerCase().includes(words[0])) - Number((a.name + a.id).toLowerCase().includes(words[0])) || worstFirst(a, b));
  hits.innerHTML = found.length ? `<ol class="rows">${rows(rank.slice(0, 5), undefined, 'name')}</ol><a class="link" href="/advisories/?q=${encodeURIComponent(input.value.trim())}">All ${found.length} matches</a>` : '<p>No advisories match that.</p>';
  hits.hidden = false;
});
document.addEventListener('click', (e) => { if (!form.contains(e.target as Node)) hits.hidden = true; });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hits.hidden = true;
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !(e.target as Element).closest('input,textarea,dialog')) { e.preventDefault(); input.focus(); }
});
// The page was built earlier; the reader's "today" may have moved on, and they may already have a stack.
if (stackOn() || !document.querySelector('.due')?.matches(`[data-built="${localToday()}"]`)) draw(); else paintBar();
