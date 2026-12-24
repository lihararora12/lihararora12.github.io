// The compact record behind every list on the site. Built once per advisory, rendered at build time and again in the
// browser when someone filters, from the same function, so the two can never disagree.
import type { CollectionEntry } from 'astro:content';
import { advisoryUrl } from './content';
import { areasOf, familiesOf, journeyOf, productName, severity } from './taxonomy';

export function brief(entry: CollectionEntry<'advisories'>) {
  const d = entry.data;
  return {
    url: advisoryUrl(entry),
    id: d.identifier,
    title: d.title,
    vendor: d.vendor,
    name: productName(d.vendor, d.product),
    product: d.product,
    priority: d.priority,
    day: d.advisoryDate.toISOString().slice(0, 10),
    ...(d.advisoryDateLabel ? { when: d.advisoryDateLabel } : {}),
    ...(d.dueDate ? { due: d.dueDate.toISOString().slice(0, 10) } : {}),
    x: d.kev || d.evidence.some((e) => /^vendor.confirmed exploitation$/i.test(e)),
    score: severity(d.evidence),
    how: [d.weaknesses[0], d.impacts[0]].filter(Boolean).join(', ').toLowerCase().replace(/\b(sql|xml|ssrf|rce|csrf|xss|dns|ldap|api|os)\b/g, (s) => s.toUpperCase()),
    areas: areasOf(d.technologies),
    families: familiesOf(d.weaknesses),
    trip: journeyOf(d)?.join(' '),
    tech: d.technologies,
    // Everything else worth searching. Title, vendor, product and identifier are already above.
    more: [d.summary, d.status, ...d.cwes, ...d.weaknesses, ...d.impacts, ...d.evidence, ...d.actions].join(' ').toLowerCase(),
  };
}
export type Brief = ReturnType<typeof brief>;

export const topicsOf = (b: Pick<Brief, 'vendor' | 'product' | 'tech'>) => [`Vendor:${b.vendor}`, `Product:${b.product}`, ...b.tech.map((t) => `Platform:${t}`)];
export const haystack = (b: Brief) => `${b.id} ${b.title} ${b.vendor} ${b.product} ${b.tech.join(' ')} ${b.more}`.toLowerCase();

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
export const dayMonth = (iso: string) => fmt(iso, { day: 'numeric', month: 'short' });
export const fullDay = (iso: string, today = localToday()) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long', ...(iso.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) });
/** The reader's own calendar date, as YYYY-MM-DD. */
export function localToday(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export const daysUntil = (iso: string, today = localToday()) => Math.round((Date.parse(iso) - Date.parse(today)) / 86400000);
export function countdown(iso: string, today = localToday()) {
  const n = daysUntil(iso, today);
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? `in ${n} days` : n === -1 ? 'yesterday' : `${-n} days ago`;
}
/** The big date that heads each day of the due list. */
export const dueHead = (iso: string, today = localToday()) => `<h2><b>${Number(iso.slice(8))}</b> <span>${fmt(iso, { month: 'long' })}<br>${fmt(iso, { weekday: "long" })}<br>${countdown(iso, today)}</span></h2>`;
export const scoreText = (s: number | null) => (s === null ? '' : s.toFixed(1));

const bookmark = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 3h12v18l-6-4.6L6 21Z"/></svg>';
/** One line of a list. `lead` swaps the headline for the product name, for the due list. */
export function row(b: Brief, today = localToday(), lead: 'title' | 'name' = 'title', tellApart = false) {
  const late = b.due && b.due < today;
  const flags = [b.x ? '<em>Exploited</em>' : '', b.due && lead === 'title' ? `<span${late ? ' class="late"' : ''}>${late ? 'was due' : 'due'} ${dayMonth(b.due)}</span>` : ''].join('');
  // Two flaws in one product can share a weakness and impact, and then the name-led line reads the same twice.
  // rows() spots that collision and asks for the identifier to be added, so the pair can be told apart.
  const main = lead === 'name' ? [b.name, tellApart ? [b.how, b.id].filter(Boolean).join(' · ') : b.how] : [b.title, `${b.vendor}, ${b.id}${b.when ? `, ${b.when}` : ''}`];
  return `<li class="row${b.x ? ' x' : ''}"><b class="score"${b.score === null ? ' title="No CVSS score published yet"' : ''}>${scoreText(b.score) || '<i>no score</i>'}</b><a href="${b.url}"><strong>${esc(main[0])}</strong><small>${esc(main[1])}</small></a>${lead === 'title' ? `<span class="flags">${flags}</span><button type="button" class="save" data-save="${b.url}" aria-pressed="false" aria-label="Save ${esc(b.id)}">${bookmark}</button>` : ''}</li>`;
}
/** A whole list, with identifiers added only where two rows would otherwise read identically. */
export function rows(list: Brief[], today = localToday(), lead: 'title' | 'name' = 'title') {
  const seen = new Map<string, number>();
  for (const b of list) { const k = lead === 'name' ? `${b.name}|${b.how}` : `${b.title}|${b.id}`; seen.set(k, (seen.get(k) ?? 0) + 1); }
  return list.map((b) => row(b, today, lead, lead === 'name' && (seen.get(`${b.name}|${b.how}`) ?? 0) > 1)).join('');
}
/** "Red Hat" as it appears in a link: red-hat. */
export const slug = (v: string) => v.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
/** Exploited first, then by score. */
export const worstFirst = (a: Brief, b: Brief) => Number(b.x) - Number(a.x) || (b.score ?? 0) - (a.score ?? 0);
export function groupBy<T>(list: T[], key: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const t of list) { const k = key(t); (m.get(k) ?? m.set(k, []).get(k)!).push(t); }
  return m;
}
