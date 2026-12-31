import { describe, expect, it, vi } from 'vitest';
import { fetchPublishedAssistants } from '@/lib/api/assistants';
import { createChat, streamReply } from '@/lib/api/chat';
import { LambHttpError, NetworkError, SessionExpiredError } from '@/lib/api/errors';
import { t } from '@/lib/i18n/index.svelte';
import { END, piece } from '../../helpers/chat';
import { mockFetch } from '../../helpers/fetch';
import { ASSISTANT } from '../../helpers/fixtures';

const SERVER = 'http://lamb.test';
const QUESTION = { chatId: 'chat-1', messages: [{ role: 'user' as const, content: 'Hi' }] };

async function read(response: Response) {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => response);
  vi.stubGlobal('fetch', fetch);
  const pieces: string[] = [];
  let error: unknown;
  try {
    for await (const text of streamReply(SERVER, 'tok', 4, QUESTION)) pieces.push(text);
  } catch (reason) {
    error = reason;
  }
  return { pieces, error, fetch };
}

const stream = (body: BodyInit) =>
  new Response(body, { headers: { 'content-type': 'text/event-stream; charset=utf-8' } });

describe('fetchPublishedAssistants', () => {
  it('leaves out drafts and those switched off', async () => {
    const assistants = [
      { ...ASSISTANT, id: 1 },
      { ...ASSISTANT, id: 2, published: false },
      { ...ASSISTANT, id: 3, enabled: false },
      { ...ASSISTANT, id: 4, enabled: true },
    ];
    mockFetch(200, { assistants, total_count: 4 });
    const published = await fetchPublishedAssistants(SERVER, 'tok');
    expect(published.map(({ id }) => id)).toEqual([1, 4]);
  });
});

describe('createChat', () => {
  it('titles it with the question, on one line and shortened', async () => {
    const fetch = mockFetch(200, { id: 'chat-1' });
    await expect(createChat(SERVER, 'tok', 4, `Why\n\n${'x'.repeat(80)}`)).resolves.toBe('chat-1');
    const { title, assistant_id } = JSON.parse(fetch.mock.calls[0]?.[1]?.body as string);
    expect(assistant_id).toBe(4);
    expect(title).toMatch(/^Why x+…$/);
    expect(title).toHaveLength(50);
  });
});

describe('streamReply', () => {
  it('sends the conversation and yields the reply in pieces', async () => {
    const { pieces, error, fetch } = await read(stream(piece('Hel') + piece('lo') + END));
    expect(error).toBeUndefined();
    expect(pieces).toEqual(['Hel', 'lo']);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${SERVER}/creator/assistant/4/chat/completions`);
    expect(JSON.parse(init?.body as string)).toEqual({
      messages: QUESTION.messages,
      stream: true,
      chat_id: 'chat-1',
    });
  });

  it('puts together what the network cuts, even inside a letter', async () => {
    const bytes = new TextEncoder().encode(piece('¿Qué?') + END);
    const body = new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
        controller.close();
      },
    });
    expect((await read(stream(body))).pieces).toEqual(['¿Qué?']);
  });

  it('skips the events without text', async () => {
    const usage = 'data: {"choices":[],"usage":{}}\n\n: comment\n\ndata: not json\n\n';
    expect((await read(stream(usage + piece('Hi') + END))).pieces).toEqual(['Hi']);
  });

  it('takes an answer given all at once', async () => {
    const { pieces } = await read(Response.json({ choices: [{ message: { content: 'Hi' } }] }));
    expect(pieces).toEqual(['Hi']);
  });

  it('fails on an error halfway, and on a reply that is cut off', async () => {
    const failed = await read(stream(piece('Hi') + 'data: {"error":{"message":"x"}}\n\n'));
    expect(failed.pieces).toEqual(['Hi']);
    expect(failed.error).toEqual(new Error(t('chat.failed')));
    expect((await read(stream(piece('Hi')))).error).toEqual(new Error(t('chat.interrupted')));
  });

  it('tells a lost connection, an ended session and a refusal apart', async () => {
    const broken = new ReadableStream({ start: (c) => c.error(new TypeError('network')) });
    expect((await read(stream(broken))).error).toBeInstanceOf(NetworkError);
    expect((await read(new Response('{}', { status: 401 }))).error).toBeInstanceOf(
      SessionExpiredError,
    );
    const refused = (await read(new Response('{"detail":"No"}', { status: 403 }))).error;
    expect(refused).toBeInstanceOf(LambHttpError);
    expect(refused).toMatchObject({ status: 403 });
  });
});
