/** Reads the full name of the course from the header of its page. */

/**
 * Injected into the page, so it must be self-contained (no imports or outer variables).
 * The breadcrumb links to the course with its full name as the tooltip, except on the
 * main page of the course, which has the name as its heading instead. The heading of the
 * other pages is not the course (e.g. the name of a section).
 */
export function readCourseName(courseId: number, isMainPage: boolean): string | null {
  const clean = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim() || null;

  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    '.breadcrumb a[href*="/course/view.php?"]',
  )) {
    if (new URL(link.href).searchParams.get('id') !== String(courseId)) continue;
    const name = clean(link.getAttribute('title')) ?? clean(link.textContent);
    if (name) return name;
  }
  return isMainPage ? clean(document.querySelector('#page-header h1')?.textContent) : null;
}

/** Name of the course of the page in the tab; null if it does not say or cannot be read. */
export async function readCourseNameInTab(
  tabId: number,
  url: string,
  courseId: number,
): Promise<string | null> {
  try {
    const [result] = await browser.scripting.executeScript({
      target: { tabId },
      func: readCourseName,
      args: [courseId, new URL(url).pathname.endsWith('/course/view.php')],
    });
    return typeof result?.result === 'string' ? result.result : null;
  } catch {
    return null;
  }
}
