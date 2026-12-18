export const storageKey = 'vm-watchlist';
type Preference = { topics: string[]; home: boolean };

export function readWatchlist(): Preference {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (
      Array.isArray(data?.topics) &&
      data.topics.every((x: unknown) => typeof x === 'string')
    ) {
      return { topics: data.topics, home: data.home !== false };
    }
  } catch {}
  return { topics: [], home: false };
}

export function saveWatchlist(prefs: Preference) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}
