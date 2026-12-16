/**
 * Marks, in the Moodle course open in the active tab, the activities LAMB can
 * bring into a knowledge base.
 */
import {
  readCourseModulesInTab,
  showModuleMarksInTab,
  type CourseModule,
} from '../moodle/course-modules';
import { readActivePageContext } from '../teacher/context';

/**
 * Moodle module types LAMB can take content from: a file (`resource`) or a link
 * (`url`, e.g. a YouTube video or a Google Doc). Add one here once it can be ingested.
 */
export const SUPPORTED_MODULES: readonly string[] = ['resource', 'url'];

export interface MarkResult {
  /** Tab whose activities were marked, or null when nothing was marked. */
  tabId: number | null;
  /** The supported activities found in the page. */
  modules: CourseModule[];
}

const NOTHING: MarkResult = { tabId: null, modules: [] };

/**
 * Finds the supported activities of the course page in the active tab and shows
 * the LAMB icon next to them. Does nothing outside course pages, or when the page
 * cannot be read.
 * @param label - Tooltip of the icon, already translated
 */
export async function markActiveTab(label: string): Promise<MarkResult> {
  const page = await readActivePageContext();
  if (!page.ok) return NOTHING;

  const { tabId } = page.context;
  try {
    const modules = (await readCourseModulesInTab(tabId)).filter((module) =>
      SUPPORTED_MODULES.includes(module.modname),
    );
    await showModuleMarksInTab(
      tabId,
      modules.map((module) => module.cmid),
      label,
    );
    return { tabId, modules };
  } catch {
    // The tab went away or the page cannot be read: there is nothing to mark.
    return NOTHING;
  }
}

/** Removes the icons from the tab. Best effort: the tab may be gone. */
export async function clearMarks(tabId: number): Promise<void> {
  try {
    await showModuleMarksInTab(tabId, [], '');
  } catch {
    // Nothing to clear in a tab that is gone or cannot be read.
  }
}
