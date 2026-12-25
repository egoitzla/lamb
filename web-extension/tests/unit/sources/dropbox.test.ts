import { describe, expect, it } from 'vitest';
import { dropboxDetector, parseDropboxUrl } from '@/lib/sources/detectors/dropbox';
import type { LinkTarget } from '@/lib/sources/types';
import { mockMoodleFetch } from '../../helpers/moodle-fetch';

const link = (url: string, title = 'Apunteak'): LinkTarget => ({ type: 'link', url, title });
const FILE = link('https://www.dropbox.com/scl/fi/abc123/Notes-1.PDF?rlkey=k1&st=s1&dl=0');

describe('parseDropboxUrl', () => {
  it.each([
    [
      FILE.url,
      'https://www.dropbox.com/scl/fi/abc123/Notes-1.PDF?rlkey=k1&st=s1&dl=1',
      'Notes-1.PDF',
    ],
    [
      'https://www.dropbox.com/s/abc123/My%20notes.pdf',
      'https://www.dropbox.com/s/abc123/My%20notes.pdf?dl=1',
      'My notes.pdf',
    ],
    [
      'https://dropbox.com/s/abc123/a.pdf?raw=1',
      'https://www.dropbox.com/s/abc123/a.pdf?dl=1',
      'a.pdf',
    ],
    [
      'https://dl.dropboxusercontent.com/scl/fi/abc123/a.pdf?rlkey=k1',
      'https://www.dropbox.com/scl/fi/abc123/a.pdf?rlkey=k1&dl=1',
      'a.pdf',
    ],
  ])('downloads %s from its shared link, keeping its access key', (url, downloadUrl, filename) => {
    expect(parseDropboxUrl(url)).toEqual({ downloadUrl, filename, extension: 'pdf' });
  });

  it.each([
    'https://www.dropbox.com/scl/fo/abc123/def?rlkey=k1',
    'https://www.dropbox.com/sh/abc123/def',
    'https://www.dropbox.com/home/a.pdf',
    'https://www.dropbox.com.example.org/s/abc123/a.pdf',
    'https://www.dropbox.com/s/abc123/%E0%A4%A.pdf',
    'not a url',
  ])('does not take %s', (url) => {
    expect(parseDropboxUrl(url)).toBeNull();
  });
});

describe('dropboxDetector', () => {
  it.each([
    ['a.pdf', true],
    ['a.docx', true],
    ['a.zip', false],
    ['a.paper', false],
    ['a', false],
  ])('takes only the types LAMB can ingest: %s', (name, accepted) => {
    expect(dropboxDetector.accepts(link(`https://www.dropbox.com/s/abc123/${name}`))).toBe(
      accepted,
    );
  });

  it('keeps the name the file has in Dropbox', async () => {
    expect(await dropboxDetector.expectedFile(FILE)).toEqual({
      filename: 'Notes-1.PDF',
      extension: 'pdf',
    });
  });

  it('downloads it without the Dropbox session', async () => {
    const fetch = mockMoodleFetch(() => ({
      headers: { 'content-type': 'application/binary' },
      body: '%PDF',
    }));
    const acquired = await dropboxDetector.acquire(FILE);
    expect(acquired).toMatchObject({ type: 'file', filename: 'Notes-1.PDF' });
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/rlkey=k1.*dl=1$/),
      expect.objectContaining({ credentials: 'omit' }),
    );
  });

  it('takes the page Dropbox answers with as a file that is private or gone', async () => {
    mockMoodleFetch(() => ({
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: '<p>',
    }));
    await expect(dropboxDetector.acquire(FILE)).rejects.toMatchObject({
      reason: 'dropbox-not-available',
    });
  });

  it.each([
    [404, 'dropbox-not-available'],
    [429, 'dropbox-unexpected-response'],
  ])('tells what a %i means', async (status, reason) => {
    mockMoodleFetch(() => ({ status }));
    await expect(dropboxDetector.acquire(FILE)).rejects.toMatchObject({ reason });
  });

  it('tells when Dropbox cannot be reached', async () => {
    mockMoodleFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(dropboxDetector.acquire(FILE)).rejects.toMatchObject({
      reason: 'dropbox-network',
    });
  });
});
