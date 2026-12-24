// The wheel's cursor. Aim anywhere along a spoke; the middle says whose it is. The inner ring lights a whole kind of product.
import { kindLabel, wheel, type Vendor, type Wheel } from '../lib/wheel';
import { countdown, dayMonth } from '../lib/brief';

const make = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
export function mount(root: HTMLElement, first: Vendor[]) {
  const art = root.querySelector<HTMLElement>('.art')!, hub = root.querySelector<HTMLElement>('.hub')!, note = root.querySelector<HTMLElement>('.wheel-note')!, box = root.querySelector<HTMLElement>('.wheel-box')!;
  let list = first, words = '', now: Wheel, at = -1, kind = '', width = 0, touch = false;
  const link = (s: Vendor) => `/advisories/?vendor=${s.q}`;
  const sum = (l: Vendor[], k: 'n' | 'x' | 'k') => l.reduce((t, s) => t + s[k], 0);
  const light = (on: number[], dim = on.length > 0) => { art.classList.toggle('dim', dim); art.querySelector('.lit')!.innerHTML = on.length ? now.lit(on) : ''; };
  const where = (test: (s: Vendor) => boolean) => list.flatMap((s, i) => (test(s) ? [i] : []));
  function rest() {
    at = -1; kind = '';
    const typed = words ? where((s) => s.v.toLowerCase().includes(words)) : [], on = typed.length ? typed : where((s) => Boolean(s.m)), l = on.length ? on.map((i) => list[i]) : list;
    light(on);
    hub.replaceChildren(make('b', sum(l, 'n').toLocaleString('en'), sum(l, 'n') > 999 ? 'long' : ''), make('span', sum(l, 'n') === 1 ? 'advisory' : 'advisories'), make('span', l.length === 1 ? `from ${l[0].v}` : typed.length || !on.length ? `from ${plural(l.length, 'vendor', 'vendors')}` : 'from vendors you run'));
    note.replaceChildren(make('p', 'Tap a spoke to see whose it is.'));
  }
  function show(i: number) {
    at = (i + list.length) % list.length; kind = ''; const s = list[at]; light([at]);
    const x = s.x ? `${s.x} being exploited` : 'none known to be exploited', due = s.d ? `Next patch due ${dayMonth(s.d)}, ${countdown(s.d)}` : '';
    hub.replaceChildren(make('b', String(s.n), s.x ? 'hot' : ''), make('strong', s.v), make('span', x), ...(due ? [make('span', due, 'when')] : []));
    const a = make('a', s.v, 'link') as HTMLAnchorElement; a.href = link(s);
    note.replaceChildren(a, make('p', `${plural(s.n, 'advisory', 'advisories')}, ${x}. ${due ? due + '.' : ''}`));
  }
  function group(key: string) {
    if (kind === key) return; at = -1; kind = key; const on = where((s) => s.a === key), l = on.map((i) => list[i]); light(on);
    hub.replaceChildren(make('b', String(l.length)), make('strong', kindLabel(key)), make('span', l.length === 1 ? 'vendor mostly here' : 'vendors mostly here'), make('span', `${sum(l, 'x')} flaws being exploited`, 'when'));
    note.replaceChildren(make('p', `${kindLabel(key)}: ${plural(l.length, 'vendor', 'vendors')}, ${plural(sum(l, 'n'), 'advisory', 'advisories')}, ${sum(l, 'x')} being exploited.`));
  }
  function draw() { width = box.clientWidth; if (!width) return; now = wheel(list, width, box.clientHeight); art.innerHTML = now.svg; hub.style.width = `${Math.min(210, now.edge * 1.8)}px`; hub.classList.toggle('tight', now.edge < 112); rest(); }
  /** What is under the pointer: a spoke, a kind on the inner ring, or nothing. */
  function under(e: MouseEvent) {
    const r = box.getBoundingClientRect(), x = e.clientX - r.left - now.cx, y = e.clientY - r.top - now.cy, far = Math.hypot(x, y), a = (Math.atan2(x, -y) * 180) / Math.PI, deg = a < 0 ? a + 360 : a;
    if (far < now.edge || !list.length) return null;
    let i = 0; now.mid.forEach((m, k) => { if (Math.abs(m - deg) < Math.abs(now.mid[i] - deg)) i = k; });
    return Math.abs(now.mid[i] - deg) > 4 ? null : { i, ring: far < now.ring };
  }
  box.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
  box.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const u = under(e); box.style.cursor = u && !u.ring ? 'pointer' : ''; if (!u) { if (at >= 0 || kind) rest(); } else if (u.ring) group(list[u.i].a); else if (u.i !== at) show(u.i); });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rest(); });
  box.addEventListener('blur', () => { if (!touch) rest(); });
  box.addEventListener('click', (e) => {
    const u = under(e); if (!u) return rest();
    if (u.ring) return group(list[u.i].a);
    if (touch) show(u.i); else if (e.metaKey || e.ctrlKey) open(link(list[u.i])); else location.href = link(list[u.i]);
  });
  box.addEventListener('keydown', (e) => {
    if (!list.length) return;
    if (['ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); show(at + 1); } else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show(at < 0 ? -1 : at - 1); }
    else if (e.key === 'Enter' && at >= 0) location.href = link(list[at]); else if (e.key === 'Escape') rest();
  });
  new ResizeObserver(() => { if (box.clientWidth !== width) draw(); }).observe(box);
  draw();
  return { set(next: Vendor[]) { list = next; draw(); }, find(text: string) { words = text.trim().toLowerCase(); rest(); } };
}
