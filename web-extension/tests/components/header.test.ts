import { createRawSnippet } from 'svelte';
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AppFooter from '@/lib/components/AppFooter.svelte';
import BackButton from '@/lib/components/BackButton.svelte';
import LambLogo from '@/lib/components/LambLogo.svelte';
import LanguagePicker from '@/lib/components/LanguagePicker.svelte';
import ScreenHeader from '@/lib/components/ScreenHeader.svelte';
import ThemeToggle from '@/lib/components/ThemeToggle.svelte';
import { i18n, LOCALES, t } from '@/lib/i18n/index.svelte';
import { localeItem, themeItem } from '@/lib/storage';
import { theme } from '@/lib/theme.svelte';
import { currentPath } from '../helpers/session';

describe('LanguagePicker', () => {
  it('lists every language by its own name, with the current one selected', () => {
    render(LanguagePicker);
    const select = screen.getByRole('combobox', { name: t('header.language') });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(
      Object.values(LOCALES).map((l) => l.name),
    );
    expect(select).toHaveValue('en');
  });

  it('switches the language, translates at once and remembers it', async () => {
    const user = userEvent.setup();
    render(LanguagePicker);

    await user.selectOptions(screen.getByRole('combobox'), 'eu');

    expect(i18n.locale).toBe('eu');
    expect(
      screen.getByRole('combobox', { name: LOCALES.eu.messages['header.language'] }),
    ).toHaveValue('eu');
    await expect(localeItem.getValue()).resolves.toBe('eu');
  });
});

describe('ThemeToggle', () => {
  it('switches to dark and back, remembering the choice', async () => {
    const user = userEvent.setup();
    render(ThemeToggle);

    await user.click(screen.getByRole('button', { name: t('header.toDark') }));
    expect(theme.current).toBe('dark');
    expect(document.documentElement).toHaveClass('dark');
    await expect(themeItem.getValue()).resolves.toBe('dark');

    await user.click(screen.getByRole('button', { name: t('header.toLight') }));
    expect(theme.current).toBe('light');
    expect(document.documentElement).not.toHaveClass('dark');
    await expect(themeItem.getValue()).resolves.toBe('light');
  });
});

describe('LambLogo', () => {
  it('uses the icon that fits the theme', async () => {
    render(LambLogo);
    const logo = screen.getByRole('img', { name: 'LAMB' });
    const onLight = logo.getAttribute('src');

    await theme.toggle();

    await vi.waitFor(() => expect(logo.getAttribute('src')).not.toBe(onLight));
  });

  it('takes the size class and an empty alt when it is decorative', () => {
    const { container } = render(LambLogo, { class: 'size-16', alt: '' });
    const logo = container.querySelector('img');
    expect(logo).toHaveClass('size-16');
    expect(logo).toHaveAttribute('alt', '');
  });
});

describe('BackButton', () => {
  it('goes to the screen it names, also when opened directly', async () => {
    window.location.hash = '#/knowledge-bases/kb-1';
    const user = userEvent.setup();
    render(BackButton, { to: '/knowledge-bases' });
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await waitFor(() => expect(currentPath()).toBe('/knowledge-bases'));
  });
});

describe('ScreenHeader', () => {
  const snippet = (text: string) =>
    createRawSnippet(() => ({ render: () => `<span>${text}</span>` }));

  it('renders the start and end slots', () => {
    render(ScreenHeader, { start: snippet('left'), end: snippet('right') });
    expect(screen.getByRole('banner')).toHaveTextContent(/left.*right/);
  });

  it('works without a start slot', () => {
    render(ScreenHeader, { end: snippet('right') });
    expect(screen.getByRole('banner')).toHaveTextContent('right');
  });
});

describe('AppFooter', () => {
  it('shows the extension version and links to the LAMB project', () => {
    render(AppFooter);
    expect(screen.getByText('v1.2.3')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'lamb-project.org' });
    expect(link).toHaveAttribute('href', 'https://lamb-project.org');
    expect(link).toHaveAttribute('target', '_blank');
  });
});
