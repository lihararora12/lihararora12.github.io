import { all } from './data';
import { row, groupBy, worstFirst, fullDay, dayMonth, dueHead, localToday, topicsOf, haystack, type Brief } from '../lib/brief';
import { stack, stackOn, setStackOn, inStack, saved, onChange, paintSaves, paintTopics } from './store';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const due = $('#due'), note = $('#due-note'), fresh = $('#fresh'), status = $('#fresh-status');
const dayButtons = document.querySelectorAll<HTMLButtonElement>('.daybar button'), tabs = document.querySelectorAll<HTMLButtonElement>('.tabs button');
let view = 'all', day = '', limit = 8;
const mine = (b: Brief) => !stackOn() || inStack(topicsOf(b));
const nameOf = (t: string) => t.slice(t.indexOf(':') + 1);

function drawDue(list: Brief[]) {
  const today = localToday();
  const ahead = list.filter((b) => b.due && b.due >= today).sort((a, b) => a.due!.localeCompare(b.due!) || worstFirst(a, b));
  const show = ahead.filter(mine);
  due.innerHTML = [...groupBy(show, (b) => b.due!)].map(([d, l]) => `<section data-due="${d}">${dueHead(d, today)}<ol class="rows">${l.map((b) => row(b, today, 'name')).join('')}</ol></section>`).join('');
  due.dataset.past = String(list.filter((b) => b.due && b.due < today && mine(b)).length);
  document.dispatchEvent(new Event('vm-due'));
  $('#due-count').textContent = String(ahead.length);
  note.hidden = !stackOn();
  note.textContent = show.length ? `${show.length} of ${ahead.length} deadlines are for what you run.` : `None of the ${ahead.length} deadlines ahead are for what you run.`;
}
function drawFresh(list: Brief[]) {
  let show = list.filter((b) => (view === 'saved' ? saved.has(b.url) : mine(b)) && (view !== 'x' || b.x));
  if (day) show = show.filter((b) => b.day === day);
  const groups = [...groupBy(show, (b) => b.day)], days = day ? groups : groups.slice(0, view === 'all' && !stackOn() ? 3 : 10);
  fresh.innerHTML = days.map(([d, l]) => {
    const some = [...l].sort(worstFirst).slice(0, day ? 999 : limit);
    return `<section><h3 class="day">${fullDay(d)}</h3><ol class="rows">${some.map((b) => row(b)).join('')}</ol>${some.length < l.length ? `<button type="button" class="link more" data-day="${d}">All ${l.length} from ${dayMonth(d)}</button>` : ''}</section>`;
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
  dayButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.day === day)));
}
async function draw() {
  paintBar();
  try { const list = await all(); drawDue(list); drawFresh(list); } catch { status.classList.remove('sr-only'); status.textContent = 'The advisory index could not load. The full list still works.'; }
}
tabs.forEach((t) => t.addEventListener('click', () => { view = t.dataset.view!; day = ''; draw(); }));
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-day]');
  if (!b) return;
  day = day === b.dataset.day ? '' : b.dataset.day!; view = 'all';
  draw().then(() => { if (b.classList.contains('more')) $('.fresh').scrollIntoView(); });
});
$('#stack-off').addEventListener('click', () => setStackOn(!stackOn()));
onChange(draw);

// Suggestions under the search box. Enter still goes to the full list.
const form = $('.search'), input = form.querySelector('input')!, hits = form.querySelector<HTMLElement>('.hits')!;
input.addEventListener('input', async () => {
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) { hits.hidden = true; return; }
  const found = (await all()).filter((b) => { const h = haystack(b); return words.every((w) => h.includes(w)); });
  if (input.value.trim().toLowerCase().split(/\s+/).join() !== words.join()) return;
  const rank = found.sort((a, b) => Number((b.name + b.id).toLowerCase().includes(words[0])) - Number((a.name + a.id).toLowerCase().includes(words[0])) || worstFirst(a, b));
  hits.innerHTML = found.length ? `<ol class="rows">${rank.slice(0, 5).map((b) => row(b, undefined, 'name')).join('')}</ol><a class="link" href="/advisories/?q=${encodeURIComponent(input.value.trim())}">All ${found.length} matches</a>` : '<p>No advisories match that.</p>';
  hits.hidden = false;
});
document.addEventListener('click', (e) => { if (!form.contains(e.target as Node)) hits.hidden = true; });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hits.hidden = true;
  if (e.key === '/' && !e.metaKey && !e.ctrlKey && !(e.target as Element).closest('input,textarea,dialog')) { e.preventDefault(); input.focus(); }
});
// The page was built earlier; the reader's "today" may have moved on, and they may already have a stack.
if (stackOn() || !document.querySelector('.due')?.matches(`[data-built="${localToday()}"]`)) draw(); else paintBar();
