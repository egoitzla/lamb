import { afterEach, describe, expect, it } from 'vitest';
import {
  clearIngestionPluginCache,
  compatiblePlugins,
  loadIngestionPlugins,
  normalizeFileType,
  resolvePlugin,
  type PluginPreferences,
} from '@/lib/ingestion/plugins';
import { moodleFileDetector } from '@/lib/sources/detectors/moodle-file';
import type { LambIngestionPlugin } from '@/lib/types';
import { mockFetch } from '../../helpers/fetch';

function plugin(name: string, kind: string, types: string[]): LambIngestionPlugin {
  return { name, description: '', kind, supported_file_types: types };
}

// As the KB server lists them, file types written in its different ways.
const MARKITDOWN = plugin('markitdown_ingest', 'file-ingest', ['pdf', 'docx', 'txt', 'md']);
const SIMPLE = plugin('simple_ingest', 'file-ingest', ['txt', 'md', 'html']);
const HIERARCHICAL = plugin('hierarchical_ingest', 'file-ingest', ['*.md']);
const PLUS = plugin('markitdown_plus_ingest', 'file-ingest', ['.PDF', 'docx']);
const YOUTUBE = plugin('youtube_transcript_ingest', 'remote-ingest', ['txt', 'srt']);
const PLUGINS = [YOUTUBE, PLUS, SIMPLE, HIERARCHICAL, MARKITDOWN];

const names = (plugins: LambIngestionPlugin[]) => plugins.map((p) => p.name);

const REMOTE: PluginPreferences = {
  preferredPlugins: ['youtube_transcript_ingest'],
  allowFallback: false,
};

describe('normalizeFileType', () => {
  it.each([
    ['pdf', 'pdf'],
    ['*.md', 'md'],
    ['.PDF', 'pdf'],
    [' docx ', 'docx'],
  ])('%j → %j', (raw, expected) => expect(normalizeFileType(raw)).toBe(expected));
});

describe('compatiblePlugins', () => {
  it('puts the preferred plugins first, then the others that take the type by name', () => {
    expect(names(compatiblePlugins(moodleFileDetector, 'pdf', PLUGINS))).toEqual([
      'markitdown_ingest',
      'markitdown_plus_ingest',
    ]);
    expect(names(compatiblePlugins(moodleFileDetector, 'md', PLUGINS))).toEqual([
      'markitdown_ingest',
      'simple_ingest',
      'hierarchical_ingest',
    ]);
  });

  it('matches the extension whatever its case', () => {
    expect(names(compatiblePlugins(moodleFileDetector, 'PDF', PLUGINS))).toContain(
      'markitdown_ingest',
    );
  });

  it('never offers a remote plugin for a file, even if it lists the type', () => {
    expect(names(compatiblePlugins(moodleFileDetector, 'txt', PLUGINS))).not.toContain(
      'youtube_transcript_ingest',
    );
  });

  it('offers only the preferred remote plugins for remote content', () => {
    const urlIngest = plugin('url_ingest', 'remote-ingest', ['txt']);
    expect(names(compatiblePlugins(REMOTE, null, [...PLUGINS, urlIngest]))).toEqual([
      'youtube_transcript_ingest',
    ]);
  });

  it('offers nothing for a type no plugin takes', () => {
    expect(compatiblePlugins(moodleFileDetector, 'odt', PLUGINS)).toEqual([]);
    expect(compatiblePlugins(moodleFileDetector, '', PLUGINS)).toEqual([]);
  });
});

describe('resolvePlugin', () => {
  it('takes the first preferred plugin the server has', () => {
    expect(resolvePlugin(moodleFileDetector, 'pdf', PLUGINS)).toEqual({
      status: 'resolved',
      plugin: MARKITDOWN,
      source: 'preferred',
      skipped: [],
    });
    expect(resolvePlugin(moodleFileDetector, 'html', PLUGINS)).toMatchObject({
      plugin: SIMPLE,
      source: 'preferred',
    });
  });

  it('falls back to another plugin that takes the type', () => {
    expect(resolvePlugin(moodleFileDetector, 'pdf', [SIMPLE, PLUS])).toMatchObject({
      status: 'resolved',
      plugin: PLUS,
      source: 'fallback',
    });
  });

  it('does not fall back for remote sources', () => {
    const urlIngest = plugin('url_ingest', 'remote-ingest', ['txt']);
    expect(resolvePlugin(REMOTE, null, [urlIngest])).toEqual({
      status: 'unavailable',
      reason: 'no-compatible-plugin',
      skipped: [],
    });
  });

  it('applies the item override before the saved default', () => {
    expect(
      resolvePlugin(moodleFileDetector, 'pdf', PLUGINS, {
        override: 'markitdown_plus_ingest',
        saved: 'markitdown_ingest',
      }),
    ).toMatchObject({ plugin: PLUS, source: 'override', skipped: [] });
    expect(
      resolvePlugin(moodleFileDetector, 'pdf', PLUGINS, { saved: 'markitdown_plus_ingest' }),
    ).toMatchObject({ plugin: PLUS, source: 'saved' });
  });

  it('skips and reports choices the server cannot apply', () => {
    expect(
      resolvePlugin(moodleFileDetector, 'pdf', PLUGINS, {
        override: 'simple_ingest', // does not take PDF
        saved: 'gone_ingest', // not on the server any more
      }),
    ).toEqual({
      status: 'resolved',
      plugin: MARKITDOWN,
      source: 'preferred',
      skipped: ['simple_ingest', 'gone_ingest'],
    });
  });

  it('says when nothing can take the content', () => {
    expect(resolvePlugin(moodleFileDetector, 'odt', PLUGINS, { saved: 'x' })).toEqual({
      status: 'unavailable',
      reason: 'no-compatible-plugin',
      skipped: ['x'],
    });
  });
});

describe('loadIngestionPlugins', () => {
  const SESSION = { serverUrl: 'http://lamb.test', token: 'tok' };
  afterEach(clearIngestionPluginCache);

  it('asks the server once per session', async () => {
    const fetch = mockFetch(200, { plugins: PLUGINS });
    await loadIngestionPlugins(SESSION);
    await expect(loadIngestionPlugins(SESSION)).resolves.toEqual(PLUGINS);
    expect(fetch).toHaveBeenCalledOnce();

    await loadIngestionPlugins({ ...SESSION, token: 'other' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('asks again after a failure', async () => {
    mockFetch(500, {});
    await expect(loadIngestionPlugins(SESSION)).rejects.toThrow();
    const fetch = mockFetch(200, { plugins: PLUGINS });
    await expect(loadIngestionPlugins(SESSION)).resolves.toEqual(PLUGINS);
    expect(fetch).toHaveBeenCalledOnce();
  });
});
