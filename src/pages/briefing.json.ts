import { getCollection } from 'astro:content';
import { newestAdvisoriesFirst, isPublished } from '../lib/content';
import { brief } from '../lib/brief';

// The static index the home page and explorer search in the browser.
export async function GET() {
  const entries = (await getCollection('advisories')).filter(isPublished).sort(newestAdvisoriesFirst);
  return Response.json(entries.map(brief));
}
