import { describe, expect, it } from 'vitest';
import {
  MARK_ATTRIBUTE,
  readCourseModules,
  readCourseModulesInTab,
  showModuleMarks,
  showModuleMarksInTab,
  toCourseModules,
} from '@/lib/moodle/course-modules';
import {
  courseModuleHtml,
  courseSectionHtml,
  fakeExecuteScript,
  failExecuteScript,
  loadPage,
} from '../../helpers/moodle';

const PDF = { cmid: 76, modname: 'resource', name: 'Python sarrera', fileIcon: 'pdf' };
const SLIDES = { cmid: 77, modname: 'resource', name: 'Aurkezpena', fileIcon: 'powerpoint' };
const VIDEO = { cmid: 80, modname: 'url', name: 'Bideoa' };
const FORUM = { cmid: 81, modname: 'forum', name: 'Albisteak' };
const LABEL = { cmid: 82, modname: 'label', name: 'Ongi etorri', link: false };

function loadCourse(...modules: Parameters<typeof courseSectionHtml>[0]) {
  loadPage({ content: courseSectionHtml(modules) });
}

function marks() {
  return [...document.querySelectorAll<HTMLElement>(`[${MARK_ATTRIBUTE}]`)];
}

describe('readCourseModules (injected into the page)', () => {
  it('reads the activities of the page from their data attributes', () => {
    loadCourse(PDF, VIDEO);
    expect(readCourseModules()).toEqual([
      {
        cmid: 76,
        modname: 'resource',
        name: 'Python sarrera',
        viewUrl: 'https://moodle.example.org/mod/resource/view.php?id=76',
        iconHint: 'pdf',
      },
      {
        cmid: 80,
        modname: 'url',
        name: 'Bideoa',
        viewUrl: 'https://moodle.example.org/mod/url/view.php?id=80',
        iconHint: null,
      },
    ]);
  });

  it('takes the file type family from the icon, only as a hint', () => {
    loadCourse(SLIDES);
    expect(readCourseModules()[0]?.iconHint).toBe('powerpoint');
  });

  it('reads every activity type that has a page of its own', () => {
    loadCourse(PDF, FORUM);
    expect(readCourseModules().map((module) => module.modname)).toEqual(['resource', 'forum']);
  });

  it('leaves out labels and other activities without a link', () => {
    loadCourse(LABEL, PDF);
    expect(readCourseModules().map((module) => module.cmid)).toEqual([76]);
  });

  it('uses data-activityname, not the visible text with its hidden "File"', () => {
    loadCourse(PDF);
    expect(readCourseModules()[0]?.name).toBe('Python sarrera');
  });

  it('reads each activity once, even if the page shows it twice', () => {
    loadPage({ content: courseSectionHtml([PDF]) + courseSectionHtml([PDF]) });
    expect(readCourseModules()).toHaveLength(1);
  });

  it('ignores items without a valid id or module type', () => {
    loadPage({
      content: `
        <li data-for="cmitem" data-id="abc" class="modtype_resource">
          <a href="https://moodle.example.org/mod/resource/view.php?id=1">A</a></li>
        <li data-for="cmitem" data-id="2" class="activity">
          <a href="https://moodle.example.org/mod/resource/view.php?id=2">B</a></li>`,
    });
    expect(readCourseModules()).toEqual([]);
  });

  it('finds nothing in a page without course content', () => {
    loadPage();
    expect(readCourseModules()).toEqual([]);
  });
});

describe('showModuleMarks (injected into the page)', () => {
  it('adds one icon next to the name of each activity', () => {
    loadCourse(PDF, VIDEO, FORUM);
    expect(showModuleMarks([76, 80], 'LAMB')).toBe(2);

    expect(marks().map((mark) => mark.getAttribute(MARK_ATTRIBUTE))).toEqual(['76', '80']);
    const pdf = document.querySelector('#module-76 .activityname');
    expect(pdf?.querySelector(`[${MARK_ATTRIBUTE}]`)).not.toBeNull();
  });

  it('gives the icon the label as tooltip and accessible name', () => {
    loadCourse(PDF);
    showModuleMarks([76], 'LAMB can add this');
    const [mark] = marks();
    if (!mark) throw new Error('no mark');
    expect(mark.title).toBe('LAMB can add this');
    expect(mark.getAttribute('role')).toBe('img');
    expect(mark.getAttribute('aria-label')).toBe('LAMB can add this');
  });

  it('does not add a second icon when called again', () => {
    loadCourse(PDF);
    showModuleMarks([76], 'LAMB');
    showModuleMarks([76], 'LAMB 2');
    expect(marks()).toHaveLength(1);
    expect(marks()[0]?.title).toBe('LAMB 2');
  });

  it('removes the icons of activities no longer in the list', () => {
    loadCourse(PDF, VIDEO);
    showModuleMarks([76, 80], 'LAMB');
    showModuleMarks([80], 'LAMB');
    expect(marks().map((mark) => mark.getAttribute(MARK_ATTRIBUTE))).toEqual(['80']);
  });

  it('removes every icon with an empty list', () => {
    loadCourse(PDF, VIDEO);
    showModuleMarks([76, 80], 'LAMB');
    expect(showModuleMarks([], '')).toBe(0);
    expect(marks()).toEqual([]);
  });

  it('skips activities that are not in the page', () => {
    loadCourse(PDF);
    expect(showModuleMarks([76, 999], 'LAMB')).toBe(1);
  });
});

describe('toCourseModules', () => {
  it('keeps only well-formed entries', () => {
    const good = { cmid: 1, modname: 'url', name: 'A', viewUrl: 'u', iconHint: null };
    expect(toCourseModules([good, { cmid: '2' }, null, 'x'])).toEqual([good]);
  });

  it('is empty for anything that is not a list', () => {
    expect(toCourseModules(null)).toEqual([]);
    expect(toCourseModules({})).toEqual([]);
  });
});

describe('in the tab', () => {
  it('reads the activities through scripting', async () => {
    loadCourse(PDF);
    const spy = fakeExecuteScript();
    const modules = await readCourseModulesInTab(12);
    expect(modules.map((module) => module.cmid)).toEqual([76]);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ target: { tabId: 12 } }));
  });

  it('shows the icons through scripting', async () => {
    loadCourse(PDF);
    fakeExecuteScript();
    await showModuleMarksInTab(12, [76], 'LAMB');
    expect(marks()).toHaveLength(1);
  });

  it('rejects when the page cannot be read', async () => {
    failExecuteScript();
    await expect(readCourseModulesInTab(12)).rejects.toThrow();
  });
});
