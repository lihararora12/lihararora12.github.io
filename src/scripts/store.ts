// What the reader keeps in this browser: saved advisories, and the vendors, platforms and products they run.
// The keys and formats are the ones the site has always used, so nobody loses what they saved.
const SAVED = 'vm-bookmarks', STACK = 'vm-watchlist';
const listeners = new Set<() => void>();
export const onChange = (fn: () => void) => { listeners.add(fn); };
const tell = () => listeners.forEach((fn) => fn());

const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off: the choice lasts for this page */ }
}
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

export const saved = new Set(strings(read(SAVED)));
export const stack = new Set(strings(read(STACK)?.topics));
let on = read(STACK)?.home !== false && stack.size > 0;

export const stackOn = () => on && stack.size > 0;
export function setStackOn(value: boolean) { on = value; write(STACK, { topics: [...stack], home: on }); tell(); }
export function toggleTopic(topic: string) {
  if (stack.has(topic)) stack.delete(topic); else { stack.add(topic); on = true; }
  write(STACK, { topics: [...stack], home: on && stack.size > 0 }); tell();
}
export function clearStack() { stack.clear(); setStackOn(false); }
export const inStack = (topics: string[]) => topics.some((t) => stack.has(t));

export function paintSaves(root: ParentNode = document) {
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-save]')) {
    const yes = saved.has(b.dataset.save!);
    b.setAttribute('aria-pressed', String(yes)); b.title = yes ? 'Remove from saved' : 'Save in this browser';
  }
}
export function paintTopics() {
  for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-topic]')) b.setAttribute('aria-pressed', String(stack.has(b.dataset.topic!)));
}
document.addEventListener('click', (e) => {
  const t = e.target as Element, save = t.closest<HTMLButtonElement>('[data-save]'), topic = t.closest<HTMLButtonElement>('button[data-topic]');
  if (save) { const u = save.dataset.save!; if (!saved.delete(u)) saved.add(u); write(SAVED, [...saved]); tell(); }
  if (topic) toggleTopic(topic.dataset.topic!);
});
window.addEventListener('storage', (e) => {
  if (e.key && e.key !== SAVED && e.key !== STACK) return;
  saved.clear(); strings(read(SAVED)).forEach((u) => saved.add(u));
  const s = read(STACK); stack.clear(); strings(s?.topics).forEach((t) => stack.add(t)); on = s?.home !== false && stack.size > 0;
  tell();
});
onChange(() => { paintSaves(); paintTopics(); });
paintSaves(); paintTopics();
