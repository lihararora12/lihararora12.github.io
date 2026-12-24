// Puts a chart on the page at its real width and gives it a cursor: pointer, touch and arrow keys all read the same values.
import type { Plot, Point } from '../lib/chart';

export type Line = { value: string; label: string; cls?: string };
type Options = { draw: (w: number, h: number) => Plot; tell: (p: Point) => { title: string; lines: Line[]; more?: string }; pick?: (p: Point) => void };

export function plot(figure: HTMLElement, o: Options) {
  const box = figure.querySelector<HTMLElement>('.plot')!, art = box.querySelector<HTMLElement>('.art')!, tip = box.querySelector<HTMLElement>('.tip')!;
  let now: Plot, at = -1, width = 0;
  const hide = () => { at = -1; tip.hidden = true; const c = art.querySelector('.cursor'); if (c) c.innerHTML = ''; };
  const redraw = () => { width = box.clientWidth; if (!width) return; now = o.draw(width, box.clientHeight); art.innerHTML = now.svg; hide(); };
  function show(i: number) {
    at = Math.max(0, Math.min(now.points.length - 1, i));
    const p = now.points[at], said = o.tell(p);
    art.querySelector('.cursor')!.innerHTML = `<path d="M${p.x} ${now.top}V${now.bottom}"/>${p.y.map((y, k) => `<circle class="${p.y.length > 1 && !k ? 'dot ink' : 'dot'}" cx="${p.x}" cy="${y}" r="6"/>`).join('')}`;
    const title = document.createElement('strong'); title.textContent = said.title;
    tip.replaceChildren(title, ...said.lines.map((l) => { const d = document.createElement('p'), b = document.createElement('b'); if (l.cls) d.className = l.cls; b.textContent = l.value; d.append(b, ' ' + l.label); return d; }));
    if (said.more) { const s = document.createElement('small'); s.textContent = said.more; tip.append(s); }
    tip.hidden = false;
    const tw = tip.offsetWidth, left = p.x + 18 + tw > width ? p.x - 18 - tw : p.x + 18;
    tip.style.left = `${Math.max(0, Math.min(width - tw, left))}px`;
    tip.style.top = `${Math.max(0, Math.min(now.bottom - tip.offsetHeight - 8, Math.min(...p.y) - tip.offsetHeight / 2))}px`;
  }
  const near = (e: PointerEvent | MouseEvent) => { const px = e.clientX - box.getBoundingClientRect().left; let best = 0; now.points.forEach((p, i) => { if (Math.abs(p.x - px) < Math.abs(now.points[best].x - px)) best = i; }); return best; };
  box.addEventListener('pointermove', (e) => show(near(e)));
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  box.addEventListener('blur', hide);
  box.addEventListener('click', (e) => { const i = near(e); show(i); o.pick?.(now.points[i]); });
  box.addEventListener('keydown', (e) => {
    const last = now.points.length - 1, from = at < 0 ? last : at;
    const to = { ArrowLeft: at < 0 ? last : from - 1, ArrowRight: at < 0 ? last : from + 1, PageUp: from - 7, PageDown: from + 7, Home: 0, End: last }[e.key];
    if (to !== undefined) { e.preventDefault(); show(to); } else if (e.key === 'Escape') hide(); else if ((e.key === 'Enter' || e.key === ' ') && at >= 0) { e.preventDefault(); o.pick?.(now.points[at]); }
  });
  new ResizeObserver(() => { if (box.clientWidth !== width) redraw(); }).observe(box);
  redraw();
  return redraw;
}
