import { describe, expect, it } from 'vitest';
import type { CourseModule } from '@/lib/moodle/course-modules';
import { acquire, detectModule } from '@/lib/sources/detect';
import { DETECTORS, SUPPORTED_MODULES } from '@/lib/sources/registry';
import { mockMoodleFetch, PDF_FILE_URL, PDF_HEADERS } from '../../helpers/moodle-fetch';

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
  it('supports files stored in Moodle for now', () => {
    expect(SUPPORTED_MODULES).toEqual(['resource']);
    expect(DETECTORS.map((detector) => detector.kind)).toEqual(['moodle-file']);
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
      url: 'https://moodle.example.org/pluginfile.php/1/mod_resource/content/1/slides.pptx',
    }));
    expect(await detectModule(module('resource'))).toMatchObject({
      status: 'unsupported',
      reason: 'target',
      target: { extension: 'pptx' },
    });
  });

  it('answers with the failure instead of rejecting', async () => {
    mockMoodleFetch(() => ({ status: 404 }));
    expect(await detectModule(module('resource'))).toEqual({
      status: 'failed',
      reason: 'not-found',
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
