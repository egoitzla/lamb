/**
 * The background script, for Chromium browsers (side panel) and Firefox (sidebar).
 *
 * In a build, `import.meta.env.FIREFOX` is replaced by `true` or `false`. Under Vitest it
 * is read at run time (as the string `'false'`, which is truthy), so each test sets it.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import background from '@/entrypoints/background';

/** Firefox's `browser.sidebarAction`, which fakeBrowser lacks. */
type WithSidebar = typeof fakeBrowser & { sidebarAction?: { toggle: () => Promise<void> } };

afterEach(() => {
  delete (fakeBrowser as WithSidebar).sidebarAction;
});

describe('background', () => {
  it('on Chromium, makes the toolbar icon open the side panel', async () => {
    vi.stubEnv('FIREFOX', '');
    const setPanelBehavior = vi
      .spyOn(fakeBrowser.sidePanel, 'setPanelBehavior')
      .mockResolvedValue(undefined);

    await background.main();

    expect(setPanelBehavior).toHaveBeenCalledExactlyOnceWith({ openPanelOnActionClick: true });
  });

  it('on Firefox, makes the toolbar icon toggle the sidebar', async () => {
    vi.stubEnv('FIREFOX', 'true');
    const toggle = vi.fn(async () => {});
    (fakeBrowser as WithSidebar).sidebarAction = { toggle };
    const setPanelBehavior = vi.spyOn(fakeBrowser.sidePanel, 'setPanelBehavior');

    await background.main();
    expect(toggle).not.toHaveBeenCalled();

    await fakeBrowser.action.onClicked.trigger({ id: 1 } as never);

    expect(toggle).toHaveBeenCalledOnce();
    expect(setPanelBehavior).not.toHaveBeenCalled();
  });
});
