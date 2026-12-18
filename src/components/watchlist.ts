import { storageKey, readWatchlist, saveWatchlist } from './watchStorage';

function nameOf(key: string) {
  return key.slice(key.indexOf(':') + 1);
}

// The explorer shares the selection but only filters when requested.
// URLs carry a flag, never the contents of a reader's watchlist.
export function setupWatchlist(page: 'home' | 'explorer', refresh: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>('.watch-dialog')!;
  const bar = document.querySelector<HTMLElement>('.watchbar')!;
  const edit = bar.querySelector<HTMLButtonElement>('[data-watch-edit]')!;
  const toggle = bar.querySelector<HTMLButtonElement>('[data-watch-toggle]')!;
  const summary = bar.querySelector<HTMLElement>('.following')!;
  const input = dialog.querySelector('input')!;
  const groups = dialog.querySelectorAll<HTMLButtonElement>('[data-kind]');
  const choices = dialog.querySelector<HTMLElement>('[data-options]')!;
  const picks = dialog.querySelector<HTMLElement>('.picks')!;
  const next = dialog.querySelector<HTMLButtonElement>('[data-next]')!;
  const reset = dialog.querySelector<HTMLButtonElement>('[data-reset]')!;
  const total = dialog.querySelector<HTMLElement>('[data-total]')!;
  const empty = dialog.querySelector<HTMLElement>('[data-no-topic]')!;
  const options: [string, number][] = JSON.parse(dialog.dataset.topics!);
  let prefs = readWatchlist();
  let selected = new Set(prefs.topics);
  let enabled =
    page === 'home'
      ? prefs.home
      : new URLSearchParams(location.search).get('watch') === '1';
  let draft = new Set<string>();
  let kind = '';
  let results: [string, number][] = [];
  const active = () => enabled && selected.size > 0;

  function paint() {
    bar.hidden = false;
    toggle.hidden = !selected.size;
    toggle.setAttribute('aria-pressed', String(active()));
    toggle.querySelector('b')!.textContent = String(selected.size);
    summary.textContent = [...selected].map(nameOf).join(', ');
    summary.hidden = !active();
    summary.title = summary.textContent;
    edit.querySelector('span')!.textContent = selected.size
      ? 'Edit watchlist'
      : 'Follow vendors & platforms';
    edit.querySelector('svg')!.toggleAttribute('hidden', selected.size > 0);
  }
  function persist() {
    const warning = bar.querySelector<HTMLElement>('.watch-warning')!;
    warning.hidden = saveWatchlist(prefs);
    paint();
    refresh();
  }
  function paintPicks() {
    total.textContent = draft.size + ' selected';
    reset.disabled = draft.size === 0;
    picks.replaceChildren();
    for (const key of draft) {
      const remove = document.createElement('button');
      remove.type = 'button';
      const repeated = [...draft].some(
        (other) => key !== other && nameOf(key) === nameOf(other),
      );
      remove.textContent =
        (repeated ? key.replace(':', ' · ') : nameOf(key)) + ' ×';
      remove.setAttribute('aria-label', 'Remove ' + key);
      remove.title = key;
      remove.onclick = () => {
        draft.delete(key);
        paintPicks();
        input.focus({ preventScroll: true });
      };
      picks.append(remove);
    }
    for (const box of choices.querySelectorAll('input'))
      box.checked = draft.has(box.value);
  }

  function showBatch() {
    const start = choices.childElementCount;
    for (const [key, count] of results.slice(start, start + 40)) {
      const row = document.createElement('label');
      const box = document.createElement('input');
      const name = document.createElement('span');
      const meta = document.createElement('small');
      box.type = 'checkbox';
      box.value = key;
      box.checked = draft.has(key);
      name.textContent = nameOf(key);
      meta.textContent = key.split(':')[0] + ' · ' + count;
      row.append(box, name, meta);
      choices.append(row);
    }
    next.hidden = choices.childElementCount >= results.length;
    empty.hidden = results.length > 0;
    if (start) choices.children[start]?.querySelector('input')?.focus();
  }
  function filter() {
    const query = input.value.trim().toLowerCase();
    results = options.filter(
      ([key]) =>
        (!kind || key.startsWith(kind + ':')) &&
        nameOf(key).toLowerCase().includes(query),
    );
    for (const button of groups)
      button.setAttribute('aria-pressed', String(kind === button.dataset.kind));
    choices.replaceChildren();
    choices.parentElement!.scrollTop = 0;
    showBatch();
  }
  edit.onclick = () => {
    draft = new Set(selected);
    kind = '';
    input.value = '';
    filter();
    paintPicks();
    dialog.showModal();
    if (matchMedia('(pointer:fine)').matches) input.focus();
  };
  toggle.onclick = () => {
    enabled = !enabled;
    if (page === 'home') {
      prefs.home = enabled;
      persist();
    } else {
      paint();
      refresh();
    }
  };
  input.oninput = filter;
  for (const button of groups)
    button.onclick = () => {
      kind = button.dataset.kind!;
      filter();
    };
  choices.onchange = (event) => {
    const box = event.target as HTMLInputElement;
    if (box.checked) draft.add(box.value);
    else draft.delete(box.value);
    paintPicks();
    picks.scrollTop = picks.scrollHeight;
  };
  next.onclick = showBatch;
  reset.onclick = () => {
    draft.clear();
    paintPicks();
    input.focus();
  };
  dialog.querySelector<HTMLButtonElement>('[data-dismiss]')!.onclick = () =>
    dialog.close();
  dialog.querySelector<HTMLButtonElement>('[data-apply]')!.onclick = () => {
    selected = new Set(draft);
    enabled = !!selected.size;
    prefs = { topics: [...selected], home: enabled };
    dialog.close();
    persist();
  };
  function restore() {
    const stored = readWatchlist();
    if (JSON.stringify(stored) === JSON.stringify(prefs)) return;
    prefs = stored;
    selected = new Set(prefs.topics);
    if (page === 'home') enabled = prefs.home;
    if (!selected.size) enabled = false;
    paint();
    refresh();
  }
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) restore();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) restore();
  });
  paint();
  return {
    active,
    matches: (topics: string[]) =>
      !active() || topics.some((topic) => selected.has(topic)),
    clearFilter: () => {
      enabled = false;
      paint();
    },
  };
}
