/**
 * Strategy that looks at Moodle's "Edit mode" switch (core template
 * `core/editswitch`). Moodle only renders the switch for users allowed to edit the
 * page (`moodle_page::user_allowed_editing()`), and it is checked while editing mode
 * is on. A teacher is a user with the switch ON.
 *
 * It is only a hint, and it cannot rule a teacher out: without the switch ON it
 * answers `unknown`, never `not-teacher`.
 */
import type { StrategyId, TeacherStrategy, TeacherVerdict } from '../types';

const source: StrategyId = 'dom-edit-switch';

/**
 * Injected into the page, so it must be self-contained (no imports or outer
 * variables). `absent` also covers a disabled switch, which the user cannot use.
 */
export function readEditSwitch(): 'on' | 'off' | 'absent' {
  const switches = document.querySelectorAll<HTMLInputElement>(
    '.editmode-switch-form input[type="checkbox"][name="setmode"]',
  );
  let state: 'off' | 'absent' = 'absent';
  for (const input of switches) {
    if (input.disabled) continue;
    if (input.checked) return 'on';
    state = 'off';
  }
  return state;
}

export const domEditSwitchStrategy: TeacherStrategy = {
  id: source,

  // Any course page can be inspected; whether it actually can is found out in `check`.
  async isAvailable() {
    return true;
  },

  async check({ tabId }): Promise<TeacherVerdict> {
    try {
      const [result] = await browser.scripting.executeScript({
        target: { tabId },
        func: readEditSwitch,
      });
      switch (result?.result) {
        case 'on':
          return { status: 'teacher', source };
        case 'off':
          return { status: 'unknown', reason: 'edit-mode-off', source };
        default:
          return { status: 'unknown', reason: 'no-edit-switch', source };
      }
    } catch {
      // Restricted page, missing host permission, or the tab went away.
      return { status: 'unknown', reason: 'page-unreadable', source };
    }
  },
};
