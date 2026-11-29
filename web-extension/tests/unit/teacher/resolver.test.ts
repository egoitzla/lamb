import { describe, expect, it, vi } from 'vitest';
import { TeacherResolver } from '@/lib/teacher/resolver';
import type { PageContext, TeacherStrategy, TeacherVerdict } from '@/lib/teacher/types';

const CONTEXT: PageContext = {
  tabId: 1,
  url: 'https://moodle.example.org/course/view.php?id=5',
  siteUrl: 'https://moodle.example.org',
  courseId: 5,
};

/** A strategy with a fixed answer. Ids are cast: tests need more than the one real id. */
function strategy(
  id: string,
  answer: TeacherVerdict | Error,
  available: boolean | Error = true,
): TeacherStrategy {
  return {
    id: id as TeacherStrategy['id'],
    isAvailable: vi.fn(async () => {
      if (available instanceof Error) throw available;
      return available;
    }),
    check: vi.fn(async () => {
      if (answer instanceof Error) throw answer;
      return answer;
    }),
  };
}

const teacher = (source: string) => ({ status: 'teacher', source }) as TeacherVerdict;
const notTeacher = (source: string) => ({ status: 'not-teacher', source }) as TeacherVerdict;
const unknown = (source: string, reason = 'edit-mode-off') =>
  ({ status: 'unknown', reason, source }) as TeacherVerdict;

describe('TeacherResolver', () => {
  it('answers no-strategy when there are none', async () => {
    await expect(new TeacherResolver([]).resolve(CONTEXT)).resolves.toEqual({
      status: 'unknown',
      reason: 'no-strategy',
      source: null,
    });
  });

  it('returns the first conclusive verdict and does not ask the rest', async () => {
    const a = strategy('a', unknown('a'));
    const b = strategy('b', notTeacher('b'));
    const c = strategy('c', teacher('c'));

    await expect(new TeacherResolver([a, b, c]).resolve(CONTEXT)).resolves.toEqual(notTeacher('b'));
    expect(c.isAvailable).not.toHaveBeenCalled();
    expect(c.check).not.toHaveBeenCalled();
  });

  it('respects the order of the list', async () => {
    const a = strategy('a', teacher('a'));
    const b = strategy('b', notTeacher('b'));
    await expect(new TeacherResolver([b, a]).resolve(CONTEXT)).resolves.toEqual(notTeacher('b'));
  });

  it('passes the page context to the strategies', async () => {
    const a = strategy('a', teacher('a'));
    await new TeacherResolver([a]).resolve(CONTEXT);
    expect(a.isAvailable).toHaveBeenCalledWith(CONTEXT);
    expect(a.check).toHaveBeenCalledWith(CONTEXT);
  });

  it('skips strategies that are not available', async () => {
    const a = strategy('a', teacher('a'), false);
    const b = strategy('b', unknown('b', 'no-edit-switch'));
    await expect(new TeacherResolver([a, b]).resolve(CONTEXT)).resolves.toEqual(
      unknown('b', 'no-edit-switch'),
    );
    expect(a.check).not.toHaveBeenCalled();
  });

  it('returns the unknown of the last strategy that ran', async () => {
    const a = strategy('a', unknown('a', 'edit-mode-off'));
    const b = strategy('b', unknown('b', 'no-edit-switch'));
    const c = strategy('c', teacher('c'), false);
    await expect(new TeacherResolver([a, b, c]).resolve(CONTEXT)).resolves.toEqual(
      unknown('b', 'no-edit-switch'),
    );
  });

  it('answers no-strategy when no strategy is available', async () => {
    const a = strategy('a', teacher('a'), false);
    await expect(new TeacherResolver([a]).resolve(CONTEXT)).resolves.toMatchObject({
      reason: 'no-strategy',
    });
  });

  it.each([
    ['check', strategy('a', new Error('boom'))],
    ['isAvailable', strategy('a', teacher('a'), new Error('boom'))],
  ])('goes on to the next strategy when %s throws', async (_, failing) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const b = strategy('b', teacher('b'));
    await expect(new TeacherResolver([failing, b]).resolve(CONTEXT)).resolves.toEqual(teacher('b'));
  });

  it('answers check-failed when the last strategy throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = strategy('a', new Error('boom'));
    await expect(new TeacherResolver([a]).resolve(CONTEXT)).resolves.toEqual({
      status: 'unknown',
      reason: 'check-failed',
      source: 'a',
    });
    expect(warn).toHaveBeenCalled();
  });
});
