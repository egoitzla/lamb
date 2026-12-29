import { describe, expect, it, vi } from 'vitest';
import { LambHttpError } from '@/lib/api/errors';
import { ensureCourseLibrary, libraryNames } from '@/lib/ingestion/course-library';
import { SESSION } from '../../helpers/fixtures';

const COURSE = { siteUrl: 'https://moodle.example.org/', courseId: 5, name: 'Programación' };
const URL_5 = 'https://moodle.example.org/course/view.php?id=5';

/** LAMB with `libraries`, where the names in `taken` belong to others. */
function serve(libraries: unknown[], taken: string[] = [], refusal = 409) {
  const created: { name: string; description: string }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return Response.json({ libraries });
      const body = JSON.parse(init.body as string);
      if (taken.includes(body.name)) return Response.json({ detail: 'No' }, { status: refusal });
      created.push(body);
      return Response.json({ id: 'new', ...body });
    }),
  );
  return created;
}

describe('ensureCourseLibrary', () => {
  it('finds the library of the course by its address, whatever its name', async () => {
    const created = serve([
      { id: 'colleague', is_owner: false, description: URL_5 },
      { id: 'course-51', is_owner: true, description: `${URL_5}1` },
      { id: 'mine', is_owner: true, name: 'Renamed', description: `Notes. ${URL_5}` },
    ]);
    await expect(ensureCourseLibrary(SESSION, COURSE)).resolves.toBe('mine');
    expect(created).toEqual([]);
  });

  it('creates it with the name and the address of the course', async () => {
    const created = serve([]);
    await expect(ensureCourseLibrary(SESSION, COURSE)).resolves.toBe('new');
    expect(created).toEqual([{ name: 'Programación', description: URL_5 }]);
  });

  it('adds the name of the teacher, and then a number, when the name is taken', async () => {
    let created = serve([], ['Programación']);
    await ensureCourseLibrary(SESSION, COURSE);
    expect(created[0]?.name).toBe('Programación (Ada Lovelace)');

    created = serve([], ['Programación', 'Programación (Ada Lovelace)']);
    await ensureCourseLibrary(SESSION, COURSE);
    expect(created[0]?.name).toBe('Programación (Ada Lovelace) 2');
  });

  it('does not try other names after any other failure', async () => {
    const created = serve([], ['Programación'], 500);
    await expect(ensureCourseLibrary(SESSION, COURSE)).rejects.toBeInstanceOf(LambHttpError);
    expect(created).toEqual([]);
  });
});

it('names a course that does not say its name by its site and id', () => {
  const [first] = libraryNames({ ...COURSE, name: null }, 'Ada');
  expect(first).toBe('Moodle moodle.example.org 5');
});
