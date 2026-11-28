/**
 * Reads the Moodle course page open in the active tab. Runs against the active
 * browser tab, so it only works from extension pages (e.g. the side panel).
 */
import { readMoodleCfg } from '../moodle/cfg';
import type { PageContext } from './types';

export type PageContextResult =
  | { ok: true; context: PageContext }
  | { ok: false; reason: 'not-a-course' | 'page-unreadable' };

/**
 * True if the URL looks like a Moodle page inside a course: any
 * `…/course/*.php?id=N` (`view.php`, `section.php`, …). Requiring `id` leaves out
 * the pages that list courses, such as `/course/index.php`. Checked before touching
 * the page, so other sites are never inspected.
 */
export function isCoursePageUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const url = new URL(rawUrl);
    return /\/course\/[^/]+\.php$/.test(url.pathname) && /^\d+$/.test(url.searchParams.get('id') ?? '');
  } catch {
    return false;
  }
}

/**
 * Context of the active tab, or why there is none. The site URL and the course id
 * come from the page's `M.cfg`, so the course id is the real one even where the URL
 * `id` is something else (e.g. a section id in `section.php`).
 */
export async function readActivePageContext(): Promise<PageContextResult> {
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab?.id === undefined || !tab.url || !isCoursePageUrl(tab.url)) {
    return { ok: false, reason: 'not-a-course' };
  }

  let cfg;
  try {
    cfg = await readMoodleCfg(tab.id);
  } catch {
    // Restricted page or missing host permission.
    return { ok: false, reason: 'page-unreadable' };
  }
  // Not a Moodle page after all, or a page outside any course (`siteId` is the front page).
  if (!cfg || cfg.courseId <= 0 || cfg.courseId === cfg.siteId) {
    return { ok: false, reason: 'not-a-course' };
  }

  return {
    ok: true,
    context: { tabId: tab.id, url: tab.url, siteUrl: cfg.wwwroot, courseId: cfg.courseId },
  };
}
