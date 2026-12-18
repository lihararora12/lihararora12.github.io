import type { CollectionEntry } from 'astro:content';
import { advisoryUrl } from '../lib/content';

const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const longDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});
const currentYear = new Date().getUTCFullYear();
export const priorities = {
  'act-now': 'Act now',
  high: 'High priority',
  watch: 'Watch',
};

// Both the homepage and the full explorer must match the same search terms.
export function searchText({ data }: CollectionEntry<'advisories'>) {
  return [
    data.identifier,
    data.vendor,
    data.product,
    data.title,
    data.summary,
    data.status,
    ...data.technologies,
    ...data.cwes,
    ...data.weaknesses,
    ...data.impacts,
    ...data.evidence,
    ...data.actions,
  ]
    .join(' ')
    .toLowerCase();
}

// Keep topic types distinct even when a vendor and a product share a name.
export function watchTopics(data: CollectionEntry<'advisories'>['data']) {
  return [
    ...new Set([
      'Vendor:' + data.vendor,
      ...data.technologies.map((name) => 'Platform:' + name),
      'Product:' + data.product,
    ]),
  ];
}

export function brief(entry: CollectionEntry<'advisories'>) {
  const { identifier, title, vendor, priority, advisoryDate, evidence } =
    entry.data;
  return {
    url: advisoryUrl(entry),
    identifier,
    title,
    vendor,
    priority,
    date:
      entry.data.advisoryDateLabel ??
      (advisoryDate.getUTCFullYear() === currentYear
        ? shortDate
        : longDate
      ).format(advisoryDate),
    day: advisoryDate.toISOString().slice(0, 10),
    exploited: evidence.some((e) =>
      /^(cisa kev|vendor.confirmed exploitation)$/i.test(e),
    ),
    search: searchText(entry),
    topics: watchTopics(entry.data),
  };
}
export type Brief = ReturnType<typeof brief>;
