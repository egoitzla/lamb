import { describe, expect, it } from 'vitest';
import { domEditSwitchStrategy, readEditSwitch } from '@/lib/teacher/strategies/dom-edit-switch';
import type { PageContext } from '@/lib/teacher/types';
import {
  fakeExecuteScript,
  failExecuteScript,
  loadPage,
  type EditSwitch,
} from '../../helpers/moodle';

const CONTEXT: PageContext = {
  tabId: 12,
  url: 'https://moodle.example.org/course/view.php?id=5',
  siteUrl: 'https://moodle.example.org',
  courseId: 5,
};

describe('readEditSwitch (injected into the page)', () => {
  it.each<[EditSwitch, string]>([
    ['on', 'on'],
    ['off', 'off'],
    ['disabled', 'absent'],
    ['none', 'absent'],
  ])('with the switch %s reads %s', (editSwitch, expected) => {
    loadPage({ editSwitch });
    expect(readEditSwitch()).toBe(expected);
  });

  it('is on if any enabled switch is on (e.g. a second one in the mobile menu)', () => {
    loadPage(`<body>
      <form class="editmode-switch-form"><input type="checkbox" name="setmode"></form>
      <form class="editmode-switch-form"><input type="checkbox" name="setmode" checked></form>
    </body>`);
    expect(readEditSwitch()).toBe('on');
  });

  it('ignores a checked switch that is disabled', () => {
    loadPage(`<body>
      <form class="editmode-switch-form"><input type="checkbox" name="setmode" checked disabled></form>
      <form class="editmode-switch-form"><input type="checkbox" name="setmode"></form>
    </body>`);
    expect(readEditSwitch()).toBe('off');
  });

  it('ignores look-alike checkboxes outside the edit mode form', () => {
    loadPage('<body><form><input type="checkbox" name="setmode" checked></form></body>');
    expect(readEditSwitch()).toBe('absent');
  });
});

describe('domEditSwitchStrategy', () => {
  it('is always available', async () => {
    await expect(domEditSwitchStrategy.isAvailable(CONTEXT)).resolves.toBe(true);
  });

  it.each<[EditSwitch, object]>([
    ['on', { status: 'teacher', source: 'dom-edit-switch' }],
    ['off', { status: 'unknown', reason: 'edit-mode-off', source: 'dom-edit-switch' }],
    ['disabled', { status: 'unknown', reason: 'no-edit-switch', source: 'dom-edit-switch' }],
    ['none', { status: 'unknown', reason: 'no-edit-switch', source: 'dom-edit-switch' }],
  ])('with the switch %s answers %j', async (editSwitch, verdict) => {
    loadPage({ editSwitch });
    const executeScript = fakeExecuteScript();
    await expect(domEditSwitchStrategy.check(CONTEXT)).resolves.toEqual(verdict);
    expect(executeScript).toHaveBeenCalledWith(
      expect.objectContaining({ target: { tabId: CONTEXT.tabId } }),
    );
  });

  it('never answers not-teacher: without the switch on it cannot rule a teacher out', async () => {
    fakeExecuteScript();
    for (const editSwitch of ['off', 'disabled', 'none'] as const) {
      loadPage({ editSwitch });
      const verdict = await domEditSwitchStrategy.check(CONTEXT);
      expect(verdict.status).toBe('unknown');
    }
  });

  it('answers page-unreadable when the page cannot be inspected', async () => {
    failExecuteScript();
    await expect(domEditSwitchStrategy.check(CONTEXT)).resolves.toEqual({
      status: 'unknown',
      reason: 'page-unreadable',
      source: 'dom-edit-switch',
    });
  });
});
