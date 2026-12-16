/**
 * ResourceMarks with the marking mocked: when it marks, which tabs it cleans up on
 * unmount (logout), and that an outdated call still counts its tab.
 */
import { render, waitFor } from '@testing-library/svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ResourceMarks from '@/lib/components/ResourceMarks.svelte';
import { clearMarks, markActiveTab, type MarkResult } from '@/lib/resources/marks';
import { watchActivePage } from '@/lib/teacher';

vi.mock('@/lib/resources/marks', () => ({ markActiveTab: vi.fn(), clearMarks: vi.fn() }));
vi.mock('@/lib/teacher', () => ({ watchActivePage: vi.fn() }));

const mark = vi.mocked(markActiveTab);
const clear = vi.mocked(clearMarks);
const watch = vi.mocked(watchActivePage);
const stopWatching = vi.fn();

function marked(tabId: number | null): MarkResult {
  return { tabId, modules: [] };
}

function pageChanged() {
  watch.mock.calls.at(-1)?.[0]();
}

beforeEach(() => {
  vi.clearAllMocks();
  watch.mockReturnValue(stopWatching);
  clear.mockResolvedValue();
});

describe('ResourceMarks', () => {
  it('marks the active tab with the translated label, and again when the page changes', async () => {
    mark.mockResolvedValue(marked(12));
    render(ResourceMarks);

    await waitFor(() => expect(mark).toHaveBeenCalledWith('LAMB can add this to a knowledge base'));
    pageChanged();
    await waitFor(() => expect(mark).toHaveBeenCalledTimes(2));
  });

  it('stops watching and removes the icons of every marked tab on unmount', async () => {
    mark.mockResolvedValueOnce(marked(12)).mockResolvedValueOnce(marked(null));
    mark.mockResolvedValueOnce(marked(15));
    const { unmount } = render(ResourceMarks);
    await waitFor(() => expect(mark).toHaveBeenCalledTimes(1));
    pageChanged();
    pageChanged();
    await waitFor(() => expect(mark).toHaveBeenCalledTimes(3));
    await Promise.resolve();

    unmount();

    expect(stopWatching).toHaveBeenCalled();
    expect(clear.mock.calls.map(([tabId]) => tabId).sort()).toEqual([12, 15]);
  });

  it('counts the tab of an outdated call, which may show icons', async () => {
    let answerFirst!: (result: MarkResult) => void;
    mark.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)));
    mark.mockResolvedValueOnce(marked(null));
    const { unmount } = render(ResourceMarks);
    pageChanged();
    await waitFor(() => expect(mark).toHaveBeenCalledTimes(2));

    answerFirst(marked(12));
    await new Promise((resolve) => setTimeout(resolve));
    unmount();

    expect(clear).toHaveBeenCalledWith(12);
  });
});
