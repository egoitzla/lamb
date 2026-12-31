import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import HomeScreen from '@/lib/components/screens/HomeScreen.svelte';
import RoleScreen from '@/lib/components/screens/RoleScreen.svelte';
import WelcomeScreen from '@/lib/components/screens/WelcomeScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { roleItem } from '@/lib/storage';
import { SESSION, USER } from '../helpers/fixtures';
import { currentPath, renderInSession } from '../helpers/session';

describe('WelcomeScreen', () => {
  it('shows LAMB and starts', async () => {
    const user = userEvent.setup();
    render(WelcomeScreen);

    expect(screen.getByRole('heading', { name: 'LAMB' })).toBeInTheDocument();
    expect(screen.getByText(t('welcome.description'))).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('welcome.start') }));

    await waitFor(() => expect(currentPath()).toBe('/role'));
  });

  it('has the theme toggle and the language picker, and no back button', () => {
    render(WelcomeScreen);
    expect(screen.getByRole('button', { name: t('header.toDark') })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: t('header.language') })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('header.back') })).not.toBeInTheDocument();
  });
});

describe('RoleScreen', () => {
  function renderRole() {
    const user = userEvent.setup();
    render(RoleScreen);
    return { user };
  }

  it('lets the user pick teacher, remembers it and goes to the login', async () => {
    const { user } = renderRole();
    await user.click(screen.getByRole('button', { name: new RegExp(t('role.teacher')) }));
    await waitFor(() => expect(currentPath()).toBe('/login'));
    expect(await roleItem.getValue()).toBe('teacher');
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
    const { user } = renderRole();
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await waitFor(() => expect(currentPath()).toBe('/welcome'));
  });
});

describe('HomeScreen', () => {
  function renderHome(name: string) {
    // The teacher check asks for the active tab; with none, it is no course.
    vi.spyOn(fakeBrowser.tabs, 'query').mockResolvedValue([] as never);
    renderInSession(HomeScreen, { session: { ...SESSION, user: { ...USER, name } } });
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

  it('links to the knowledge bases', () => {
    renderHome(USER.name);
    expect(screen.getByRole('link', { name: new RegExp(t('home.kbTitle')) })).toHaveAttribute(
      'href',
      '#/knowledge-bases',
    );
  });

  it('links to the chat', () => {
    renderHome(USER.name);
    expect(screen.getByRole('link', { name: new RegExp(t('home.chatTitle')) })).toHaveAttribute(
      'href',
      '#/chat',
    );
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
