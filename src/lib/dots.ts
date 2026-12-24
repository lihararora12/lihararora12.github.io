// Every advisory as one dot, gathered by the kind of product it affects. Exploited ones sit in the middle.
import { type Brief } from './brief';
import { AREAS } from './taxonomy';

export const SIDE = 200, GRAB = 11;
const STEP = 6.9, TURN = Math.PI * (3 - Math.sqrt(5));
/** Where the i-th dot goes: the sunflower spiral, which packs evenly however many there are. */
export const spot = (i: number): [number, number] => { const r = STEP * Math.sqrt(i + 0.5); return [SIDE / 2 + r * Math.cos(i * TURN), SIDE / 2 + r * Math.sin(i * TURN)]; };
export const home = (b: Pick<Brief, 'trip' | 'areas'>) => b.trip?.split(' ')[0] ?? b.areas[0];

export type Cluster = { key: string; label: string; list: Brief[]; x: number; mine: number; svg: string };
export function clusters(all: Brief[], today: string, mine?: (b: Brief) => boolean): Cluster[] {
  const kind = (b: Brief) => (!b.x ? 2 : b.due && b.due >= today ? 1 : 0);
  return AREAS.map(({ key, label }) => {
    const list = all.filter((b) => home(b) === key).sort((a, b) => kind(a) - kind(b) || (b.score ?? 0) - (a.score ?? 0) || a.url.localeCompare(b.url));
    // Dots of one sort share a path: a round-capped line of no length is a dot.
    const d: Record<string, string> = {};
    list.forEach((b, i) => { const k = `${'pao'[kind(b)]}${mine && !mine(b) ? ' faint' : ''}`; d[k] = (d[k] ?? '') + `M${spot(i).map((n) => n.toFixed(1)).join(' ')}h0`; });
    const svg = Object.entries(d).map(([k, v]) => { const [c, faint] = k.split(' '), g = faint ? ' faint' : ''; return c === 'p' ? `<path class="dp${g}" d="${v}"/>` : `<path class="d${c}${g}" d="${v}"/><path class="d${c}2${g}" d="${v}"/>`; }).join('');
    return { key, label, list, x: list.filter((b) => b.x).length, mine: mine ? list.filter(mine).length : 0, svg };
  }).sort((a, b) => b.list.length - a.list.length);
}
export const count = (c: Cluster, some: boolean) => (some ? `<b>${c.mine}</b> of ${c.list.length}<br>you run` : `<b>${c.x}</b> of ${c.list.length}<br>exploited`);
