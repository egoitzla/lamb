import { describe, expect, it, vi } from 'vitest';
import { CourseResources } from '@/lib/sources/course-resources.svelte';
import {
  courseSectionHtml,
  fakeExecuteScript,
  failExecuteScript,
  loadPage,
  stubActiveTab,
} from '../../helpers/moodle';
import { mockMoodleFetch, PDF_FILE_URL, PDF_HEADERS } from '../../helpers/moodle-fetch';

const COURSE_URL = 'https://moodle.example.org/course/view.php?id=5';

function loadCourse() {
  loadPage({
    content: courseSectionHtml([
      { cmid: 76, modname: 'resource', name: 'Python sarrera', fileIcon: 'pdf' },
      { cmid: 81, modname: 'forum', name: 'Albisteak' },
    ]),
  });
  stubActiveTab(COURSE_URL);
  fakeExecuteScript();
}

function moodleServesPdf() {
  return mockMoodleFetch((_url, init) =>
    init?.method === 'HEAD'
      ? { url: PDF_FILE_URL, headers: PDF_HEADERS }
      : { headers: { 'content-type': 'application/pdf' }, body: '%PDF' },
  );
}

describe('CourseResources', () => {
  it('lists the activities of the course and detects each one', async () => {
    loadCourse();
    moodleServesPdf();
    const resources = new CourseResources();

    await resources.load();

    expect(resources.status).toBe('ready');
    expect(resources.items.map((item) => [item.module.cmid, item.detection?.status])).toEqual([
      [76, 'detected'],
      [81, 'unsupported'],
    ]);
  });

  it('tells when the active tab is not a course', async () => {
    stubActiveTab('https://example.org/');
    const resources = new CourseResources();
    await resources.load();
    expect(resources.status).toBe('not-a-course');
    expect(resources.items).toEqual([]);
  });

  it('tells when the page cannot be read', async () => {
    stubActiveTab(COURSE_URL);
    failExecuteScript();
    const resources = new CourseResources();
    await resources.load();
    expect(resources.status).toBe('page-unreadable');
  });

  it('downloads a detected file into an object URL, freed on dispose', async () => {
    loadCourse();
    moodleServesPdf();
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pdf');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const resources = new CourseResources();
    await resources.load();

    await resources.download(resources.items[0]!);

    expect(resources.items[0]?.download).toEqual({
      status: 'done',
      href: 'blob:pdf',
      filename: 'Python sarrera.pdf',
      size: 4,
    });
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    resources.dispose();
    expect(revoke).toHaveBeenCalledWith('blob:pdf');
  });

  it('keeps the failure of a download, to try again', async () => {
    loadCourse();
    moodleServesPdf();
    const resources = new CourseResources();
    await resources.load();
    mockMoodleFetch(() => ({ status: 404 }));

    await resources.download(resources.items[0]!);

    expect(resources.items[0]?.download).toEqual({ status: 'failed', reason: 'not-found' });
  });

  it('does not download what was not detected', async () => {
    loadCourse();
    const fetch = moodleServesPdf();
    const resources = new CourseResources();
    await resources.load();
    fetch.mockClear();

    await resources.download(resources.items[1]!);

    expect(fetch).not.toHaveBeenCalled();
    expect(resources.items[1]?.download).toEqual({ status: 'idle' });
  });

  it('drops the answer of an outdated load', async () => {
    loadCourse();
    moodleServesPdf();
    const resources = new CourseResources();
    const first = resources.load();
    stubActiveTab('https://example.org/');
    const second = resources.load();
    await Promise.all([first, second]);
    expect(resources.status).toBe('not-a-course');
  });
});
