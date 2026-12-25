import { describe, expect, it } from 'vitest';
import { moodleFileDetector } from '@/lib/sources/detectors/moodle-file';
import { SourceError, type FileTarget } from '@/lib/sources/types';
import { LOGIN_URL, mockMoodleFetch, PDF_FILE_URL } from '../../helpers/moodle-fetch';

const PDF: FileTarget = {
  type: 'file',
  url: PDF_FILE_URL,
  filename: 'Python sarrera.pdf',
  extension: 'pdf',
  mime: 'application/pdf',
  size: 4,
  revision: '3',
};

describe('moodleFileDetector', () => {
  it.each(['pdf', 'txt', 'md', 'csv', 'html', 'docx', 'xlsx', 'xls', 'pptx'])(
    'accepts %s files, which LAMB can ingest',
    (extension) => {
      expect(moodleFileDetector.accepts({ ...PDF, extension })).toBe(true);
    },
  );

  it.each(['doc', 'ppt', 'odt', 'ods', 'odp', 'zip', ''])(
    'does not accept %j files, which no LAMB plugin reads yet',
    (extension) => {
      expect(moodleFileDetector.accepts({ ...PDF, extension })).toBe(false);
    },
  );

  it('does not accept links', () => {
    expect(moodleFileDetector.accepts({ type: 'link', url: 'https://youtu.be/x', title: 'A' })).toBe(false);
  });

  it('downloads the file with the Moodle session', async () => {
    const fetch = mockMoodleFetch(() => ({
      headers: { 'content-type': 'application/pdf' },
      body: '%PDF',
    }));

    const acquired = await moodleFileDetector.acquire(PDF);

    expect(acquired.type).toBe('file');
    if (acquired.type !== 'file') return;
    expect(acquired.filename).toBe('Python sarrera.pdf');
    expect(acquired.mime).toBe('application/pdf');
    expect(await acquired.blob.text()).toBe('%PDF');
    expect(fetch).toHaveBeenCalledWith(
      PDF_FILE_URL,
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('rejects an HTML page answered instead of the file', async () => {
    mockMoodleFetch(() => ({
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: '<p>',
    }));
    await expect(moodleFileDetector.acquire(PDF)).rejects.toMatchObject({
      reason: 'unexpected-response',
    });
  });

  it('rejects when the Moodle session is over', async () => {
    mockMoodleFetch(() => ({ url: LOGIN_URL }));
    const error = await moodleFileDetector.acquire(PDF).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SourceError);
    expect((error as SourceError).reason).toBe('login-required');
  });
});
