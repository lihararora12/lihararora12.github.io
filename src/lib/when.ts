// The dates. A skyline of the days ahead, one block per flaw, over the big-date list. The more is due, the bigger the date.
import { countdown, dayMonth, dueHead, groupBy, rows, worstFirst, type Brief } from './brief';
import { addDays } from './chart';

const FEW = 6;
export const ahead = (list: Brief[], today: string) => list.filter((b) => b.due && b.due >= today).sort((a, b) => a.due!.localeCompare(b.due!) || worstFirst(a, b));

export function skyline(due: Brief[], today: string, mine?: (b: Brief) => boolean) {
  if (!due.length) return '';
  const by = groupBy(due, (b) => b.due!), last = due.at(-1)!.due!; let out = '';
  for (let d = today; d <= last; d = addDays(d, 1)) {
    const l = by.get(d) ?? [], when = new Date(d + 'T00:00:00Z'), day = when.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }).slice(0, 2);
    const blocks = l.map((b) => `<i${mine && !mine(b) ? ' class="faint"' : ''}></i>`).join(''), foot = `<b>${Number(d.slice(8))}</b><small>${d === today ? 'Today' : day}</small>`;
    out += `<li>${l.length ? `<button type="button" data-goto="${d}" aria-label="${dayMonth(d)}, ${l.length} due, ${countdown(d, today)}"><span class="blocks">${blocks}</span>${foot}</button>` : `<span class="quiet">${foot}</span>`}</li>`;
  }
  return out;
}
export const dates = (due: Brief[], today: string, open: Set<string> = new Set()) => [...groupBy(due, (b) => b.due!)].map(([d, l]) => {
  const some = open.has(d) || l.length <= FEW + 2 ? l : l.slice(0, FEW);
  return `<section id="due-${d}" data-due="${d}" style="--n:${l.length}">${dueHead(d, today)}<div><ol class="rows">${rows(some, today, 'name')}</ol>${some.length < l.length ? `<button type="button" class="link more-due" data-open="${d}">${l.length - some.length} more due ${dayMonth(d)}</button>` : ''}</div></section>`;
}).join('');
