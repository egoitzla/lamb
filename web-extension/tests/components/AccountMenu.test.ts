import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { auth } from '@/lib/auth.svelte';
import AccountMenu from '@/lib/components/AccountMenu.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { sessionItem } from '@/lib/storage';
import type { LambSession } from '@/lib/types';
import { SESSION, USER } from '../helpers/fixtures';

const accountButton = (name = USER.name) =>
  screen.getByRole('button', { name: t('home.account', { name }) });

function renderMenu(session: LambSession = SESSION) {
  const user = userEvent.setup();
  render(AccountMenu, { session });
  return user;
}

describe('AccountMenu', () => {
  it.each([
    ['Ada Lovelace', 'AL'],
    ['ane goikoetxea etxeberria', 'AG'],
    ['  Ada  ', 'A'],
    ['', 'A'],
  ])('shows the initials of %j as %j', (name, initials) => {
    renderMenu({ ...SESSION, user: { ...USER, name } });
    expect(screen.getByRole('button')).toHaveTextContent(initials);
  });

  it('opens with the user, a link to LAMB and the logout button', async () => {
    const user = renderMenu();
    expect(accountButton()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(USER.email)).not.toBeInTheDocument();

    await user.click(accountButton());

    expect(accountButton()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(USER.name)).toBeInTheDocument();
    expect(screen.getByText(USER.email)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: t('home.openLamb') });
    expect(link).toHaveAttribute('href', SESSION.serverUrl);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
  });

  it.each([
    [
      'clicking the button again',
      async (user: ReturnType<typeof userEvent.setup>) => user.click(accountButton()),
    ],
    [
      'pressing Escape',
      async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}'),
    ],
    ['clicking outside', async () => fireEvent.pointerDown(document.body)],
  ])('closes by %s', async (_, close) => {
    const user = renderMenu();
    await user.click(accountButton());
    await close(user);
    expect(screen.queryByText(USER.email)).not.toBeInTheDocument();
  });

  it('closes when the user follows the link to LAMB', async () => {
    const user = renderMenu();
    await user.click(accountButton());
    const link = screen.getByRole('link', { name: t('home.openLamb') });
    // happy-dom would try to open the URL: keep the click, drop the navigation.
    link.addEventListener('click', (event) => event.preventDefault());

    await user.click(link);

    expect(screen.queryByText(USER.email)).not.toBeInTheDocument();
  });

  it('stays open when clicking inside it', async () => {
    const user = renderMenu();
    await user.click(accountButton());
    await fireEvent.pointerDown(screen.getByText(USER.email));
    expect(screen.getByText(USER.email)).toBeInTheDocument();
  });

  it('logs out', async () => {
    await sessionItem.setValue(SESSION);
    auth.session = SESSION;
    auth.status = 'logged-in';
    const user = renderMenu();

    await user.click(accountButton());
    await user.click(screen.getByRole('button', { name: t('home.logout') }));

    await expect.poll(() => auth.status).toBe('logged-out');
    await expect(sessionItem.getValue()).resolves.toBeNull();
    expect(screen.queryByText(USER.email)).not.toBeInTheDocument();
  });
});
