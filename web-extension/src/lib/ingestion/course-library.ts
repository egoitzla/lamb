/**
 * The LAMB library where the materials of a Moodle course are kept: one per course and
 * teacher, created the first time something is added. The teacher never has to pick it.
 *
 * It is found again by the address of the course, written in its description, so it can
 * be renamed in LAMB and is the same one from any computer.
 */
import { LambHttpError } from '../api/errors';
import { createLibrary, fetchLibraries } from '../api/libraries';
import type { LambSession } from '../types';

export interface Course {
  /** Moodle root URL, as in `M.cfg.wwwroot`. */
  siteUrl: string;
  courseId: number;
  /** Null if the page does not say it. */
  name: string | null;
}

/** How many names are tried when they are taken. */
const MAX_NAMES = 20;

/** The page of the course: what tells its library from the others. */
export function courseUrl({ siteUrl, courseId }: Course): string {
  return `${siteUrl.replace(/\/+$/, '')}/course/view.php?id=${courseId}`;
}

/**
 * Names for the library, in the order they are tried: names are unique in the whole
 * organization, so a colleague of the same course, or last year's edition, may have it.
 */
export function* libraryNames(course: Course, teacher: string): Generator<string> {
  const name = course.name ?? `Moodle ${new URL(course.siteUrl).host} ${course.courseId}`;
  yield name;
  yield `${name} (${teacher})`;
  for (let n = 2; n < MAX_NAMES; n++) yield `${name} (${teacher}) ${n}`;
}

/** Id of the user's library for the course. Creates it if there is none. */
export async function ensureCourseLibrary(session: LambSession, course: Course): Promise<string> {
  const { serverUrl, token, user } = session;
  const url = courseUrl(course);

  const existing = (await fetchLibraries(serverUrl, token)).find(
    // A whole word: the address of course 5 is also the beginning of that of course 51.
    ({ is_owner, description }) => is_owner && description?.split(/\s+/).includes(url),
  );
  if (existing) return existing.id;

  let taken: unknown;
  for (const name of libraryNames(course, user.name)) {
    try {
      return (await createLibrary(serverUrl, token, { name, description: url })).id;
    } catch (error) {
      if (!(error instanceof LambHttpError) || error.status !== 409) throw error;
      taken = error;
    }
  }
  throw taken;
}
