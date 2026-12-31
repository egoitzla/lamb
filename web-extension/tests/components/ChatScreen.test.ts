import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth.svelte';
import { ChatState } from '@/lib/chat/state.svelte';
import ChatScreen from '@/lib/components/screens/ChatScreen.svelte';
import { t } from '@/lib/i18n/index.svelte';
import { chatAssistantItem } from '@/lib/storage';
import type { LambAssistant } from '@/lib/types';
import { END, mockLambChat, piece, streamedReply } from '../helpers/chat';
import { mockFetch } from '../helpers/fetch';
import { ASSISTANT, SESSION } from '../helpers/fixtures';
import { renderInSession } from '../helpers/session';

const TUTOR: LambAssistant = { ...ASSISTANT, id: 11, name: '7_Tutor' };
const REVIEWER: LambAssistant = {
  ...ASSISTANT,
  id: 12,
  name: '7_Revisión',
  description: 'Comenta tu código',
  RAG_collections: '',
};
const DRAFT: LambAssistant = { ...ASSISTANT, id: 13, name: '7_Draft', published: false };

function renderChat(chat = new ChatState()) {
  const user = userEvent.setup();
  return { user, chat, ...renderInSession(ChatScreen, { chat }) };
}

const box = () => screen.findByRole('textbox', { name: t('chat.placeholder') });
const button = (key: Parameters<typeof t>[0]) => screen.getByRole('button', { name: t(key) });
const picker = (name: string) =>
  screen.findByRole('button', { name: t('chat.changeAssistant', { name }) });

/** Replies the test writes piece by piece. */
function heldReplies() {
  const replies: ReturnType<typeof streamedReply>[] = [];
  return {
    replies,
    answer: (_: unknown, signal?: AbortSignal | null) => {
      const reply = streamedReply(signal);
      replies.push(reply);
      return reply.response;
    },
  };
}

describe('choosing the assistant', () => {
  it('starts with the first published one and lists only those', async () => {
    mockLambChat([DRAFT, TUTOR, REVIEWER]);
    const { user } = renderChat();
    await user.click(await picker('Tutor'));
    const names = within(screen.getByRole('list'))
      .getAllByRole('button')
      .map((one) => one.textContent);
    expect(names).toHaveLength(2);
    expect(names[1]).toContain('Comenta tu código');
    expect(screen.getByText(new RegExp(t('chat.fromMaterials')))).toBeInTheDocument();
  });

  it('searches without accents, picks one and remembers it', async () => {
    mockLambChat([TUTOR, REVIEWER]);
    const { user, unmount } = renderChat();
    await user.click(await picker('Tutor'));
    await user.keyboard('nothing');
    expect(screen.getByText(t('chat.noMatch', { query: 'nothing' }))).toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: t('chat.searchAssistant') }));
    await user.keyboard('revision');
    await user.click(within(screen.getByRole('list')).getByRole('button'));

    expect(await picker('Revisión')).toHaveFocus();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    // This one has no knowledge bases.
    expect(screen.queryByText(new RegExp(t('chat.fromMaterials')))).not.toBeInTheDocument();
    expect(await chatAssistantItem.getValue()).toBe(12);

    unmount();
    renderChat();
    expect(await picker('Revisión')).toBeInTheDocument();
  });

  it('closes the list with Escape', async () => {
    mockLambChat([TUTOR]);
    const { user } = renderChat();
    await user.click(await picker('Tutor'));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(await picker('Tutor')).toHaveFocus();
  });

  it('explains that there are none', async () => {
    mockLambChat([DRAFT]);
    renderChat();
    expect(await screen.findByText(t('chat.noneTitle'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: t('home.openLamb') })).toHaveAttribute(
      'href',
      `${SESSION.serverUrl}/assistants`,
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('offers to load them again after a failure', async () => {
    mockFetch(500, '');
    const { user } = renderChat();
    expect(await screen.findByRole('alert')).toHaveTextContent(t('assistants.loadFailed'));
    mockLambChat([TUTOR]);
    await user.click(button('chat.retry'));
    expect(await picker('Tutor')).toBeInTheDocument();
  });
});

describe('the conversation', () => {
  it('shows the reply as it is written, and goes on in the same chat', async () => {
    const { replies, answer } = heldReplies();
    const lamb = mockLambChat([TUTOR], answer);
    const { user } = renderChat();
    expect(await box()).toHaveFocus();
    expect(button('chat.send')).toBeDisabled();
    await user.type(await box(), 'Why?{Enter}');

    expect(screen.getByText('Why?')).toBeInTheDocument();
    expect(await box()).toHaveValue('');
    await waitFor(() => expect(replies).toHaveLength(1));
    expect(screen.getAllByText(t('chat.thinking'))).not.toHaveLength(0);
    replies[0]!.write(piece('Because **it'));
    expect(await screen.findByText(/Because/)).toBeInTheDocument();
    expect(button('chat.stop')).toBeInTheDocument();
    replies[0]!.write(piece(' is**') + END);
    await waitFor(() => expect(button('chat.send')).toBeInTheDocument());
    expect(screen.getByText('it is').tagName).toBe('STRONG');

    await user.type(await box(), 'And?{Enter}');
    await waitFor(() => expect(lamb.completions).toHaveLength(2));
    expect(lamb.chats).toEqual([{ assistant_id: 11, title: 'Why?' }]);
    expect(lamb.completions[1]).toMatchObject({
      assistantId: 11,
      chat_id: 'chat-1',
      messages: [
        { role: 'user', content: 'Why?' },
        { role: 'assistant', content: 'Because **it is**' },
        { role: 'user', content: 'And?' },
      ],
    });
  });

  it('writes a new line with Shift+Enter, and sends nothing while replying', async () => {
    const { replies, answer } = heldReplies();
    const lamb = mockLambChat([TUTOR], answer);
    const { user } = renderChat();
    await user.type(await box(), 'a{Shift>}{Enter}{/Shift}b{Enter}');
    await waitFor(() => expect(replies).toHaveLength(1));
    expect(lamb.completions[0]?.messages[0]?.content).toBe('a\nb');
    await user.type(await box(), 'next{Enter}');
    expect(await box()).toHaveValue('next');
    expect(lamb.completions).toHaveLength(1);
  });

  it('stops a reply and keeps what it had', async () => {
    const { replies, answer } = heldReplies();
    mockLambChat([TUTOR], answer);
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    await waitFor(() => expect(replies).toHaveLength(1));
    replies[0]!.write(piece('Half'));
    await screen.findByText('Half');
    await user.click(button('chat.stop'));
    expect(screen.getByText('Half')).toBeInTheDocument();
    expect(screen.getByText(t('chat.stopped'))).toBeInTheDocument();
    expect(button('chat.send')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('repeats the first reply in a new chat, so the assistant does not see the old one', async () => {
    const lamb = mockLambChat([TUTOR]);
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    await screen.findByText('Hello');
    await user.click(button('chat.repeat'));
    await waitFor(() => expect(lamb.completions).toHaveLength(2));
    expect(lamb.completions[1]).toMatchObject({
      chat_id: 'chat-2',
      messages: [{ role: 'user', content: 'Why?' }],
    });
    await waitFor(() => expect(screen.getAllByText('Hello')).toHaveLength(1));
  });

  it('explains a failure and lets the user retry', async () => {
    let failing = true;
    mockLambChat([TUTOR], () =>
      failing
        ? Response.json({ detail: 'provider key sk-1 refused' }, { status: 502 })
        : new Response(piece('Hello') + END, { headers: { 'content-type': 'text/event-stream' } }),
    );
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(t('chat.failed'));
    expect(alert).not.toHaveTextContent('sk-1');
    failing = false;
    await user.click(button('chat.retry'));
    expect(await screen.findByText('Hello')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getAllByText('Why?')).toHaveLength(1);
  });

  it('says when the assistant is switched off', async () => {
    mockLambChat([TUTOR], () => new Response('{}', { status: 403 }));
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(t('chat.unavailable'));
  });

  it('starts another one, dropping the reply under way', async () => {
    const { replies, answer } = heldReplies();
    const lamb = mockLambChat([TUTOR], answer);
    const { user } = renderChat();
    expect(await box()).toBeInTheDocument();
    expect(button('chat.new')).toBeDisabled();
    await user.type(await box(), 'Why?{Enter}');
    await waitFor(() => expect(replies).toHaveLength(1));
    await user.click(button('chat.new'));
    expect(screen.getByText(t('chat.welcome'))).toBeInTheDocument();

    await user.type(await box(), 'Other{Enter}');
    await waitFor(() => expect(lamb.completions).toHaveLength(2));
    expect(lamb.completions[1]).toMatchObject({
      chat_id: 'chat-2',
      messages: [{ role: 'user', content: 'Other' }],
    });
    expect(screen.queryByText('Why?')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('starts another one with another assistant', async () => {
    const lamb = mockLambChat([TUTOR, REVIEWER]);
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    await screen.findByText('Hello');
    await user.click(await picker('Tutor'));
    await user.click(screen.getByRole('button', { name: /Revisión/ }));
    expect(screen.queryByText('Hello')).not.toBeInTheDocument();
    await user.type(await box(), 'Hi{Enter}');
    await waitFor(() => expect(lamb.chats).toHaveLength(2));
    expect(lamb.chats[1]).toEqual({ assistant_id: 12, title: 'Hi' });
  });

  it('is still there after going to another screen and back', async () => {
    const { replies, answer } = heldReplies();
    mockLambChat([TUTOR], answer);
    const { user, chat, unmount } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    await waitFor(() => expect(replies).toHaveLength(1));
    unmount();
    replies[0]!.write(piece('Because') + END);
    renderChat(chat);
    expect(await screen.findByText('Because')).toBeInTheDocument();
    expect(screen.getByText('Why?')).toBeInTheDocument();
  });

  it('copies a reply as it was written', async () => {
    mockLambChat([TUTOR], () =>
      Response.json({ choices: [{ message: { content: 'It is **so**' } }] }),
    );
    const { user } = renderChat();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.type(await box(), 'Why?{Enter}');
    await screen.findByText('so');
    await user.click(button('chat.copy'));
    expect(writeText).toHaveBeenCalledWith('It is **so**');
    expect(await screen.findByRole('button', { name: t('chat.copied') })).toBeInTheDocument();
  });

  it('shows the cited sources as labels', async () => {
    const content = 'It is so.\n\nFuentes: [Tema 2](https://moodle.example.org/2), notes.pdf, 1–4';
    mockLambChat([TUTOR], () => Response.json({ choices: [{ message: { content } }] }));
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    const sources = within(await screen.findByRole('group', { name: t('chat.sources') }));
    expect(sources.getByRole('link', { name: 'Tema 2' })).toHaveAttribute(
      'href',
      'https://moodle.example.org/2',
    );
    expect(sources.getByTitle('notes.pdf · 1–4')).toBeInTheDocument();
    expect(screen.queryByText(/Fuentes/)).not.toBeInTheDocument();
  });

  it('opens a cited document, and says why if it cannot', async () => {
    const content = 'It is so [notes.pdf, pp. 4–7].';
    mockLambChat([TUTOR], () => Response.json({ choices: [{ message: { content } }] }));
    const { user, chat } = renderChat();
    const openSource = vi.spyOn(chat, 'openSource').mockResolvedValueOnce('Not there');
    await user.type(await box(), 'Why?{Enter}');
    const label = await screen.findByRole('button', { name: 'notes.pdf pp. 4–7' });
    await user.click(label);
    expect(openSource).toHaveBeenCalledWith(SESSION, {
      title: 'notes.pdf',
      detail: 'pp. 4–7',
      url: null,
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Not there');
    openSource.mockResolvedValueOnce(null);
    await user.click(label);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(label).not.toHaveAttribute('aria-busy');
  });

  it('logs out when the session has ended', async () => {
    const logout = vi.spyOn(auth, 'logout').mockResolvedValue();
    mockLambChat([TUTOR], () => new Response('{}', { status: 401 }));
    const { user } = renderChat();
    await user.type(await box(), 'Why?{Enter}');
    await waitFor(() => expect(logout).toHaveBeenCalledWith(t('errors.sessionExpired')));
  });
});
