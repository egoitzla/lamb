import { describe, expect, it } from 'vitest';
import { MARK_ATTRIBUTE } from '@/lib/moodle/course-modules';
import { clearMarks, markActiveTab, SUPPORTED_MODULES } from '@/lib/resources/marks';
import {
  courseSectionHtml,
  fakeExecuteScript,
  failExecuteScript,
  loadPage,
  stubActiveTab,
} from '../../helpers/moodle';

const COURSE_URL = 'https://moodle.example.org/course/view.php?id=5';

function loadCourse() {
  loadPage({
    content: courseSectionHtml([
      { cmid: 76, modname: 'resource', name: 'Python sarrera', fileIcon: 'pdf' },
      { cmid: 80, modname: 'url', name: 'Bideoa' },
      { cmid: 81, modname: 'forum', name: 'Albisteak' },
      { cmid: 82, modname: 'label', name: 'Ongi etorri', link: false },
    ]),
  });
}

function markedIds() {
  return [...document.querySelectorAll(`[${MARK_ATTRIBUTE}]`)].map((mark) =>
    Number(mark.getAttribute(MARK_ATTRIBUTE)),
  );
}

describe('markActiveTab', () => {
  it('marks only the supported activities of the course page', async () => {
    loadCourse();
    stubActiveTab(COURSE_URL);
    fakeExecuteScript();

    const result = await markActiveTab('LAMB');

    expect(result.tabId).toBe(12);
    expect(result.modules.map((module) => module.cmid)).toEqual([76, 80]);
    expect(markedIds()).toEqual([76, 80]);
  });

  it('supports files and links', () => {
    expect(SUPPORTED_MODULES).toEqual(['resource', 'url']);
  });

  it('does not touch pages that are not a course', async () => {
    loadCourse();
    stubActiveTab('https://example.org/');
    const spy = fakeExecuteScript();

    expect(await markActiveTab('LAMB')).toEqual({ tabId: null, modules: [] });
    expect(spy).not.toHaveBeenCalled();
  });

  it('marks nothing when the page cannot be read', async () => {
    loadCourse();
    stubActiveTab(COURSE_URL);
    failExecuteScript();

    expect(await markActiveTab('LAMB')).toEqual({ tabId: null, modules: [] });
  });
});

describe('clearMarks', () => {
  it('removes the icons from the tab', async () => {
    loadCourse();
    stubActiveTab(COURSE_URL);
    fakeExecuteScript();
    await markActiveTab('LAMB');

    await clearMarks(12);
    expect(markedIds()).toEqual([]);
  });

  it('does not fail when the tab is gone', async () => {
    failExecuteScript('No tab with id: 12');
    await expect(clearMarks(12)).resolves.toBeUndefined();
  });
});
