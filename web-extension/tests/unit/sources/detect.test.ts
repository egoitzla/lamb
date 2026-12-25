import { describe, expect, it } from 'vitest';
import type { CourseModule } from '@/lib/moodle/course-modules';
import { acquire, detectModule } from '@/lib/sources/detect';
import { DETECTORS, MARKED_MODULES, RESOLVERS } from '@/lib/sources/registry';
import {
  linkPageHtml,
  mockMoodleFetch,
  PDF_FILE_URL,
  PDF_HEADERS,
} from '../../helpers/moodle-fetch';

function module(modname: string, cmid = 76): CourseModule {
  return {
    cmid,
    modname,
    name: 'A',
    viewUrl: `https://moodle.example.org/mod/${modname}/view.php?id=${cmid}`,
    iconHint: null,
  };
}

describe('registry', () => {
  it('supports files stored in Moodle and links to Google, Dropbox and OneDrive', () => {
    expect(RESOLVERS.map((resolver) => resolver.modname)).toEqual(['resource', 'url']);
    expect(DETECTORS.map((detector) => detector.kind)).toEqual([
      'moodle-file',
      'google-docs',
      'dropbox',
      'onedrive',
    ]);
  });

  it('marks in the course only files: a link may go anywhere', () => {
    expect(MARKED_MODULES).toEqual(['resource']);
  });
});

describe('detectModule', () => {
  it('detects a PDF of Moodle', async () => {
    mockMoodleFetch(() => ({ url: PDF_FILE_URL, headers: PDF_HEADERS }));
    const detection = await detectModule(module('resource'));
    expect(detection).toMatchObject({
      status: 'detected',
      kind: 'moodle-file',
      target: { type: 'file', filename: 'Python sarrera.pdf' },
    });
  });

  it('detects a Google document behind a link', async () => {
    const url = 'https://docs.google.com/document/d/1abcdefghijklmnopqrstuvwxyz/edit';
    mockMoodleFetch(() => ({ body: linkPageHtml(url) }));
    expect(await detectModule(module('url'))).toEqual({
      status: 'detected',
      kind: 'google-docs',
      target: { type: 'link', url, title: 'A' },
      file: { filename: 'A.docx', extension: 'docx' },
    });
  });

  it('fails when the document behind the link is not public', async () => {
    mockMoodleFetch((url) =>
      url.includes('docs.google.com')
        ? { status: 401 }
        : { body: linkPageHtml('https://docs.google.com/document/d/1abcdefghijklmnopqrstuvwxyz') },
    );
    expect(await detectModule(module('url'))).toEqual({
      status: 'failed',
      reason: 'not-available',
      kind: 'google-docs',
    });
  });

  it('detects a Dropbox file behind a link', async () => {
    const url = 'https://www.dropbox.com/scl/fi/abc123/a.pdf?rlkey=k1&dl=0';
    mockMoodleFetch(() => ({ body: linkPageHtml(url) }));
    expect(await detectModule(module('url'))).toMatchObject({
      status: 'detected',
      kind: 'dropbox',
      target: { type: 'link', url },
    });
  });

  it('tells the type of a linked file LAMB cannot take', async () => {
    mockMoodleFetch((url) =>
      url.includes('microsoftpersonalcontent')
        ? { headers: { 'content-disposition': 'attachment; filename="a.zip"' } }
        : { body: linkPageHtml('https://1drv.ms/u/c/3c18a420/IQCf-8smTWADQbmO-Ipq8sS7') },
    );
    expect(await detectModule(module('url'))).toMatchObject({
      status: 'unsupported',
      reason: 'target',
      file: { extension: 'zip' },
    });
  });

  it('does not take links to other sites', async () => {
    mockMoodleFetch(() => ({ body: linkPageHtml('https://example.org/') }));
    expect(await detectModule(module('url'))).toMatchObject({
      status: 'unsupported',
      reason: 'target',
      target: { type: 'link' },
    });
  });

  it('does not resolve module types without a resolver', async () => {
    const fetch = mockMoodleFetch(() => ({}));
    expect(await detectModule(module('forum'))).toEqual({
      status: 'unsupported',
      reason: 'module-type',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tells a file no detector takes, with what it is', async () => {
    mockMoodleFetch(() => ({
      url: 'https://moodle.example.org/pluginfile.php/1/mod_resource/content/1/slides.odp',
    }));
    expect(await detectModule(module('resource'))).toMatchObject({
      status: 'unsupported',
      reason: 'target',
      target: { extension: 'odp' },
    });
  });

  it('answers with the failure instead of rejecting', async () => {
    mockMoodleFetch(() => ({ status: 404 }));
    expect(await detectModule(module('resource'))).toEqual({
      status: 'failed',
      reason: 'not-found',
      // Moodle failed: what is behind the activity is not known yet.
      kind: null,
    });
  });
});

describe('acquire', () => {
  it('fetches with the detector of the kind', async () => {
    mockMoodleFetch((_url, init) =>
      init?.method === 'HEAD'
        ? { url: PDF_FILE_URL, headers: PDF_HEADERS }
        : { headers: { 'content-type': 'application/pdf' }, body: '%PDF' },
    );
    const detection = await detectModule(module('resource'));
    if (detection.status !== 'detected') throw new Error('not detected');

    const acquired = await acquire(detection);
    expect(acquired).toMatchObject({ type: 'file', filename: 'Python sarrera.pdf' });
  });
});
