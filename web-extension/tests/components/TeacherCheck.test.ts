/**
 * TeacherCheck with the teacher check mocked: what it shows for each verdict, when it
 * checks again, and which answer wins when checks overlap.
 */
import { render, screen } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TeacherCheck from '@/lib/components/TeacherCheck.svelte';
import type { MessageKey } from '@/lib/i18n/en';
import { t } from '@/lib/i18n/index.svelte';
import { checkActiveTab, watchActivePage, type TeacherVerdict } from '@/lib/teacher';
import type { UnknownReason } from '@/lib/teacher/types';

vi.mock('@/lib/teacher', () => ({ checkActiveTab: vi.fn(), watchActivePage: vi.fn() }));

const check = vi.mocked(checkActiveTab);
const watch = vi.mocked(watchActivePage);
const stopWatching = vi.fn();

/** Calls the callback TeacherCheck gave to watchActivePage, as a page change would. */
function pageChanged() {
  watch.mock.calls.at(-1)?.[0]();
}

/** A check that answers only when `answer` is called. */
function pendingCheck() {
  let answer!: (verdict: TeacherVerdict) => void;
  check.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  return (verdict: TeacherVerdict) => answer(verdict);
}

const status = () => screen.getByRole('status');
const TEACHER: TeacherVerdict = { status: 'teacher', source: 'dom-edit-switch' };
const unknown = (reason: UnknownReason): TeacherVerdict => ({
  status: 'unknown',
  reason,
  source: null,
});

beforeEach(() => {
  check.mockReset();
  watch.mockReset().mockReturnValue(stopWatching);
  stopWatching.mockReset();
});

describe('TeacherCheck', () => {
  it('says it is checking until the first answer', async () => {
    const answer = pendingCheck();
    render(TeacherCheck);
    expect(status()).toHaveTextContent(t('teacher.checking'));

    answer(TEACHER);
    await vi.waitFor(() => expect(status()).toHaveTextContent(t('teacher.yes')));
  });

  it.each<[TeacherVerdict, MessageKey]>([
    [TEACHER, 'teacher.yes'],
    [{ status: 'not-teacher', source: 'dom-edit-switch' }, 'teacher.no'],
    [unknown('not-a-course'), 'teacher.notACourse'],
    [unknown('page-unreadable'), 'teacher.pageUnreadable'],
    [unknown('edit-mode-off'), 'teacher.editModeOff'],
    [unknown('no-edit-switch'), 'teacher.noEditSwitch'],
    [unknown('check-failed'), 'teacher.checkFailed'],
    [unknown('no-strategy'), 'teacher.checkFailed'],
  ])('for %j shows %s', async (verdict, message) => {
    check.mockResolvedValue(verdict);
    render(TeacherCheck);
    await vi.waitFor(() => expect(status()).toHaveTextContent(t(message)));
  });

  it('checks again when the page changes', async () => {
    check.mockResolvedValueOnce(unknown('edit-mode-off')).mockResolvedValueOnce(TEACHER);
    render(TeacherCheck);
    await vi.waitFor(() => expect(status()).toHaveTextContent(t('teacher.editModeOff')));

    pageChanged();

    await vi.waitFor(() => expect(status()).toHaveTextContent(t('teacher.yes')));
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('keeps the newest answer when an older check finishes last', async () => {
    const answerFirst = pendingCheck();
    const answerSecond = pendingCheck();
    render(TeacherCheck);

    pageChanged();
    answerSecond(TEACHER);
    await vi.waitFor(() => expect(status()).toHaveTextContent(t('teacher.yes')));

    // The first check, for the page the user already left, answers late.
    answerFirst(unknown('not-a-course'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(status()).toHaveTextContent(t('teacher.yes'));
  });

  it('stops watching the page when it goes away', () => {
    check.mockResolvedValue(TEACHER);
    const { unmount } = render(TeacherCheck);
    expect(watch).toHaveBeenCalledOnce();

    unmount();

    expect(stopWatching).toHaveBeenCalledOnce();
  });
});
