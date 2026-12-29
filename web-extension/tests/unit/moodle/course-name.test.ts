import { describe, expect, it } from 'vitest';
import { readCourseName, readCourseNameInTab } from '@/lib/moodle/course-name';
import { failExecuteScript, fakeExecuteScript, loadFixture, loadPage } from '../../helpers/moodle';

describe('readCourseName', () => {
  it.each(['teacher-edit-on.html', 'teacher-edit-off.html', 'student-role-switched.html'])(
    'takes the heading of the main page of the course (%s)',
    (page) => {
      loadFixture(page);
      expect(readCourseName(10, true)).toBe('Test course');
    },
  );

  it('takes the full name from the breadcrumb of a section, not its heading', () => {
    loadFixture('teacher-section.html');
    expect(readCourseName(10, false)).toBe('Test course');
  });

  it('is null rather than the name of something else', () => {
    loadFixture('teacher-section.html');
    expect(readCourseName(11, false)).toBeNull();
    loadPage();
    expect(readCourseName(5, true)).toBeNull();
  });
});

describe('readCourseNameInTab', () => {
  it('tells the main page by its address', async () => {
    loadFixture('teacher-edit-on.html');
    fakeExecuteScript();
    const site = 'https://moodle.example.org/course';
    await expect(readCourseNameInTab(1, `${site}/view.php?id=10`, 10)).resolves.toBe('Test course');
    await expect(readCourseNameInTab(1, `${site}/section.php?id=43`, 10)).resolves.toBeNull();
  });

  it('does without it when the page cannot be read', async () => {
    failExecuteScript();
    await expect(readCourseNameInTab(1, 'https://a.test/course/view.php?id=1', 1)).resolves.toBeNull();
  });
});
