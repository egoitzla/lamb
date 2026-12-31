/**
 * LAMB Creator Interface chat endpoints: a conversation with one assistant, kept by LAMB.
 */
import { t } from '../i18n/index.svelte';
import { NetworkError } from './errors';
import { lambJson, lambStream } from './http';

/** A message as the assistant receives it. */
export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

/** What LAMB shows of a conversation in its list. */
const TITLE_MAX_LENGTH = 50;

/**
 * Starts a conversation in LAMB, titled with its first question.
 *
 * LAMB also starts one by itself on the first message, but tells its id in a header
 * the browser hides from other origins, so the next messages could not continue it.
 * @returns Its id.
 */
export async function createChat(
  serverUrl: string,
  token: string,
  assistantId: number,
  question: string,
  signal?: AbortSignal,
): Promise<string> {
  const line = question.replace(/\s+/g, ' ').trim();
  const title = line.length > TITLE_MAX_LENGTH ? `${line.slice(0, TITLE_MAX_LENGTH - 1)}…` : line;
  const { id } = await lambJson<{ id: string }>(`${serverUrl}/creator/chats`, {
    method: 'POST',
    token,
    json: { assistant_id: assistantId, title },
    signal,
    errorMessage: t('chat.failed'),
  });
  return id;
}

/**
 * Sends the conversation, whose last message is the new question, and yields the reply in
 * pieces as the assistant writes it. LAMB saves both in the conversation `chatId`.
 */
export async function* streamReply(
  serverUrl: string,
  token: string,
  assistantId: number,
  { chatId, messages }: { chatId: string; messages: ChatTurn[] },
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const response = await lambStream(
    `${serverUrl}/creator/assistant/${assistantId}/chat/completions`,
    {
      method: 'POST',
      token,
      json: { messages, stream: true, chat_id: chatId },
      signal,
      errorMessage: t('chat.failed'),
    },
  );

  // Some assistants answer all at once even when asked to stream.
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const reply = (await response.json().catch(() => null)) as Completion | null;
    const content = reply?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error(t('chat.failed'));
    yield content;
    return;
  }

  let finished = false;
  for await (const line of readLines(response)) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice('data:'.length).trim();
    if (data === '[DONE]') return;
    let event: Completion;
    try {
      event = JSON.parse(data);
    } catch {
      continue;
    }
    if (event.error) throw new Error(t('chat.failed'));
    const choice = event.choices?.[0];
    if (choice?.delta?.content) yield choice.delta.content;
    if (choice?.finish_reason) finished = true;
  }
  if (!finished) throw new Error(t('chat.interrupted'));
}

/** The parts used of OpenAI's completions, whole (`message`) or in pieces (`delta`). */
interface Completion {
  error?: unknown;
  choices?: {
    message?: { content?: unknown };
    delta?: { content?: string | null };
    finish_reason?: string | null;
  }[];
}

/** The lines of a body, however the network cuts it. */
async function* readLines(response: Response): AsyncGenerator<string> {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let pending = '';
  try {
    for (;;) {
      const { done, value } = await reader.read().catch(() => {
        throw new NetworkError();
      });
      pending += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = pending.split(/\r?\n/);
      pending = done ? '' : lines.pop()!;
      yield* lines;
      if (done) return;
    }
  } finally {
    // Also when the reply stops being read halfway.
    reader.cancel().catch(() => {});
  }
}
