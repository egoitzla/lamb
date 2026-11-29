import { describe, expect, it } from 'vitest';
import { checkActiveTab } from '@/lib/teacher';
import { isCoursePageUrl, readActivePageContext } from '@/lib/teacher/context';
import {
  DEFAULT_CFG,
  fakeExecuteScript,
  failExecuteScript,
  loadPage,
  stubActiveTab,
} from '../../helpers/moodle';

const COURSE_URL = 'https://moodle.example.org/course/view.php?id=5';

describe('isCoursePageUrl', () => {
  it.each([
    COURSE_URL,
    'https://moodle.example.org/course/view.php?id=5#section-2',
    'https://moodle.example.org/course/section.php?id=31',
    'https://example.org/moodle/course/view.php?id=5&lang=es',
    'http://localhost:8000/course/edit.php?id=5',
  ])('accepts %s', (url) => {
    expect(isCoursePageUrl(url)).toBe(true);
  });

  it.each([
    undefined,
    '',
    'not a url',
    'https://moodle.example.org/',
    'https://moodle.example.org/course/index.php',
    'https://moodle.example.org/course/view.php',
    'https://moodle.example.org/course/view.php?id=',
    'https://moodle.example.org/course/view.php?id=abc',
    'https://moodle.example.org/course/view.php?id=-5',
    'https://moodle.example.org/mod/forum/view.php?id=5',
    'https://moodle.example.org/course/sub/view.php?id=5',
    'chrome://extensions/?id=5',
  ])('rejects %j', (url) => {
    expect(isCoursePageUrl(url)).toBe(false);
  });
});

describe('readActivePageContext', () => {
  it('gives the context of a Moodle course page, with the course id from M.cfg', async () => {
    // section.php's `id` is a section id: the real course id comes from M.cfg.
    stubActiveTab('https://moodle.example.org/course/section.php?id=31', 12);
    loadPage({ cfg: { ...DEFAULT_CFG, courseId: 5 } });
    fakeExecuteScript();

    await expect(readActivePageContext()).resolves.toEqual({
      ok: true,
      context: {
        tabId: 12,
        url: 'https://moodle.example.org/course/section.php?id=31',
        siteUrl: 'https://moodle.example.org',
        courseId: 5,
      },
    });
  });

  it('does not inspect pages whose URL is not a course page', async () => {
    stubActiveTab('https://www.example.com/');
    const executeScript = fakeExecuteScript();
    await expect(readActivePageContext()).resolves.toEqual({ ok: false, reason: 'not-a-course' });
    expect(executeScript).not.toHaveBeenCalled();
  });

  it.each([
    ['there is no active tab', () => stubActiveTab(undefined).mockResolvedValue([] as never)],
    ['the tab has no URL (no permission)', () => stubActiveTab(undefined)],
  ])('answers not-a-course when %s', async (_, stub) => {
    stub();
    await expect(readActivePageContext()).resolves.toEqual({ ok: false, reason: 'not-a-course' });
  });

  it('answers not-a-course for a look-alike URL that is not Moodle', async () => {
    stubActiveTab(COURSE_URL);
    loadPage({ cfg: null });
    fakeExecuteScript();
    await expect(readActivePageContext()).resolves.toEqual({ ok: false, reason: 'not-a-course' });
  });

  it.each([
    ['the front page', { courseId: 1, siteId: 1 }],
    ['an invalid course id', { courseId: 0, siteId: 1 }],
  ])('answers not-a-course on %s', async (_, ids) => {
    stubActiveTab(COURSE_URL);
    loadPage({ cfg: { ...DEFAULT_CFG, ...ids } });
    fakeExecuteScript();
    await expect(readActivePageContext()).resolves.toEqual({ ok: false, reason: 'not-a-course' });
  });

  it('answers page-unreadable when the page cannot be inspected', async () => {
    stubActiveTab(COURSE_URL);
    failExecuteScript();
    await expect(readActivePageContext()).resolves.toEqual({
      ok: false,
      reason: 'page-unreadable',
    });
  });
});

describe('checkActiveTab (whole chain)', () => {
  it('detects a teacher with edit mode on', async () => {
    stubActiveTab(COURSE_URL);
    loadPage({ editSwitch: 'on' });
    fakeExecuteScript();
    await expect(checkActiveTab()).resolves.toEqual({
      status: 'teacher',
      source: 'dom-edit-switch',
    });
  });

  it('cannot tell for a student (no switch)', async () => {
    stubActiveTab(COURSE_URL);
    loadPage({ editSwitch: 'none' });
    fakeExecuteScript();
    await expect(checkActiveTab()).resolves.toEqual({
      status: 'unknown',
      reason: 'no-edit-switch',
      source: 'dom-edit-switch',
    });
  });

  it('runs no strategy outside a course', async () => {
    stubActiveTab('https://www.example.com/');
    await expect(checkActiveTab()).resolves.toEqual({
      status: 'unknown',
      reason: 'not-a-course',
      source: null,
    });
  });
});
