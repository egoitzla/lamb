import { describe, expect, it } from 'vitest';
import type { CourseModule } from '@/lib/moodle/course-modules';
import {
  extensionOf,
  mimeOf,
  parseResourceFileUrl,
  resourceResolver,
} from '@/lib/sources/resolvers/resource';
import { SourceError } from '@/lib/sources/types';
import { LOGIN_URL, mockMoodleFetch, PDF_FILE_URL, PDF_HEADERS } from '../../helpers/moodle-fetch';

const MODULE: CourseModule = {
  cmid: 76,
  modname: 'resource',
  name: 'Python sarrera',
  viewUrl: 'https://moodle.example.org/mod/resource/view.php?id=76',
  iconHint: 'pdf',
};

describe('parseResourceFileUrl', () => {
  it.each([
    [PDF_FILE_URL, { revision: '3', filename: 'Python sarrera.pdf' }],
    [
      'https://moodle.example.org/pluginfile.php/120/mod_resource/content/7/slides.PPTX?forcedownload=1',
      { revision: '7', filename: 'slides.PPTX' },
    ],
    [
      'https://example.org/moodle/pluginfile.php/9/mod_resource/content/1/sub/dir/a.pdf',
      { revision: '1', filename: 'a.pdf' },
    ],
  ])('reads %s', (url, expected) => {
    expect(parseResourceFileUrl(url)).toEqual(expected);
  });

  it.each([
    'https://moodle.example.org/mod/resource/view.php?id=76',
    'https://moodle.example.org/pluginfile.php/120/mod_folder/content/3/a.pdf',
    'https://moodle.example.org/pluginfile.php/120/mod_resource/content/3/',
    'https://moodle.example.org/pluginfile.php/120/mod_resource/content/3/%E0%A4%A.pdf',
    'not a url',
  ])('rejects %s', (url) => {
    expect(parseResourceFileUrl(url)).toBeNull();
  });
});

describe('extensionOf', () => {
  it.each([
    ['a.pdf', 'pdf'],
    ['Slides.PPTX', 'pptx'],
    ['archive.tar.gz', 'gz'],
    ['README', ''],
    ['.hidden', ''],
  ])('%s → %j', (name, extension) => {
    expect(extensionOf(name)).toBe(extension);
  });
});

describe('mimeOf', () => {
  it('drops the parameters', () => {
    expect(mimeOf(new Headers({ 'content-type': 'Application/PDF; charset=binary' }))).toBe(
      'application/pdf',
    );
  });

  it('is null without the header', () => {
    expect(mimeOf(new Headers())).toBeNull();
  });
});

describe('resourceResolver', () => {
  it('follows the redirect to the file with a HEAD request', async () => {
    const fetch = mockMoodleFetch(() => ({ url: PDF_FILE_URL, headers: PDF_HEADERS }));

    await expect(resourceResolver.resolve(MODULE)).resolves.toEqual({
      type: 'file',
      url: PDF_FILE_URL,
      filename: 'Python sarrera.pdf',
      extension: 'pdf',
      mime: 'application/pdf',
      size: 245760,
      revision: '3',
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://moodle.example.org/mod/resource/view.php?id=76&redirect=1',
      expect.objectContaining({ method: 'HEAD', credentials: 'include' }),
    );
  });

  it('leaves the size null when Moodle does not send it', async () => {
    mockMoodleFetch(() => ({ url: PDF_FILE_URL, headers: { 'content-type': 'application/pdf' } }));
    expect(await resourceResolver.resolve(MODULE)).toMatchObject({ size: null });
  });

  it.each([
    ['moodle-login', () => ({ url: LOGIN_URL })],
    ['not-found', () => ({ status: 404 })],
    ['not-found', () => ({ status: 403 })],
    ['unexpected-response', () => ({ status: 500 })],
    // No redirect: e.g. a resource whose file was deleted.
    ['unexpected-response', () => ({ headers: { 'content-type': 'text/html' } })],
    [
      'network',
      () => {
        throw new TypeError('Failed to fetch');
      },
    ],
  ])('fails with %s', async (reason, answer) => {
    mockMoodleFetch(answer);
    const error = await resourceResolver.resolve(MODULE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SourceError);
    expect((error as SourceError).reason).toBe(reason);
  });
});
