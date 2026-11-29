/**
 * The teacher check against pages captured from a real Moodle (moodle.ikasten.io,
 * Moodle 4.x, Boost theme). The synthetic pages of the other tests only match Moodle
 * as far as they were written to; these catch a change in Moodle's real markup.
 */
import { describe, expect, it } from 'vitest';
import { readCfgFields } from '@/lib/moodle/cfg';
import { checkActiveTab } from '@/lib/teacher';
import { readActivePageContext } from '@/lib/teacher/context';
import { readEditSwitch } from '@/lib/teacher/strategies/dom-edit-switch';
import type { TeacherVerdict } from '@/lib/teacher/types';
import {
  fakeExecuteScript,
  fixtureNames,
  loadFixture,
  readFixture,
  stubActiveTab,
} from '../../helpers/moodle';

const SITE = 'https://moodle.ikasten.io';

interface Expected {
  /** URL the page was captured at. */
  url: string;
  cfg: { wwwroot: string; courseId: number; siteId: number };
  editSwitch: 'on' | 'off' | 'absent';
  verdict: TeacherVerdict;
}

const PAGES: Record<string, Expected> = {
  'teacher-edit-on.html': {
    url: `${SITE}/course/view.php?id=10`,
    cfg: { wwwroot: SITE, courseId: 10, siteId: 1 },
    editSwitch: 'on',
    verdict: { status: 'teacher', source: 'dom-edit-switch' },
  },
  'teacher-edit-off.html': {
    url: `${SITE}/course/view.php?id=10`,
    cfg: { wwwroot: SITE, courseId: 10, siteId: 1 },
    editSwitch: 'off',
    verdict: { status: 'unknown', reason: 'edit-mode-off', source: 'dom-edit-switch' },
  },
  // The URL `id` (43) is a section; the course comes from M.cfg.
  'teacher-section.html': {
    url: `${SITE}/course/section.php?id=43`,
    cfg: { wwwroot: SITE, courseId: 10, siteId: 1 },
    editSwitch: 'on',
    verdict: { status: 'teacher', source: 'dom-edit-switch' },
  },
  // The teacher account with its role switched to student: Moodle renders no switch.
  'student-role-switched.html': {
    url: `${SITE}/course/view.php?id=10`,
    cfg: { wwwroot: SITE, courseId: 10, siteId: 1 },
    editSwitch: 'absent',
    verdict: { status: 'unknown', reason: 'no-edit-switch', source: 'dom-edit-switch' },
  },
  // Captured by a site admin with edit mode on: the switch is there, yet it is no course.
  'frontpage.html': {
    url: `${SITE}/?redirect=0`,
    cfg: { wwwroot: SITE, courseId: 1, siteId: 1 },
    editSwitch: 'on',
    verdict: { status: 'unknown', reason: 'not-a-course', source: null },
  },
};

describe('captured Moodle pages', () => {
  it('every fixture has an expectation, and every expectation a fixture', () => {
    expect(fixtureNames()).toEqual(Object.keys(PAGES).sort());
  });

  it.each(fixtureNames())('%s carries no real sesskey', (name) => {
    const html = readFixture(name);
    // As JSON in M.cfg, in URLs (`?sesskey=`) and in hidden form fields.
    const values = [...html.matchAll(/sesskey(?:"\s*:\s*"|=|"\s+value=")([^"&\s<]+)/g)].map(
      (m) => m[1],
    );
    expect(values.length).toBeGreaterThan(0);
    expect(new Set(values)).toEqual(new Set(['SESSKEY_REMOVED']));
  });

  it.each(fixtureNames())('%s shows only placeholder names', (name) => {
    loadFixture(name);
    // Site name, course names and user names, wherever Moodle and its plugins print them.
    expect(document.title).toMatch(/ \| Moodle$/);
    expect(document.querySelector('.navbar-brand')?.textContent?.trim()).toBe('Moodle');
    for (const el of document.querySelectorAll('.usermenu .userinitials')) {
      expect(el.getAttribute('title')).toBe('Test Teacher');
      expect(el.textContent?.trim()).toBe('TT');
    }
    for (const el of document.querySelectorAll('[data-coursename]')) {
      expect(el.getAttribute('data-coursename')).toBe('Test course');
    }
    const html = readFixture(name);
    for (const [, user, course] of html.matchAll(
      /amd\.init\("\d+", \d+, \d+, "([^"]*)", "([^"]*)"/g,
    )) {
      expect([user, course]).toEqual(['Test', 'Test course']);
    }
  });

  describe.each(Object.entries(PAGES))('%s', (name, expected) => {
    it('M.cfg is read with the right course and site', () => {
      loadFixture(name);
      expect(readCfgFields(['wwwroot', 'courseId', 'siteId'])).toEqual(expected.cfg);
    });

    it(`the edit mode switch reads ${expected.editSwitch}`, () => {
      loadFixture(name);
      expect(readEditSwitch()).toBe(expected.editSwitch);
    });

    it(`the whole check answers ${JSON.stringify(expected.verdict)}`, async () => {
      loadFixture(name);
      stubActiveTab(expected.url);
      fakeExecuteScript();
      await expect(checkActiveTab()).resolves.toEqual(expected.verdict);
    });
  });

  it('section.php gets the real course id, not the section id of its URL', async () => {
    loadFixture('teacher-section.html');
    stubActiveTab(`${SITE}/course/section.php?id=43`, 7);
    fakeExecuteScript();
    await expect(readActivePageContext()).resolves.toEqual({
      ok: true,
      context: {
        tabId: 7,
        url: `${SITE}/course/section.php?id=43`,
        siteUrl: SITE,
        courseId: 10,
      },
    });
  });

  it('the front page is no course even behind a course-like URL', async () => {
    // Moodle shows the front page for course/view.php?id=<site id>.
    loadFixture('frontpage.html');
    stubActiveTab(`${SITE}/course/view.php?id=1`);
    fakeExecuteScript();
    await expect(readActivePageContext()).resolves.toEqual({ ok: false, reason: 'not-a-course' });
  });
});
