import { describe, expect, it, vi } from 'vitest';
import { themeItem } from '@/lib/storage';
import { theme } from '@/lib/theme.svelte';

/** Fakes the system colour scheme; `change(dark)` simulates the user switching it. */
function stubSystemDark(initial: boolean) {
  let listener: ((event: { matches: boolean }) => void) | undefined;
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: initial,
    addEventListener: (_: string, fn: typeof listener) => (listener = fn),
  } as unknown as MediaQueryList);
  return { change: (dark: boolean) => listener?.({ matches: dark }) };
}

const root = () => document.documentElement;

describe('theme', () => {
  it.each([
    [true, 'dark'],
    [false, 'light'],
  ] as const)('follows the system (dark: %s) when nothing is stored', async (dark, expected) => {
    stubSystemDark(dark);
    await theme.init();
    expect(theme.current).toBe(expected);
    expect(root().classList.contains('dark')).toBe(dark);
    expect(root().style.colorScheme).toBe(expected);
  });

  it('follows later system changes while the user has not picked one', async () => {
    const system = stubSystemDark(false);
    await theme.init();
    system.change(true);
    expect(theme.current).toBe('dark');
  });

  it('prefers the stored choice and then ignores system changes', async () => {
    await themeItem.setValue('light');
    const system = stubSystemDark(true);
    await theme.init();
    expect(theme.current).toBe('light');
    system.change(true);
    expect(theme.current).toBe('light');
  });

  it('toggle switches the theme and stores it', async () => {
    stubSystemDark(false);
    await theme.init();
    await theme.toggle();
    expect(theme.current).toBe('dark');
    expect(root().classList.contains('dark')).toBe(true);
    await expect(themeItem.getValue()).resolves.toBe('dark');
    await theme.toggle();
    expect(theme.current).toBe('light');
    await expect(themeItem.getValue()).resolves.toBe('light');
  });
});
