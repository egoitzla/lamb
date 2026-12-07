import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import HomeScreen from '@/lib/components/screens/HomeScreen.svelte';
import RoleScreen from '@/lib/components/screens/RoleScreen.svelte';
import WelcomeScreen from '@/lib/components/screens/WelcomeScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { SESSION, USER } from '../helpers/fixtures';

describe('WelcomeScreen', () => {
  it('shows LAMB and starts', async () => {
    const onstart = vi.fn();
    const user = userEvent.setup();
    render(WelcomeScreen, { onstart });

    expect(screen.getByRole('heading', { name: 'LAMB' })).toBeInTheDocument();
    expect(screen.getByText(t('welcome.description'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('welcome.start') }));

    expect(onstart).toHaveBeenCalledOnce();
  });

  it('has the theme toggle and the language picker, and no back button', () => {
    render(WelcomeScreen, { onstart: vi.fn() });
    expect(screen.getByRole('button', { name: t('header.toDark') })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: t('header.language') })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('header.back') })).not.toBeInTheDocument();
  });
});

describe('RoleScreen', () => {
  function renderRole() {
    const props = { onback: vi.fn(), onteacher: vi.fn() };
    const user = userEvent.setup();
    render(RoleScreen, props);
    return { ...props, user };
  }

  it('lets the user pick teacher', async () => {
    const { onteacher, user } = renderRole();
    await user.click(screen.getByRole('button', { name: new RegExp(t('role.teacher')) }));
    expect(onteacher).toHaveBeenCalledOnce();
  });

  it('shows the student option as in development, and not as a button', () => {
    renderRole();
    const student = screen.getByText(t('role.student')).closest('[aria-disabled]');
    expect(student).toHaveAttribute('aria-disabled', 'true');
    expect(student).toHaveTextContent(t('role.inDevelopment'));
    expect(
      screen.queryByRole('button', { name: new RegExp(t('role.student')) }),
    ).not.toBeInTheDocument();
  });

  it('goes back', async () => {
    const { onback, user } = renderRole();
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    expect(onback).toHaveBeenCalledOnce();
  });
});

describe('HomeScreen', () => {
  function renderHome(name: string) {
    // The teacher check asks for the active tab; with none, it is no course.
    vi.spyOn(fakeBrowser.tabs, 'query').mockResolvedValue([] as never);
    const onknowledgebases = vi.fn();
    const user = userEvent.setup();
    render(HomeScreen, { session: { ...SESSION, user: { ...USER, name } }, onknowledgebases });
    return { onknowledgebases, user };
  }

  it.each([
    ['Ada Lovelace', 'Ada'],
    ['  Ada   Lovelace ', 'Ada'],
    ['', USER.email],
    ['   ', USER.email],
  ])('greets %j as %j', (name, greeted) => {
    renderHome(name);
    expect(
      screen.getByRole('heading', { name: t('home.greeting', { name: greeted }) }),
    ).toBeInTheDocument();
  });

  it('shows the teacher check, the account menu and the theme toggle', async () => {
    renderHome(USER.name);
    expect(await screen.findByText(t('teacher.notACourse'))).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: t('home.account', { name: USER.name }) }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: t('header.toDark') })).toBeInTheDocument();
  });

  it('opens the knowledge bases', async () => {
    const { onknowledgebases, user } = renderHome(USER.name);
    await user.click(screen.getByRole('button', { name: new RegExp(t('home.kbTitle')) }));
    expect(onknowledgebases).toHaveBeenCalledOnce();
  });

  it('shows the assistants as coming soon, and not as a button', () => {
    renderHome(USER.name);
    const assistants = screen.getByText(t('home.assistantsTitle')).closest('[aria-disabled]');
    expect(assistants).toHaveAttribute('aria-disabled', 'true');
    expect(assistants).toHaveTextContent(t('home.comingSoon'));
    expect(
      screen.queryByRole('button', { name: new RegExp(t('home.assistantsTitle')) }),
    ).not.toBeInTheDocument();
  });
});
