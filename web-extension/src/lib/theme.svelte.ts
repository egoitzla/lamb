import { themeItem } from './storage';

export type Theme = 'light' | 'dark';

/**
 * Light or dark mode. Follows the system setting until the user picks one with
 * the toggle; that choice is stored and wins from then on.
 */
class ThemeState {
  /** Theme in use. */
  current = $state<Theme>('light');

  /** Theme picked by the user, or null to follow the system. */
  #picked: Theme | null = null;

  /** Applies the system theme at once, then the stored choice. Call before mounting. */
  async init(): Promise<void> {
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    this.#apply(systemDark.matches ? 'dark' : 'light');
    systemDark.addEventListener('change', (event) => {
      if (this.#picked === null) this.#apply(event.matches ? 'dark' : 'light');
    });

    this.#picked = await themeItem.getValue();
    if (this.#picked) this.#apply(this.#picked);
  }

  async toggle(): Promise<void> {
    this.#picked = this.current === 'dark' ? 'light' : 'dark';
    this.#apply(this.#picked);
    await themeItem.setValue(this.#picked);
  }

  /** The `dark` class switches the colours in app.css; `color-scheme` the native controls. */
  #apply(theme: Theme): void {
    this.current = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }
}

export const theme = new ThemeState();
