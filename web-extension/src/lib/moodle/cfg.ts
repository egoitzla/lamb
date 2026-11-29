/**
 * Reads `M.cfg`, the configuration Moodle writes into the head of every page
 * (`page_requirements_manager::get_config_for_javascript()` in Moodle's source).
 *
 * It is parsed out of the inline `<script>` that defines it instead of being read as
 * the `M` global: injected scripts run in an isolated world that sees the page's DOM
 * but not its variables, and reading from there works the same in every browser.
 *
 * `M.cfg` also holds the session's `sesskey` (Moodle's CSRF token), so only the
 * fields in `MOODLE_CFG_FIELDS` ever leave the page.
 */

/** The `M.cfg` fields the extension uses. */
export interface MoodleCfg {
  /** Moodle root URL, e.g. `https://moodle.example.org` or `https://example.org/moodle` */
  wwwroot: string;
  /** Course the page belongs to; equals `siteId` outside courses (e.g. the front page). */
  courseId: number;
  /** Id of the site-level course (the front page), normally 1. */
  siteId: number;
}

/** The only `M.cfg` fields read from the page. Add one here to use it; never `sesskey`. */
const MOODLE_CFG_FIELDS: (keyof MoodleCfg)[] = ['wwwroot', 'courseId', 'siteId'];

/**
 * Injected into the page, so it must be self-contained (no imports or outer
 * variables). Finds `M.cfg = {…}` in the inline scripts and returns the requested
 * fields, or null if the page has no `M.cfg` (it is not a Moodle page).
 */
export function readCfgFields(fields: string[]): Record<string, unknown> | null {
  for (const script of document.querySelectorAll('script:not([src])')) {
    const text = script.textContent ?? '';
    const match = /M\.cfg\s*=\s*\{/.exec(text);
    if (!match) continue;

    // Find the brace that closes the JSON object, skipping braces inside strings.
    const start = match.index + match[0].length - 1;
    let depth = 0;
    let inString = false;
    for (let i = start; i < text.length; i++) {
      const char = text[i];
      if (inString) {
        if (char === '\\') i++;
        else if (char === '"') inString = false;
      } else if (char === '"') {
        inString = true;
      } else if (char === '{') {
        depth++;
      } else if (char === '}' && --depth === 0) {
        try {
          const cfg = JSON.parse(text.slice(start, i + 1)) as Record<string, unknown>;
          const picked: Record<string, unknown> = {};
          for (const field of fields) picked[field] = cfg[field];
          return picked;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/** Checks the fields have the expected types. */
export function toMoodleCfg(raw: unknown): MoodleCfg | null {
  if (!raw || typeof raw !== 'object') return null;
  const { wwwroot, courseId, siteId } = raw as Record<string, unknown>;
  if (typeof wwwroot !== 'string' || typeof courseId !== 'number' || typeof siteId !== 'number') {
    return null;
  }
  return { wwwroot, courseId, siteId };
}

/**
 * `M.cfg` of the page in the tab, or null if the page is not a Moodle page.
 * Rejects if the page cannot be inspected (restricted page, missing host permission…).
 */
export async function readMoodleCfg(tabId: number): Promise<MoodleCfg | null> {
  const [result] = await browser.scripting.executeScript({
    target: { tabId },
    func: readCfgFields,
    args: [MOODLE_CFG_FIELDS],
  });
  return toMoodleCfg(result?.result);
}
