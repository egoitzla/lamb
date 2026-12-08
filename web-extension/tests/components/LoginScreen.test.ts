import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth.svelte';
import LoginScreen from '@/lib/components/screens/LoginScreen.svelte';
import { DEFAULT_SERVER_URL } from '@/lib/config';
import { t } from '@/lib/i18n/index.svelte';
import { mockFetch } from '../helpers/fetch';
import { currentPath } from '../helpers/session';

function renderLogin() {
  const user = userEvent.setup();
  render(LoginScreen);
  return { user };
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  { server = 'https://lamb.example.org', email = 'ada@example.org', password = 'secret' } = {},
) {
  const serverInput = screen.getByLabelText(t('login.server'));
  await user.clear(serverInput);
  await user.type(serverInput, server);
  await user.type(screen.getByLabelText(t('login.email')), email);
  await user.type(screen.getByLabelText(t('login.password')), password);
  await user.click(screen.getByRole('button', { name: t('login.submit') }));
}

describe('LoginScreen', () => {
  it('prefills the last server used', () => {
    auth.serverUrl = 'https://lamb.example.org';
    renderLogin();
    expect(screen.getByLabelText(t('login.server'))).toHaveValue('https://lamb.example.org');
  });

  it('prefills the default server the first time', () => {
    renderLogin();
    expect(screen.getByLabelText(t('login.server'))).toHaveValue(DEFAULT_SERVER_URL);
  });

  it('asks the browser to require every field', () => {
    renderLogin();
    for (const label of ['login.server', 'login.email', 'login.password'] as const) {
      expect(screen.getByLabelText(t(label))).toBeRequired();
    }
  });

  it('shows the server error and lets the user try again', async () => {
    mockFetch(200, { success: false, error: 'Invalid email or password' });
    const { user } = renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('button', { name: t('login.submit') })).toBeEnabled();
    expect(auth.status).not.toBe('logged-in');
  });

  it('rejects a server URL that is not http(s) without calling it', async () => {
    const fetch = mockFetch(200, {});
    const { user } = renderLogin();

    await fillAndSubmit(user, { server: 'ftp://lamb.example.org' });

    expect(await screen.findByRole('alert')).toHaveTextContent(t('errors.urlProtocol'));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('says when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const { user } = renderLogin();

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(t('errors.network'));
  });

  it('disables the button while logging in, and clears the previous error', async () => {
    mockFetch(200, { success: false, error: 'Wrong password' });
    const { user } = renderLogin();
    await fillAndSubmit(user);
    await screen.findByRole('alert');

    let answer!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    await user.click(screen.getByRole('button', { name: t('login.submit') }));

    const button = screen.getByRole('button', { name: t('login.submitting') });
    expect(button).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    answer(new Response(JSON.stringify({ success: false, error: 'Still wrong' })));
    expect(await screen.findByRole('alert')).toHaveTextContent('Still wrong');
    expect(screen.getByRole('button', { name: t('login.submit') })).toBeEnabled();
  });

  it('logs in', async () => {
    mockFetch(200, {
      success: true,
      data: {
        name: 'Ada',
        email: 'ada@example.org',
        user_id: 1,
        role: 'user',
        user_type: 'creator',
        organization_role: null,
        launch_url: '',
        token: 'tok',
      },
    });
    const { user } = renderLogin();

    await fillAndSubmit(user);

    await vi.waitFor(() => expect(auth.status).toBe('logged-in'));
    expect(auth.session?.token).toBe('tok');
  });

  it('shows and hides the password', async () => {
    const { user } = renderLogin();
    const password = screen.getByLabelText(t('login.password'));
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: t('login.showPassword') }));
    expect(password).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: t('login.hidePassword') }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('shows the notice left by an expired session', () => {
    auth.notice = t('errors.sessionExpired');
    renderLogin();
    expect(screen.getByRole('status')).toHaveTextContent(t('errors.sessionExpired'));
  });

  it('shows no notice by default', () => {
    renderLogin();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('goes back', async () => {
    const { user } = renderLogin();
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await waitFor(() => expect(currentPath()).toBe('/role'));
  });
});
