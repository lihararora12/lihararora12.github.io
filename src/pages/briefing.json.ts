import { getCollection } from 'astro:content';
import { newestAdvisoriesFirst, isPublished } from '../lib/content';
import { brief } from '../components/briefing';

// The homepage fetches this static index on first interaction.
export async function GET() {
  const entries = (await getCollection('advisories'))
    .filter(isPublished)
    .sort(newestAdvisoriesFirst);
  return Response.json(entries.map(brief));
}
