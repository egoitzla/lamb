import { describe, expect, it } from 'vitest';
import { exportUrl, googleDocsDetector, parseGoogleUrl } from '@/lib/sources/detectors/google-docs';
import type { LinkTarget } from '@/lib/sources/types';
import { mockMoodleFetch } from '../../helpers/moodle-fetch';

const ID = '1abcdefghijklmnop_qrstuv-wxyz';
const link = (url: string, title = 'Apunteak'): LinkTarget => ({ type: 'link', url, title });
const DOC = link(`https://docs.google.com/document/d/${ID}/edit?usp=sharing`);

describe('parseGoogleUrl', () => {
  it.each([
    [`https://docs.google.com/document/d/${ID}/edit?usp=sharing`, 'document'],
    [`https://docs.google.com/document/d/${ID}`, 'document'],
    [`https://docs.google.com/document/u/1/d/${ID}/view`, 'document'],
    [`https://docs.google.com/a/ehu.eus/document/d/${ID}/edit`, 'document'],
    [`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`, 'spreadsheets'],
    [`https://docs.google.com/presentation/d/${ID}/edit`, 'presentation'],
  ])('reads %s', (url, type) => {
    expect(parseGoogleUrl(url)).toEqual({ type, id: ID, resourceKey: null });
  });

  it.each([
    `https://docs.google.com/document/d/e/2PACX-${ID}/pub`,
    `https://docs.google.com/forms/d/${ID}/viewform`,
    `https://drive.google.com/file/d/${ID}/view`,
    `https://drive.google.com/drive/folders/${ID}`,
    `https://example.org/document/d/${ID}/edit`,
    'not a url',
  ])('does not take %s', (url) => {
    expect(parseGoogleUrl(url)).toBeNull();
  });
});

describe('exportUrl', () => {
  it.each([
    ['document', 'export?format=docx'],
    ['spreadsheets', 'export?format=xlsx'],
    ['presentation', 'export/pptx'],
  ] as const)('exports a %s to Office', (type, path) => {
    expect(exportUrl({ type, id: ID, resourceKey: null })).toBe(
      `https://docs.google.com/${type}/d/${ID}/${path}`,
    );
  });

  it('keeps the resource key of older links', () => {
    expect(exportUrl({ type: 'document', id: ID, resourceKey: '0-abc' })).toContain(
      '?format=docx&resourcekey=0-abc',
    );
  });
});

describe('googleDocsDetector', () => {
  it.each([
    ['1. gaia: sarrera / intro', '1. gaia sarrera intro.docx'],
    ['Apunteak.docx', 'Apunteak.docx'],
    ['???', 'document.docx'],
  ])('names the file of %j after the activity', (title, filename) => {
    expect(googleDocsDetector.expectedFile(link(DOC.url, title))).toEqual({
      filename,
      extension: 'docx',
    });
  });

  it('downloads it without the Google session', async () => {
    const fetch = mockMoodleFetch(() => ({ body: 'PK' }));
    const acquired = await googleDocsDetector.acquire(DOC);
    expect(acquired).toMatchObject({ type: 'file', filename: 'Apunteak.docx' });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      `https://docs.google.com/document/d/${ID}/export?format=docx`,
      expect.objectContaining({ credentials: 'omit' }),
    );
  });

  it.each([
    [401, 'google-not-public'],
    [403, 'google-not-public'],
    [404, 'google-not-found'],
    [500, 'google-unexpected-response'],
  ])('tells what a %i means', async (status, reason) => {
    mockMoodleFetch(() => ({ status }));
    await expect(googleDocsDetector.acquire(DOC)).rejects.toMatchObject({ reason });
  });

  it('takes an unreadable redirect (Google’s login page) as not public', async () => {
    mockMoodleFetch((_url, init) => {
      if (init?.redirect === 'follow') throw new TypeError('Failed to fetch');
      return {};
    });
    await expect(googleDocsDetector.acquire(DOC)).rejects.toMatchObject({
      reason: 'google-not-public',
    });
  });

  it('tells when Google cannot be reached', async () => {
    mockMoodleFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(googleDocsDetector.acquire(DOC)).rejects.toMatchObject({
      reason: 'google-network',
    });
  });

  it('rejects a page answered instead of the document', async () => {
    mockMoodleFetch(() => ({ headers: { 'content-type': 'text/html' }, body: '<p>' }));
    await expect(googleDocsDetector.acquire(DOC)).rejects.toMatchObject({
      reason: 'google-unexpected-response',
    });
  });
});
