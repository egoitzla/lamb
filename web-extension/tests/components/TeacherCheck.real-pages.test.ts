/**
 * TeacherCheck with the real teacher check, on the Moodle pages captured in
 * tests/fixtures/moodle: what a user would see in the side panel on each one.
 */
import { render, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import TeacherCheck from '@/lib/components/TeacherCheck.svelte';
import type { MessageKey } from '@/lib/i18n/en';
import { t } from '@/lib/i18n/index.svelte';
import { fakeExecuteScript, loadFixture, stubActiveTab } from '../helpers/moodle';

const SITE = 'https://moodle.ikasten.io';

describe('TeacherCheck on captured Moodle pages', () => {
  it.each<[string, string, MessageKey]>([
    ['teacher-edit-on.html', `${SITE}/course/view.php?id=10`, 'teacher.yes'],
    ['teacher-edit-off.html', `${SITE}/course/view.php?id=10`, 'teacher.editModeOff'],
    ['teacher-section.html', `${SITE}/course/section.php?id=43`, 'teacher.yes'],
    ['student-role-switched.html', `${SITE}/course/view.php?id=10`, 'teacher.noEditSwitch'],
    ['frontpage.html', `${SITE}/?redirect=0`, 'teacher.notACourse'],
  ])('on %s (%s) shows %s', async (fixture, url, message) => {
    loadFixture(fixture);
    stubActiveTab(url);
    fakeExecuteScript();

    const { container } = render(TeacherCheck);

    // Within the component: Moodle's page has a role="status" of its own (its toasts).
    const status = () => within(container).getByRole('status');
    await vi.waitFor(() => expect(status()).toHaveTextContent(t(message)));
  });
});
