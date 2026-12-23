import { countdown, dayMonth, daysUntil, localToday } from '../lib/brief';
import { stackOn } from './store';

type Orb = { url: string; name: string; score: number; due: string; days: number; angle: number; size: number; x: number; y: number; front: boolean };
const $ = <T extends Element>(s: string) => document.querySelector<T>(s)!;
const night = $<HTMLElement>('#night'), sky = night.querySelector<HTMLElement>('.sky')!, canvas = night.querySelector<HTMLCanvasElement>('.orbits')!, c = canvas.getContext('2d')!;
const hole = night.querySelector<HTMLAnchorElement>('.swallowed')!, tally = hole.querySelector('b')!, tag = night.querySelector<HTMLAnchorElement>('.orb')!;
const says = $<HTMLElement>('#night-says'), play = $<HTMLButtonElement>('#night-play'), due = $<HTMLElement>('#due'), stage = $<HTMLElement>('.poster-head');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Where the hole sits in the 5:2 sky, and how big its shadow is. These match horizon.frag.
const HOLE_X = 0.73, SHADOW = 0.092, TILT = -0.235, YELLOW = '255,210,31', RED = '255,107,107';
let orbs: Orb[] = [], w = 0, h = 0, far = 16, missed = 0, held: Orb | undefined, turn = 0, arrive = 0, ahead = 0, sim = 0, last = 0, frame = 0;

/** The scene mirrors the list under it, so filtering the list by what you run filters the sky too. */
function gather() {
  const today = localToday(); orbs = []; let ring = 0;
  for (const s of due.querySelectorAll<HTMLElement>('section[data-due]')) {
    const rows = [...s.querySelectorAll('.row')], day = s.dataset.due!; ring++;
    rows.forEach((r, i) => {
      const score = parseFloat(r.querySelector('.score')!.textContent!) || 6;
      orbs.push({ url: r.querySelector('a')!.getAttribute('href')!, name: r.querySelector('strong')!.textContent!, score, due: day, days: daysUntil(day, today), angle: ring * 2.4 + (i / rows.length) * Math.PI * 2, size: 2.6 + Math.max(0, score - 4) * 0.72, x: 0, y: 0, front: true });
    });
  }
  far = Math.max(14, ...orbs.map((o) => o.days)); missed = Number(due.dataset.past);
  held = undefined; tag.hidden = true; stopSim(); rest(); paint();
}
function rest() {
  const next = orbs[0], same = orbs.filter((o) => o.due === next?.due).length;
  says.textContent = next ? `${orbs.length} in orbit. The closer in, the sooner it is due. ${same === 1 ? next.name + ' goes' : same + ' go'} over the edge ${countdown(next.due)}.` : 'Nothing you run is in orbit. Enjoy the view.';
  tally.textContent = String(missed); hole.href = `/advisories/?due=past${stackOn() ? '&watch=1' : ''}`; play.hidden = !orbs.length;
}

/** Half-widths of the orbit for something due in this many days. Below zero it is falling in. */
function reach(days: number) {
  const R = w * SHADOW, k = Math.max(0, days) / far, wide = innerWidth <= 700 ? 1.12 : 1.42, fall = days < 0 ? Math.max(0, 1 + days / 1.1) ** 1.6 : 1;
  return [R * (1.5 + wide * k) * fall, R * (1.16 + 0.7 * k) * fall, fall];
}
const COS = Math.cos(TILT), SIN = Math.sin(TILT);
function place(a: number, b: number, angle: number): [number, number] {
  const x = a * Math.cos(angle), y = b * Math.sin(angle);
  return [w * HOLE_X + x * COS - y * SIN, h / 2 + x * SIN + y * COS];
}
function paint() {
  if (!w) return;
  c.clearRect(0, 0, w, h);
  const intro = 1 + 0.9 * (1 - arrive) ** 3, seen = Math.min(1, arrive * 1.4);
  const dates = [...new Set(orbs.map((o) => o.due))];
  for (const d of dates) {
    const days = orbs.find((o) => o.due === d)!.days - ahead; if (days < 0) continue;
    const [a, b] = reach(days), lit = held?.due === d;
    c.beginPath(); c.ellipse(w * HOLE_X, h / 2, a * intro, b * intro, TILT, 0, Math.PI * 2);
    c.strokeStyle = `rgba(${YELLOW},${(lit ? 0.95 : 0.3) * seen})`; c.lineWidth = lit ? 2 : 1; c.stroke();
  }
  let gone = 0;
  for (const o of orbs) {
    const days = o.days - ahead, [a0, b0, fall] = reach(days), a = a0 * intro, b = b0 * intro;
    if (days < 0) gone++;
    if (fall < 0.24) { o.x = o.y = -999; continue; }
    const pace = (w * SHADOW * 1.5) / Math.max(a0, w * SHADOW * 0.5), angle = o.angle + turn * pace ** 1.5 + (days < 0 ? (1 - fall) * 3.4 : 0);
    [o.x, o.y] = place(a, b, angle); o.front = Math.sin(angle) > 0;
    const hot = days < 0, rgb = hot ? RED : YELLOW, near = 0.78 + 0.22 * Math.sin(angle), size = o.size * near * (hot ? 0.5 + fall / 2 : 1) * Math.min(1, w / 1300 + 0.25), tail = hot ? 1.1 : 0.34 * pace;
    const [tx, ty] = place(a, b, angle - tail), fade = c.createLinearGradient(tx, ty, o.x, o.y);
    fade.addColorStop(0, `rgba(${rgb},0)`); fade.addColorStop(1, `rgba(${rgb},${0.7 * seen})`);
    c.beginPath(); c.ellipse(w * HOLE_X, h / 2, a, b, TILT, angle - tail, angle); c.strokeStyle = fade; c.lineWidth = size * 0.9; c.stroke();
    c.beginPath(); c.arc(o.x, o.y, size + 2, 0, 7); c.fillStyle = `rgba(5,7,15,${0.85 * seen})`; c.fill();
    c.beginPath(); c.arc(o.x, o.y, size + (o === held ? 2.5 : 0), 0, 7); c.fillStyle = `rgba(${o === held ? '255,255,255' : rgb},${seen * (0.7 + 0.3 * near)})`; c.fill();
  }
  if (sim) tally.textContent = String(missed + gone);
}

// "What if nobody patches?" runs the calendar forward until the last deadline has gone.
const RUN = 9;
function stopSim() { sim = ahead = 0; night.classList.remove('falling'); play.textContent = 'What if nobody patches?'; }
function step(dt: number) {
  arrive = Math.min(1, arrive + dt / 1.8);
  if (!held || sim) turn += dt * 0.085;
  if (sim) {
    sim += dt; ahead = Math.min(1, sim / RUN) * (far + 1.2);
    const day = new Date(Date.parse(localToday()) + Math.min(far + 1, Math.floor(ahead)) * 864e5).toISOString().slice(0, 10), left = orbs.filter((o) => o.days - ahead >= 0).length;
    says.textContent = left ? `${dayMonth(day)}: ${left} left in orbit.` : `By ${dayMonth(day)}, all ${orbs.length} are missed.`;
    if (sim > RUN + 4) { stopSim(); arrive = 0; rest(); }
  }
}
function tick(now: number) {
  frame = requestAnimationFrame(tick);
  if (last && now - last < 1000 / 40) return;
  step(last ? Math.min(100, now - last) / 1000 : 0); last = now; paint();
}
// The sky decides when to move: on screen, tab in front, not paused, and motion welcome.
function sync() {
  const go = sky.classList.contains('running');
  if (go && !frame) { last = 0; frame = requestAnimationFrame(tick); }
  if (!go && frame) { cancelAnimationFrame(frame); frame = 0; }
  if (!go) { arrive = 1; paint(); }
}
play.addEventListener('click', () => {
  if (sim) { stopSim(); arrive = 1; rest(); paint(); return; }
  held = undefined; tag.hidden = true;
  if (frame) { sim = 0.001; night.classList.add('falling'); play.textContent = 'Stop'; return; }
  // Without motion, go straight to the answer.
  sim = RUN; step(0.001); paint(); play.textContent = 'Go back';
});

function hold(o?: Orb) {
  if (o === held) return;
  held = o; tag.hidden = !o;
  if (!o) { rest(); paint(); return; }
  tag.href = o.url; tag.style.transform = `translate(${o.x}px,${o.y}px)`;
  tag.firstElementChild!.innerHTML = '<strong></strong><br>';
  tag.querySelector('strong')!.textContent = o.name; tag.firstElementChild!.append(`due ${dayMonth(o.due)}, ${countdown(o.due)}`);
  tag.classList.toggle('left', sky.getBoundingClientRect().left + o.x > innerWidth - 250);
  paint();
}
function find(e: PointerEvent, slack: number) {
  const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
  let best: Orb | undefined, d = slack;
  for (const o of orbs) { const n = Math.hypot(o.x - x, o.y - y) - o.size; if (n < d) { d = n; best = o; } }
  return best;
}
const busy = (e: Event) => sim > 0 || !night.offsetParent || (e.target as Element).closest('form,button,.swallowed');
stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') hold(busy(e) ? undefined : find(e, held ? 16 : 11)); });
stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hold(); });
// On a touch screen the first tap names it and the second one opens it.
stage.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse' && !busy(e) && !(e.target as Element).closest('.orb')) hold(find(e, 24)); });

function size() {
  w = canvas.clientWidth; h = canvas.clientHeight; const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = w * dpr; canvas.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); held = undefined; tag.hidden = true; paint();
}
new ResizeObserver(size).observe(canvas);
new MutationObserver(sync).observe(sky, { attributes: true, attributeFilter: ['class'] });
reduced.addEventListener('change', sync);
document.addEventListener('vm-due', gather);
gather(); sync();
