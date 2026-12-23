import type { Brief } from '../lib/brief';
let request: Promise<Brief[]> | undefined;
/** Every advisory, newest first. Fetched once, when something needs it. */
export const all = (): Promise<Brief[]> => (request ??= fetch('/briefing.json').then((r) => { if (!r.ok) throw new Error('index unavailable'); return r.json() as Promise<Brief[]>; }).catch((e) => { request = undefined; throw e; }));
