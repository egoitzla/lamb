import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import App from '@/entrypoints/sidepanel/App.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { roleItem, sessionItem } from '@/lib/storage';
import { mockFetch, mockFetchRoutes } from '../helpers/fetch';
import { ASSISTANT, OWN_PRIVATE_KB, SESSION, USER } from '../helpers/fixtures';

const heading = (name: string) => screen.findByRole('heading', { name });

/** The home screen checks the active tab; with none, it is no course. */
function stubNoActiveTab() {
  vi.spyOn(fakeBrowser.tabs, 'query').mockResolvedValue([] as never);
}

describe('App', () => {
  it('shows a loading text until it knows where to start', async () => {
    render(App);
    expect(screen.getByText(t('app.loading'))).toBeInTheDocument();
    await heading('LAMB');
  });

  it('goes welcome → role → login the first time, and remembers the teacher role', async () => {
    const user = userEvent.setup();
    render(App);

    await heading('LAMB');
    await user.click(screen.getByRole('button', { name: t('welcome.start') }));

    await heading(t('role.title'));
    await user.click(screen.getByRole('button', { name: new RegExp(t('role.teacher')) }));

    await heading(t('login.title'));
    await expect(roleItem.getValue()).resolves.toBe('teacher');
  });

  it('goes back login → role → welcome', async () => {
    const user = userEvent.setup();
    render(App);
    await user.click(await screen.findByRole('button', { name: t('welcome.start') }));
    await user.click(await screen.findByRole('button', { name: new RegExp(t('role.teacher')) }));
    await heading(t('login.title'));

    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await heading(t('role.title'));
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await heading('LAMB');
  });

  it('starts at the login screen once the role was picked', async () => {
    await roleItem.setValue('teacher');
    render(App);
    await heading(t('login.title'));
  });

  it('starts at the home screen with a stored session', async () => {
    await sessionItem.setValue(SESSION);
    mockFetchRoutes({ '/creator/me': { status: 200, body: { success: true, data: USER } } });
    stubNoActiveTab();
    render(App);
    await heading(t('home.greeting', { name: 'Ada' }));
  });

  it('sends a user with an expired session to the login screen, saying why', async () => {
    await Promise.all([sessionItem.setValue(SESSION), roleItem.setValue('teacher')]);
    mockFetch(401, { detail: 'Invalid token' });
    stubNoActiveTab();
    render(App);

    await heading(t('login.title'));
    expect(screen.getByRole('status')).toHaveTextContent(t('errors.sessionExpired'));
  });

  it('logs in and shows the home screen, then logs out back to the login screen', async () => {
    await roleItem.setValue('teacher');
    mockFetchRoutes({
      '/creator/login': { status: 200, body: { success: true, data: { ...USER, token: 'tok' } } },
    });
    stubNoActiveTab();
    const user = userEvent.setup();
    render(App);
    await heading(t('login.title'));

    const server = screen.getByLabelText(t('login.server'));
    await user.clear(server);
    await user.type(server, 'https://lamb.example.org/');
    await user.type(screen.getByLabelText(t('login.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(t('login.password')), 'secret');
    await user.click(screen.getByRole('button', { name: t('login.submit') }));

    await heading(t('home.greeting', { name: 'Ada' }));
    await expect(sessionItem.getValue()).resolves.toMatchObject({
      serverUrl: 'https://lamb.example.org',
      token: 'tok',
    });

    await user.click(screen.getByRole('button', { name: t('home.account', { name: USER.name }) }));
    await user.click(screen.getByRole('button', { name: t('home.logout') }));
    await heading(t('login.title'));
    await waitFor(async () => expect(await sessionItem.getValue()).toBeNull());
  });

  it('goes home → knowledge bases → one of them and back, keeping the search', async () => {
    await sessionItem.setValue(SESSION);
    const ok = (body: unknown) => ({ status: 200, body });
    mockFetchRoutes({
      '/creator/me': ok({ success: true, data: USER }),
      '/creator/knowledgebases/user': ok({ knowledge_bases: [OWN_PRIVATE_KB] }),
      '/creator/knowledgebases/shared': ok({ knowledge_bases: [] }),
      '/creator/assistant/get_assistants': ok({ assistants: [ASSISTANT], total_count: 1 }),
      '/creator/knowledgebases/kb/kb-1': ok({ id: 'kb-1', name: OWN_PRIVATE_KB.name, files: [] }),
    });
    stubNoActiveTab();
    const user = userEvent.setup();
    render(App);

    await heading(t('home.greeting', { name: 'Ada' }));
    await user.click(screen.getByRole('link', { name: new RegExp(t('home.kbTitle')) }));
    await heading(t('kb.title'));
    await user.type(screen.getByRole('searchbox'), 'guia');
    await user.click(await screen.findByRole('link', { name: new RegExp('Guía docente') }));

    await heading(OWN_PRIVATE_KB.name);
    expect(window.location.hash).toBe('#/knowledge-bases/kb-1');
    expect(screen.getByText('Tutor_Python')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('header.back') }));

    await heading(t('kb.title'));
    expect(screen.getByRole('searchbox')).toHaveValue('guia');
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await heading(t('home.greeting', { name: 'Ada' }));
  });

  it('creates a knowledge base and goes on to adding materials to it', async () => {
    window.location.hash = '#/knowledge-bases';
    await sessionItem.setValue(SESSION);
    const ok = (body: unknown) => ({ status: 200, body });
    mockFetchRoutes({
      '/creator/me': ok({ success: true, data: USER }),
      '/creator/knowledgebases': ok({ kb_id: 'kb-9', name: 'Tema 1', status: 'success' }),
      '/creator/knowledgebases/user': ok({
        knowledge_bases: [OWN_PRIVATE_KB, { ...OWN_PRIVATE_KB, id: 'kb-9', name: 'Tema 1' }],
      }),
      '/creator/knowledgebases/shared': ok({ knowledge_bases: [] }),
      '/creator/assistant/get_assistants': ok({ assistants: [], total_count: 0 }),
    });
    stubNoActiveTab();
    const user = userEvent.setup();
    render(App);

    await user.click(await screen.findByRole('link', { name: t('kb.new') }));
    await heading(t('kb.new'));
    await user.type(screen.getByLabelText(t('create.name')), 'Tema 1');
    await user.click(screen.getByRole('button', { name: t('create.submit') }));

    await heading(t('add.title'));
    expect(window.location.hash).toBe('#/knowledge-bases/kb-9/add');
    expect(screen.getByText(t('add.to', { name: 'Tema 1' }))).toBeInTheDocument();
  });

  it('opens a knowledge base from its address, after a reload', async () => {
    window.location.hash = '#/knowledge-bases/kb-1';
    await sessionItem.setValue(SESSION);
    const ok = (body: unknown) => ({ status: 200, body });
    mockFetchRoutes({
      '/creator/me': ok({ success: true, data: USER }),
      '/creator/knowledgebases/user': ok({ knowledge_bases: [OWN_PRIVATE_KB] }),
      '/creator/knowledgebases/shared': ok({ knowledge_bases: [] }),
      '/creator/assistant/get_assistants': ok({ assistants: [ASSISTANT], total_count: 1 }),
      '/creator/knowledgebases/kb/kb-1': ok({ id: 'kb-1', name: OWN_PRIVATE_KB.name, files: [] }),
    });
    const user = userEvent.setup();
    render(App);

    await heading(OWN_PRIVATE_KB.name);
    await user.click(screen.getByRole('button', { name: t('header.back') }));
    await heading(t('kb.title'));
  });
});
