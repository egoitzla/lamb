/**
 * Resolver of `url` activities: a link the teacher added to the course.
 *
 * Depending on the display the teacher picked, Moodle goes straight to the link or
 * shows a page with it first. `forceview=1` asks for that page in both cases, and
 * the link is read from it (`<div class="urlworkaround">`, in `mod/url/locallib.php`).
 * Following the redirect instead would need host permission for every site a teacher
 * may link to. Moodle logs it as a view of the activity, as a click would.
 *
 * Links embedded in the Moodle page use another template and are not read yet.
 */
import type { CourseModule } from '../../moodle/course-modules';
import { fetchFromMoodle } from '../moodle-http';
import { SourceError, type LinkTarget, type ModuleResolver } from '../types';

/** The link in the page of a `url` activity, or null if it has none that can be opened. */
export function parseLinkPage(html: string, pageUrl: string): string | null {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const href = page.querySelector('.urlworkaround a[href]')?.getAttribute('href');
  if (!href) return null;
  try {
    const url = new URL(href, pageUrl);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

export const urlResolver = {
  modname: 'url',
  // A link may go anywhere: only following it tells whether LAMB can take it.
  markInCourse: false,

  async resolve(module: CourseModule): Promise<LinkTarget> {
    const view = new URL(module.viewUrl);
    view.searchParams.set('forceview', '1');

    const response = await fetchFromMoodle(view.href);
    const url = parseLinkPage(await response.text(), view.href);
    if (!url) throw new SourceError('link-unreadable');
    return { type: 'link', url, title: module.name };
  },
} as const satisfies ModuleResolver;
