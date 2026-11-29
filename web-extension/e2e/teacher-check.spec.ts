/**
 * The teacher check on the simulated Moodle: the extension finds the active tab,
 * injects its scripts into it and follows the user across tabs and pages, all with
 * Chromium's real extension APIs.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const TEACHER = 'You are a teacher in this Moodle course';
const EDIT_MODE_OFF = 'Turn edit mode on to confirm you are a teacher here';
const NO_EDIT_SWITCH = 'No editing access detected in this course';
const NOT_A_COURSE = 'This is not a Moodle course page';

/** The teacher check pill of the side panel. */
const teacherCheck = (panel: Page) => panel.getByRole('status');

test.beforeEach(async ({ logIn }) => {
  await logIn();
});

test('detects a teacher with edit mode on in the course open next to the panel', async ({
  openSidePanel,
  moodle,
}) => {
  const panel = await openSidePanel();
  await moodle.open('/course/view.php?id=10');

  await expect(teacherCheck(panel)).toHaveText(TEACHER);
});

test('follows the course page as edit mode is turned off and the role is switched', async ({
  openSidePanel,
  moodle,
}) => {
  const panel = await openSidePanel();
  const course = await moodle.open('/course/view.php?id=10');
  await expect(teacherCheck(panel)).toHaveText(TEACHER);

  // Moodle reloads the page when edit mode is toggled or the role is switched.
  moodle.serve('/course/view.php?id=10', 'teacher-edit-off.html');
  await course.reload();
  await expect(teacherCheck(panel)).toHaveText(EDIT_MODE_OFF);

  moodle.serve('/course/view.php?id=10', 'student-role-switched.html');
  await course.reload();
  await expect(teacherCheck(panel)).toHaveText(NO_EDIT_SWITCH);
});

test('checks the page again when the user switches tab', async ({ openSidePanel, moodle }) => {
  const panel = await openSidePanel();
  const course = await moodle.open('/course/view.php?id=10');
  await expect(teacherCheck(panel)).toHaveText(TEACHER);

  await moodle.open('/?redirect=0');
  await expect(teacherCheck(panel)).toHaveText(NOT_A_COURSE);

  await course.bringToFront();
  await expect(teacherCheck(panel)).toHaveText(TEACHER);
});

test('a section page counts as its course', async ({ openSidePanel, moodle }) => {
  const panel = await openSidePanel();
  await moodle.open('/course/section.php?id=43');

  await expect(teacherCheck(panel)).toHaveText(TEACHER);
});

test('a page that is not Moodle is not inspected', async ({ openSidePanel, context }) => {
  const panel = await openSidePanel();
  const other = await context.newPage();
  await other.goto('about:blank');
  await other.bringToFront();

  await expect(teacherCheck(panel)).toHaveText(NOT_A_COURSE);
});
