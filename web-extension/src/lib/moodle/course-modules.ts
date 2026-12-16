/**
 * Reads the activities of the Moodle course page in the tab and marks them.
 *
 * Only the attributes of Moodle's course format templates are read
 * (`core_courseformat/local/content/cm`: `data-for="cmitem"`, `data-id`,
 * `data-activityname`, the `modtype_*` class). Moodle's own course editor relies on
 * them, so they do not change with the theme; visible texts and styling classes are
 * never read, as they are translated or themed.
 *
 * What the page says is a hint: the real file (name, type, revision) is found out
 * later by following the activity's link.
 */

/** One activity of the course, as the page shows it. */
export interface CourseModule {
  /** Course module id: identifies the activity even when its file is replaced. */
  cmid: number;
  /** Moodle module type: `resource`, `url`, `folder`, `page`, `forum`… */
  modname: string;
  name: string;
  /** `…/mod/<modname>/view.php?id=<cmid>` */
  viewUrl: string;
  /**
   * File type family from the activity icon (`…/f/pdf`), e.g. `pdf`, `document`,
   * `powerpoint`. Only a hint: `document` covers doc, docx and odt. Null when the
   * icon is not a file icon.
   */
  iconHint: string | null;
}

/** Attribute that marks the icons added by LAMB; its value is the activity's cmid. */
export const MARK_ATTRIBUTE = 'data-lamb-mark';

/**
 * Injected into the page, so it must be self-contained (no imports or outer
 * variables). Returns the activities that have a page of their own; labels and
 * other activities without a link are left out.
 */
export function readCourseModules(): CourseModule[] {
  const modules: CourseModule[] = [];
  const seen = new Set<number>();

  for (const item of document.querySelectorAll<HTMLElement>('[data-for="cmitem"][data-id]')) {
    const cmid = Number(item.dataset.id);
    if (!Number.isInteger(cmid) || cmid <= 0 || seen.has(cmid)) continue;

    const modtype = Array.from(item.classList).find((name) => name.startsWith('modtype_'));
    const modname = modtype?.slice('modtype_'.length);
    if (!modname) continue;

    const link = item.querySelector<HTMLAnchorElement>(`a[href*="/mod/${modname}/view.php"]`);
    if (!link) continue;

    const named = item.querySelector<HTMLElement>('[data-activityname]');
    const icon = item.querySelector<HTMLImageElement>('img.activityicon')?.getAttribute('src');

    seen.add(cmid);
    modules.push({
      cmid,
      modname,
      name: named?.dataset.activityname?.trim() || link.textContent?.trim() || '',
      viewUrl: link.href,
      iconHint: (icon && /\/f\/([\w-]+)/.exec(icon)?.[1]) || null,
    });
  }

  return modules;
}

/**
 * Injected into the page, so it must be self-contained. Shows the LAMB icon next to
 * the name of the activities in `cmids` and removes it from any other, so calling
 * it again with the same list changes nothing. An empty list removes every icon.
 * @param label - Tooltip and accessible name of the icon, already translated
 * @returns How many activities show the icon
 */
export function showModuleMarks(cmids: number[], label: string): number {
  // Same as MARK_ATTRIBUTE: injected code cannot read outer variables.
  const attribute = 'data-lamb-mark';
  const wanted = new Set(cmids);

  for (const mark of document.querySelectorAll(`[${attribute}]`)) {
    if (!wanted.has(Number(mark.getAttribute(attribute)))) mark.remove();
  }

  let shown = 0;
  for (const cmid of wanted) {
    const item = document.querySelector(`[data-for="cmitem"][data-id="${cmid}"]`);
    if (!item) continue;
    shown++;

    let mark = item.querySelector<HTMLElement>(`[${attribute}]`);
    if (!mark) {
      mark = document.createElement('span');
      mark.setAttribute(attribute, String(cmid));
      mark.setAttribute('role', 'img');
      // Over Moodle's `stretched-link`, which covers the activity name, so the
      // tooltip shows. Inline styles: the page has none of the extension's CSS.
      mark.style.cssText = [
        'position: relative',
        'z-index: 2',
        'display: inline-flex',
        'align-items: center',
        'justify-content: center',
        'width: 22px',
        'height: 22px',
        'margin-inline-start: 6px',
        'vertical-align: middle',
        'border-radius: 999px',
        'border: 1px solid #b9d3ec',
        'background: #e8f1fa',
        'color: #2271b3',
        'cursor: default',
      ].join(';');
      // A stack of layers: the knowledge base the activity can go into.
      mark.innerHTML =
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
        ' stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
      const place = item.querySelector('.activityname') ?? item.querySelector('.activity-name-area');
      (place ?? item).append(mark);
    }
    mark.title = label;
    mark.setAttribute('aria-label', label);
  }

  return shown;
}

/** Keeps the entries with the expected types, dropping anything else. */
export function toCourseModules(raw: unknown): CourseModule[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (entry): entry is CourseModule =>
      !!entry &&
      typeof entry === 'object' &&
      typeof entry.cmid === 'number' &&
      typeof entry.modname === 'string' &&
      typeof entry.name === 'string' &&
      typeof entry.viewUrl === 'string' &&
      (entry.iconHint === null || typeof entry.iconHint === 'string'),
  );
}

/**
 * Activities of the course page in the tab.
 * Rejects if the page cannot be inspected (restricted page, missing host permission…).
 */
export async function readCourseModulesInTab(tabId: number): Promise<CourseModule[]> {
  const [result] = await browser.scripting.executeScript({
    target: { tabId },
    func: readCourseModules,
  });
  return toCourseModules(result?.result);
}

/** Runs {@link showModuleMarks} in the tab. Rejects like {@link readCourseModulesInTab}. */
export async function showModuleMarksInTab(
  tabId: number,
  cmids: number[],
  label: string,
): Promise<void> {
  await browser.scripting.executeScript({
    target: { tabId },
    func: showModuleMarks,
    args: [cmids, label],
  });
}
