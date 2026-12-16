/**
 * Builds Moodle-like pages for the functions the extension injects into the page,
 * and a fake `scripting.executeScript` that runs them against happy-dom's document.
 *
 * The markup follows what Moodle 4.x renders:
 * - `M.cfg` comes from `page_requirements_manager::get_config_for_javascript()`, written
 *   as JSON (with escaped slashes) inside an inline `<script>` of the head, next to
 *   other code that also has braces.
 * - The edit mode switch is the `core/editswitch` template.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

/** The secret that must never leave the page. */
export const SESSKEY = 'Secr3tSessKey';

export const DEFAULT_CFG = {
  wwwroot: 'https://moodle.example.org',
  homeurl: {},
  sesskey: SESSKEY,
  sessiontimeout: '28800',
  themerev: '1700000000',
  slasharguments: 1,
  theme: 'boost',
  iconsystemmodule: 'core/icon_system_fontawesome',
  usertimezone: 'Europe/Madrid',
  language: 'es',
  courseId: 5,
  courseContextId: 42,
  contextid: 42,
  siteId: 1,
  userId: 3,
};

export type EditSwitch = 'on' | 'off' | 'disabled' | 'none';

export interface MoodlePageOptions {
  /** `M.cfg` content, or null for a page without it (not a Moodle page). */
  cfg?: Record<string, unknown> | null;
  editSwitch?: EditSwitch;
  /** HTML of the course content, e.g. built with {@link courseModuleHtml}. */
  content?: string;
}

/** PHP's `json_encode` escapes slashes, as Moodle's `M.cfg` shows. */
function phpJson(value: unknown): string {
  return JSON.stringify(value).replace(/\//g, '\\/');
}

function editSwitchHtml(state: EditSwitch): string {
  if (state === 'none') return '';
  const checked = state === 'on' ? ' checked' : '';
  const disabled = state === 'disabled' ? ' disabled' : '';
  return `
    <form action="https://moodle.example.org/editmode.php" method="post"
          class="d-flex align-items-center editmode-switch-form">
      <div class="input-group">
        <label class="me-2 mb-0" for="editingswitch">Edit mode</label>
        <div class="form-check form-switch">
          <input type="checkbox" name="setmode"${checked}${disabled}
                 class="form-check-input" id="editingswitch" data-context="42">
        </div>
      </div>
      <input type="hidden" name="sesskey" value="${SESSKEY}">
      <input type="hidden" name="pageurl" value="https://moodle.example.org/course/view.php?id=5">
    </form>`;
}

export interface CourseModuleOptions {
  cmid: number;
  /** Module type, e.g. `resource`, `url`, `forum`, `label`. */
  modname: string;
  name: string;
  /** File icon family (`pdf`, `document`…); null for the module's own icon. */
  fileIcon?: string | null;
  /** Whether the activity links to its page; labels do not. */
  link?: boolean;
}

/**
 * HTML of one activity of the course page, as Moodle 4.x renders it with the
 * `core_courseformat/local/content/cm` template. Copied from a real page of
 * moodle.ikasten.io (a PDF resource), with the module type and texts as parameters.
 */
export function courseModuleHtml({
  cmid,
  modname,
  name,
  fileIcon = null,
  link = true,
}: CourseModuleOptions): string {
  const icon = fileIcon
    ? `https://moodle.example.org/theme/image.php/boost/core/1790865338/f/${fileIcon}?filtericon=1`
    : `https://moodle.example.org/theme/image.php/boost/${modname}/1790865338/monologo?filtericon=1`;
  const title = link
    ? `<a href="https://moodle.example.org/mod/${modname}/view.php?id=${cmid}" class=" aalink stretched-link" onclick="">        <span class="instancename">${name} <span class="accesshide "> File</span></span>    </a>`
    : `<span class="instancename">${name}</span>`;
  return `
    <li class="activity activity-wrapper ${modname} modtype_${modname}  hasinfo " id="module-${cmid}" data-for="cmitem" data-id="${cmid}" data-indexed="true">
      <div class="activity-item focus-control " data-activityname="${name}" data-region="activity-card">
        <div class="bulkselect d-none" data-for="cmBulkSelect">
          <input id="cmCheckbox${cmid}" type="checkbox" data-id="${cmid}" data-action="toggleSelectionCm" data-bulkcheckbox="1" disabled="">
          <label class="sr-only" for="cmCheckbox${cmid}">Select activity ${name}</label>
        </div>
        <div class="activity-grid ">
          <div class="activity-icon activityiconcontainer smaller content  courseicon align-self-start me-2">
            <img src="${icon}" class="activityicon " data-region="activity-icon" data-id="${cmid}" alt="">
          </div>
          <div class="activity-name-area activity-instance d-flex flex-column me-2">
            <div class="activitytitle  modtype_${modname} position-relative align-self-start">
              <div class="activityname">
                ${title}
                <span class="ms-1"><span class="activitybadge badge rounded-pill badge-none">PDF</span></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </li>`;
}

/** A course section holding `modules`, as Moodle 4.x renders it. */
export function courseSectionHtml(modules: CourseModuleOptions[]): string {
  return `
    <div id="coursecontentcollapse1" class="content course-content-item-content collapse show">
      <div class=" my-3" data-for="sectioninfo"><div class="section_availability"></div></div>
      <ul class="section m-0 p-0 img-text  d-block " data-for="cmlist">
        ${modules.map(courseModuleHtml).join('')}
      </ul>
    </div>`;
}

/** HTML of a Moodle-like page. */
export function moodlePageHtml({
  cfg = DEFAULT_CFG,
  editSwitch = 'none',
  content = 'Course content',
}: MoodlePageOptions = {}): string {
  const cfgScript =
    cfg === null
      ? ''
      : `<script>
//<![CDATA[
var M = {}; M.yui = {};
M.pageloadstarttime = new Date();
M.cfg = ${phpJson(cfg)};
var yui1ConfigFn = function(me) {if(/-skin|reset|fonts|grids|base/.test(me.name)){me.type='css';}};
M.yui.loader = {modules: {}};
//]]>
</script>`;
  return `<head>
  <title>Course: Test</title>
  <script src="https://moodle.example.org/lib/javascript.php/1/lib/requirejs.php"></script>
  <script>var unrelated = {"a": {"b": 1}};</script>
  ${cfgScript}
</head>
<body id="page-course-view-topics">
  <nav class="navbar">${editSwitchHtml(editSwitch)}</nav>
  <div id="region-main">${content}</div>
</body>`;
}

/** Loads the page into happy-dom's document. Inline scripts are not run. */
export function loadPage(htmlOrOptions: string | MoodlePageOptions = {}): void {
  const html = typeof htmlOrOptions === 'string' ? htmlOrOptions : moodlePageHtml(htmlOrOptions);
  document.documentElement.innerHTML = html;
}

// Path ops instead of `new URL()`: under happy-dom, `URL` is the DOM one.
const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), '../fixtures/moodle/');

/** Names of the pages captured from a real Moodle (see `tests/fixtures/moodle/README.md`). */
export function fixtureNames(): string[] {
  return readdirSync(FIXTURES_DIR)
    .filter((name) => name.endsWith('.html'))
    .sort();
}

/** Raw HTML of a captured page. */
export function readFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), 'utf8');
}

/** Loads a captured page (a whole document, doctype included) into happy-dom's document. */
export function loadFixture(name: string): void {
  const parsed = new DOMParser().parseFromString(readFixture(name), 'text/html');
  document.documentElement.innerHTML = parsed.head.outerHTML + parsed.body.outerHTML;
}

/**
 * Makes `browser.scripting.executeScript` run the injected function against the
 * current document, as the browser does in the tab. Returns the spy.
 */
export function fakeExecuteScript() {
  return vi
    .spyOn(fakeBrowser.scripting, 'executeScript')
    .mockImplementation((async (injection: {
      func: (...args: unknown[]) => unknown;
      args?: unknown[];
    }) => [
      { frameId: 0, documentId: 'doc', result: injection.func(...(injection.args ?? [])) },
    ]) as never);
}

/** Makes `browser.scripting.executeScript` fail, as on a restricted page. */
export function failExecuteScript(message = 'Cannot access contents of the page') {
  return vi.spyOn(fakeBrowser.scripting, 'executeScript').mockRejectedValue(new Error(message));
}

/** Makes the active tab of the last focused window be one with `url`. */
export function stubActiveTab(url: string | undefined, id = 12) {
  return vi
    .spyOn(fakeBrowser.tabs, 'query')
    .mockResolvedValue([{ id, url, active: true, index: 0, windowId: 1 }] as never);
}
