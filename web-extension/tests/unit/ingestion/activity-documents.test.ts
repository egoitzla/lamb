import { describe, expect, it, vi } from 'vitest';
import { activityKey, findAddedActivities } from '@/lib/ingestion/activity-documents';
import type { LambDocumentStatus } from '@/lib/types';
import { SESSION } from '../../helpers/fixtures';

const ACTIVITY = 'https://moodle.example.org/mod/resource/view.php?id=76';

describe('activityKey', () => {
  it.each([
    [ACTIVITY, 'https://moodle.example.org|cm:76'],
    [`${ACTIVITY}&forceview=1#top`, 'https://moodle.example.org|cm:76'],
    ['https://example.org/moodle/mod/url/view.php?id=8', 'https://example.org/moodle|cm:8'],
    ['https://moodle.example.org/course/view.php?id=76', null],
    ['https://moodle.example.org/mod/resource/view.php', null],
    ['not a url', null],
    [null, null],
  ])('%s → %s', (url, key) => {
    expect(activityKey(url)).toBe(key);
  });
});

describe('findAddedActivities', () => {
  const kb = (...documents: [string, LambDocumentStatus][]) => ({
    id: 'kb',
    name: 'x',
    documents: documents.map(([item_id, status]) => ({
      item_id,
      library_id: 'lib',
      title: item_id,
      status,
      problem: null,
      added_at: '',
    })),
  });

  function serve(items: Record<string, { source_url: string | null; original_filename: string }>) {
    const fetch = vi.fn(async (url: string) => {
      const item = items[url.split('/').pop()!];
      return item ? Response.json(item) : Response.json({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetch);
    return fetch;
  }

  it('matches the activity, not the name of the file', async () => {
    serve({ a: { source_url: ACTIVITY, original_filename: 'old-name.pdf' } });
    const isAdded = await findAddedActivities(SESSION, kb(['a', 'ready']));
    expect(isAdded(ACTIVITY, 'new-name.pdf')).toBe(true);
    // Another activity with a file called the same.
    expect(isAdded(ACTIVITY.replace('76', '77'), 'old-name.pdf')).toBe(false);
  });

  it('matches by name the files uploaded by hand', async () => {
    serve({ a: { source_url: null, original_filename: 'notes.pdf' } });
    const isAdded = await findAddedActivities(SESSION, kb(['a', 'importing']));
    expect(isAdded(ACTIVITY, 'notes.pdf')).toBe(true);
    expect(isAdded(ACTIVITY, null)).toBe(false);
  });

  it('leaves out the ones that failed or cannot be looked up', async () => {
    const fetch = serve({ a: { source_url: ACTIVITY, original_filename: 'a.pdf' } });
    const isAdded = await findAddedActivities(
      SESSION,
      kb(['a', 'failed'], ['b', 'withdrawn'], ['gone', 'ready']),
    );
    expect(isAdded(ACTIVITY, 'a.pdf')).toBe(false);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('asks for each document only once', async () => {
    const fetch = serve({ a: { source_url: ACTIVITY, original_filename: 'a.pdf' } });
    await findAddedActivities(SESSION, kb(['a', 'ready']));
    await findAddedActivities(SESSION, kb(['a', 'ready']));
    expect(fetch).toHaveBeenCalledOnce();
  });
});
