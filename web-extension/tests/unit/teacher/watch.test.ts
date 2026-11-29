import { describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { watchActivePage } from '@/lib/teacher/watch';

type Tab = Parameters<typeof fakeBrowser.tabs.onUpdated.trigger>[2];

const tab = (active: boolean) => ({ id: 3, index: 0, windowId: 1, active }) as Tab;

describe('watchActivePage', () => {
  it.each([
    ['the URL of the active tab changes', { url: 'https://m.test/course/view.php?id=2' }],
    ['the active tab finishes loading', { status: 'complete' as const }],
  ])('calls back when %s', async (_, changeInfo) => {
    const onChange = vi.fn();
    watchActivePage(onChange);
    await fakeBrowser.tabs.onUpdated.trigger(3, changeInfo, tab(true));
    expect(onChange).toHaveBeenCalledOnce();
  });

  it.each([
    ['a background tab changes', { url: 'https://x.test' }, false],
    ['the active tab starts loading', { status: 'loading' as const }, true],
    ['only the title changes', { title: 'New title' }, true],
  ])('ignores updates when %s', async (_, changeInfo, active) => {
    const onChange = vi.fn();
    watchActivePage(onChange);
    await fakeBrowser.tabs.onUpdated.trigger(3, changeInfo, tab(active));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('calls back when the user switches tab', async () => {
    const onChange = vi.fn();
    watchActivePage(onChange);
    await fakeBrowser.tabs.onActivated.trigger({ tabId: 3, windowId: 1 });
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('calls back when another window gets the focus, not when the browser loses it', async () => {
    const onChange = vi.fn();
    watchActivePage(onChange);
    await fakeBrowser.windows.onFocusChanged.trigger(2);
    await fakeBrowser.windows.onFocusChanged.trigger(fakeBrowser.windows.WINDOW_ID_NONE);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('stops calling back once stopped', async () => {
    const onChange = vi.fn();
    const stop = watchActivePage(onChange);
    stop();
    await fakeBrowser.tabs.onUpdated.trigger(3, { status: 'complete' }, tab(true));
    await fakeBrowser.tabs.onActivated.trigger({ tabId: 3, windowId: 1 });
    await fakeBrowser.windows.onFocusChanged.trigger(2);
    expect(onChange).not.toHaveBeenCalled();
  });
});
