const key = 'vm-bookmarks';
export function bookmarks(): Set<string> {
  try {
    const urls = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(urls)) return new Set(urls);
  } catch {}
  return new Set();
}
export function syncBookmarks() {
  const saved = bookmarks();
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    'button[data-save]',
  )) {
    const marked = saved.has(button.dataset.save!);
    if (
      button.getAttribute('aria-pressed') === String(marked) &&
      button.hasAttribute('title')
    )
      continue;
    button.setAttribute('aria-pressed', String(marked));
    button.title = marked ? 'Remove from saved' : 'Save to this browser';
  }
}

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>(
    'button[data-save]',
  );
  if (!button) return;
  const saved = bookmarks();
  const url = button.dataset.save!;
  if (saved.has(url)) saved.delete(url);
  else saved.add(url);
  try {
    localStorage.setItem(key, JSON.stringify([...saved]));
  } catch {
    window.alert(
      'This browser has disabled local storage. Enable it to save advisories.',
    );
    return;
  }
  refresh();
});
function refresh() {
  syncBookmarks();
  window.dispatchEvent(new Event('vm-bookmarks'));
}
window.addEventListener('storage', (event) => {
  if (!event.key || event.key === key) refresh();
});
window.addEventListener('pageshow', refresh);
syncBookmarks();
