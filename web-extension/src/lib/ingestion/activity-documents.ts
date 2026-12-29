/**
 * Which activities of Moodle a knowledge base already has. Each document is uploaded with
 * the page of its activity as `source_url`: LAMB links answers to it, and here it tells
 * which activity a document belongs to, whatever its file is called.
 */
import { fetchLibraryItem } from '../api/libraries';
import { forEachLimited } from '../async';
import type { LambKnowledgeBaseDetails, LambSession } from '../types';

/** LAMB only tells where a document comes from one by one. */
const CONCURRENCY = 6;

/**
 * Identity of an activity from the address of its page: `<site>|cm:<cmid>`. It does not
 * change when the teacher replaces the file. Null if it is not the page of an activity.
 */
export function activityKey(url: string | null): string | null {
  if (!url || !URL.canParse(url)) return null;
  const { origin, pathname, searchParams } = new URL(url);
  const site = /^(.*)\/mod\/\w+\/view\.php$/.exec(pathname)?.[1];
  const cmid = searchParams.get('id') ?? '';
  return site !== undefined && /^\d+$/.test(cmid) ? `${origin}${site}|cm:${cmid}` : null;
}

/** Where a document comes from. */
interface Origin {
  /** See {@link activityKey}; null if it does not come from Moodle. */
  activity: string | null;
  filename: string | null;
}

/** By server and item. The origin of a document never changes. */
const origins = new Map<string, Origin>();

/** Forgets the origins already asked for (e.g. on logout, or between tests). */
export function clearDocumentOrigins(): void {
  origins.clear();
}

/** Tells whether the knowledge base has the content of an activity. */
export type IsAdded = (viewUrl: string, filename: string | null) => boolean;

/**
 * Looks up where the documents of a knowledge base come from. Those that failed do not
 * count, as adding them again is what retries them. One that cannot be looked up is left
 * out: this only warns about duplicates.
 */
export async function findAddedActivities(
  { serverUrl, token }: LambSession,
  kb: LambKnowledgeBaseDetails,
): Promise<IsAdded> {
  const usable = (kb.documents ?? []).filter(
    ({ status }) => status !== 'failed' && status !== 'withdrawn',
  );
  const activities = new Set<string>();
  /** Files somebody uploaded by hand: their name is all there is to compare. */
  const filenames = new Set<string>();

  await forEachLimited(usable, CONCURRENCY, async ({ library_id, item_id }) => {
    const id = `${serverUrl}\n${item_id}`;
    let origin = origins.get(id);
    if (!origin) {
      try {
        const item = await fetchLibraryItem(serverUrl, token, library_id, item_id);
        origin = { activity: activityKey(item.source_url), filename: item.original_filename };
      } catch {
        return;
      }
      origins.set(id, origin);
    }
    if (origin.activity) activities.add(origin.activity);
    else if (origin.filename) filenames.add(origin.filename);
  });

  return (viewUrl, filename) => {
    const key = activityKey(viewUrl);
    return (key !== null && activities.has(key)) || (filename !== null && filenames.has(filename));
  };
}
