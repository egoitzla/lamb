import { screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CreateKnowledgeBaseScreen from '@/lib/components/screens/CreateKnowledgeBaseScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { mockFetch } from '../helpers/fetch';
import { currentPath, renderInSession } from '../helpers/session';

function render() {
  const user = userEvent.setup();
  const view = renderInSession(CreateKnowledgeBaseScreen);
  return { user, ...view };
}

const nameField = () => screen.getByLabelText(t('create.name'));
const submit = () => screen.getByRole('button', { name: t('create.submit') });

describe('CreateKnowledgeBaseScreen', () => {
  it('starts at the name, and needs one', async () => {
    const { user } = render();
    expect(nameField()).toHaveFocus();
    expect(nameField()).toHaveAttribute('maxlength', '50');
    expect(submit()).toBeDisabled();
    await user.type(nameField(), '   ');
    expect(submit()).toBeDisabled();
    await user.type(nameField(), 'Tema 1');
    expect(submit()).toBeEnabled();
  });

  it('sends the trimmed name and description', async () => {
    const fetch = mockFetch(200, { kb_id: 'kb-9' });
    const { user } = render();
    await user.type(nameField(), ' Tema 1 ');
    await user.type(screen.getByLabelText(t('create.description')), ' Listas ');
    await user.click(submit());
    await waitFor(() => expect(currentPath()).toBe('/knowledge-bases/kb-9/add'));
    expect(JSON.parse(fetch.mock.calls[0]?.[1]?.body as string)).toEqual({
      name: 'Tema 1',
      description: 'Listas',
    });
  });

  it('explains a failure and keeps what was written', async () => {
    mockFetch(409, { detail: 'No provider' });
    const { user } = render();
    await user.type(nameField(), 'Tema 1{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(t('kb.problem.not_configured'));
    expect(nameField()).toHaveValue('Tema 1');
    expect(submit()).toBeEnabled();
  });

  it('is sent once, and does not move a user who has left', async () => {
    let answer!: (response: Response) => void;
    const fetch = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    vi.stubGlobal('fetch', fetch);
    window.location.hash = '#/knowledge-bases/new';
    const { user, unmount } = render();
    await user.type(nameField(), 'Tema 1{Enter}');
    expect(screen.getByRole('button', { name: t('create.submitting') })).toBeDisabled();
    expect(fetch).toHaveBeenCalledOnce();

    unmount();
    window.location.hash = '#/knowledge-bases';
    mockFetch(200, { knowledge_bases: [] });
    answer(new Response('{"kb_id":"kb-9"}'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(currentPath()).toBe('/knowledge-bases');
  });
});
