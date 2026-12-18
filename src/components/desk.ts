import { setupWatchlist } from './watchlist';
import { activity } from './activity';
import { priorities, type Brief } from './briefing';
import { bookmarks, syncBookmarks } from './bookmarks';

const desk = document.querySelector<HTMLElement>('.desk')!;
const filters = desk.querySelectorAll<HTMLButtonElement>('button[data-view]');
const search = document.querySelector<HTMLInputElement>('.lookup input')!;
const reports = desk.querySelector<HTMLElement>('#reports')!;
const template = reports
  .querySelector<HTMLElement>('article')
  ?.cloneNode(true) as HTMLElement;
const empty = desk.querySelector<HTMLElement>('.no-results')!;
const more = desk.querySelector<HTMLButtonElement>('button.more')!;
const archive = desk.querySelector<HTMLAnchorElement>('a.more')!;
const status = desk.querySelector('#results-status')!;
const batch = reports.children.length;
let limit = batch;
let filter = 'latest';
let day = '';
const signals = document.querySelectorAll<HTMLButtonElement>('[data-signal]');
const period = 'fortnight';
const clearDay = desk.querySelector<HTMLButtonElement>('.day-filter')!;
const clearQuery = desk.querySelector<HTMLButtonElement>('.query-filter')!;
const jump = document.querySelector<HTMLButtonElement>('.lookup .jump')!;
const bars = document.querySelectorAll<HTMLButtonElement>('.chart button');

const watch = setupWatchlist('home', () => {
  scoped = undefined;
  setDay('');
  select('latest');
});
let scoped: Brief[] | undefined;

function updateActivity(entries: Brief[]) {
  const dates = Array.from(bars, (bar) => bar.dataset.day!);
  const { totals, counts, heights, points } = activity(entries, dates);
  document.querySelector('.activity-title div')!.textContent = watch.active()
    ? 'Watching'
    : 'Activity';
  for (const signal of signals) {
    signal.querySelector('b')!.textContent = String(
      totals[signal.dataset.signal as keyof typeof totals],
    );
  }
  bars.forEach((bar, i) => {
    const count = counts.get(dates[i])!;
    const label = bar.dataset.date + ' · ' + count;
    bar.querySelector('span')!.textContent = label;
    bar.setAttribute(
      'aria-label',
      label + (count === 1 ? ' advisory' : ' advisories'),
    );
    bar.parentElement!.style.setProperty('--size', heights[i] + '%');
  });
  document.querySelector('.chart polyline')!.setAttribute('points', points);
  document
    .querySelector('.chart polygon')!
    .setAttribute('points', '.5,100 ' + points + ' 13.5,100');
}

function showFeed() {
  desk
    .querySelector<HTMLButtonElement>('.filters [aria-pressed=true]')
    ?.focus({ preventScroll: true });
  desk.scrollIntoView({ block: 'start' });
}

jump.addEventListener('click', showFeed);
clearQuery.addEventListener('click', () => {
  search.value = '';
  select(filter);
  showFeed();
});

function setDay(value: string) {
  day = value;
  for (const bar of bars) {
    const selected = day === bar.dataset.day;
    bar.setAttribute('aria-pressed', String(selected));
    if (selected) {
      const label = bar.dataset.date!;
      clearDay.querySelector('span')!.textContent = label;
      clearDay.setAttribute('aria-label', 'Clear date filter for ' + label);
    }
  }
  if (value === period) {
    clearDay.querySelector('span')!.textContent =
      bars[0].dataset.date + ' – ' + bars[bars.length - 1].dataset.date;
    clearDay.setAttribute('aria-label', 'Clear the last 14 days filter');
  }
  clearDay.hidden = !day;
}

for (const indicator of signals) {
  indicator.addEventListener('click', () => {
    const view = indicator.dataset.signal!;
    const reset = day === period && view === filter;
    setDay(reset ? '' : period);
    search.value = '';
    select(reset ? 'latest' : view);
    showFeed();
  });
}
for (const bar of bars)
  bar.addEventListener('click', () => {
    setDay(day === bar.dataset.day ? '' : bar.dataset.day!);
    search.value = '';
    select('latest');
    if (matchMedia('(max-width:760px)').matches) showFeed();
  });
clearDay.addEventListener('click', () => {
  setDay('');
  select(filter);
  showFeed();
});
let request: Promise<Brief[]> | undefined;
let revision = 0;

function index() {
  return (request ??= fetch('/briefing.json').then((response) => {
    if (!response.ok) throw new Error('Advisory index unavailable');
    return response.json();
  }));
}

function row(item: Brief) {
  const node = template.cloneNode(true) as HTMLElement;
  node.querySelector('a')!.href = item.url;
  node.querySelector('code')!.textContent = item.identifier;
  const badge = node.querySelector('.priority')!;
  badge.textContent = priorities[item.priority];
  badge.className = 'priority ' + item.priority;
  node.querySelector('h3')!.textContent = item.title;
  node.querySelector('.byline span')!.textContent = item.vendor;
  const time = node.querySelector('time')!;
  time.dateTime = item.day;
  time.textContent = item.date;
  const save = node.querySelector('button')!;
  save.dataset.save = item.url;
  save.setAttribute('aria-label', 'Save ' + item.identifier);
  return node;
}

function explorerUrl() {
  const params = new URLSearchParams();
  if (search.value.trim()) params.set('q', search.value.trim());
  if (watch.active()) params.set('watch', '1');
  if (filter === 'act-now') params.set('priority', 'act-now');
  if (filter === 'exploited')
    params.set('evidence', 'cisa-kev,vendor-confirmed-exploitation');
  return '/advisories/' + (params.size ? '?' + params : '');
}

async function render(expand = false) {
  const current = ++revision;
  const query = search.value.trim();
  clearQuery.hidden = !query;
  clearQuery.querySelector('span')!.textContent = query;
  clearQuery.setAttribute('aria-label', 'Clear search for ' + query);
  archive.href = explorerUrl();
  archive.hidden = filter === 'saved' || !!day;
  for (const btn of filters)
    btn.setAttribute('aria-pressed', String(btn.dataset.view === filter));
  for (const indicator of signals)
    indicator.setAttribute(
      'aria-pressed',
      String(day === period && indicator.dataset.signal === filter),
    );
  let all: Brief[];
  try {
    all = await index();
  } catch {
    if (current !== revision) return;
    request = undefined;
    reports.hidden = true;
    empty.hidden = true;
    jump.hidden = true;
    more.hidden = true;
    archive.hidden = false;
    status.classList.remove('sr-only');
    status.textContent =
      'The search index could not load. Open the advisory explorer to search.';
    return;
  }
  if (current !== revision) return;
  reports.hidden = false;
  jump.hidden = !query;
  status.classList.toggle('sr-only', !watch.active());
  if (!scoped) {
    scoped = watch.active()
      ? all.filter((item) => watch.matches(item.topics))
      : all;
    updateActivity(scoped);
  }
  const saved = bookmarks();
  const tokens = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = scoped.filter((item) => {
    if (day === period) {
      if (
        item.day < bars[0].dataset.day! ||
        item.day > bars[bars.length - 1].dataset.day!
      )
        return false;
    } else if (day && item.day !== day) return false;
    if (filter === 'act-now' && item.priority !== 'act-now') return false;
    if (filter === 'exploited' && !item.exploited) return false;
    if (filter === 'saved' && !saved.has(item.url)) return false;
    return tokens.every((token) => item.search.includes(token));
  });
  const count = matches.length;
  jump.querySelector('span')!.textContent = String(count);
  status.textContent =
    count + (count === 1 ? ' matching advisory' : ' matching advisories');
  jump.setAttribute('aria-label', 'Go to feed, ' + status.textContent);
  empty.hidden = matches.length !== 0;
  const noBookmarks = filter === 'saved' && !saved.size;
  empty.querySelector('h3')!.textContent = noBookmarks
    ? 'No saved advisories yet'
    : 'No matching advisories';
  empty.querySelector('p')!.textContent = noBookmarks
    ? 'Use the bookmark beside any advisory to save it in this browser.'
    : 'Try a different search or filter.';
  const previous = reports.childElementCount;
  reports.replaceChildren(...matches.slice(0, limit).map(row));
  syncBookmarks();
  more.hidden = limit >= matches.length;
  if (expand)
    reports.children[previous]
      ?.querySelector('a')
      ?.focus({ preventScroll: true });
}

function select(view: string) {
  limit = batch;
  filter = view;
  render();
}
for (const button of filters)
  button.addEventListener('click', () => select(button.dataset.view!));
more.addEventListener('click', () => {
  limit += batch;
  render(true);
});
empty.querySelector('button')!.addEventListener('click', () => {
  search.value = '';
  setDay('');
  select('latest');
  filters[0].focus();
});
search.form!.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (day || filter === 'saved') {
    await render();
    if (reports.hidden) {
      archive.focus();
      return;
    }
    (reports.querySelector('a') ?? empty.querySelector('button'))?.focus();
  } else {
    location.assign(explorerUrl());
  }
});
search.addEventListener('input', () => select(filter));
document.addEventListener('keydown', (event) => {
  if (
    event.key === '/' &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !document.querySelector('dialog[open]') &&
    event.target !== search
  ) {
    event.preventDefault();
    search.focus();
  }
});
window.addEventListener('vm-bookmarks', () => {
  if (filter !== 'saved') return;
  const focused = [...reports.querySelectorAll('button')].indexOf(
    document.activeElement as HTMLButtonElement,
  );
  render().then(() => {
    if (focused < 0) return;
    const buttons = reports.querySelectorAll('button');
    (buttons[focused] ?? buttons[focused - 1] ?? filters[3]).focus({
      preventScroll: true,
    });
  });
});
window.addEventListener('pageshow', () => {
  if (search.value || watch.active()) render();
});
more.hidden = false;
if (watch.active()) render();
