import { vi } from 'vitest';
import type { LambAssistant } from '@/lib/types';

/** One event of a streamed reply. */
export const piece = (content: string, finish_reason: string | null = null) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason }] })}\n\n`;

export const END = piece('', 'stop') + 'data: [DONE]\n\n';

/** A streamed answer whose body the test writes, as the network would bring it. */
export function streamedReply(signal?: AbortSignal | null) {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) });
  signal?.addEventListener('abort', () => controller.error(new DOMException('', 'AbortError')));
  return {
    response: new Response(body, { headers: { 'content-type': 'text/event-stream' } }),
    write: (text: string) => controller.enqueue(new TextEncoder().encode(text)),
    end: () => controller.close(),
  };
}

export interface CompletionRequest {
  assistantId: number;
  chat_id: string;
  messages: { role: string; content: string }[];
}

/**
 * Replaces `fetch` with a LAMB that has `assistants`, numbers the chats it creates
 * (`chat-1`…) and leaves each reply to `answer`.
 */
export function mockLambChat(
  assistants: LambAssistant[],
  answer: (request: CompletionRequest, signal?: AbortSignal | null) => Response = () =>
    new Response(piece('Hello') + END, { headers: { 'content-type': 'text/event-stream' } }),
) {
  const chats: { assistant_id: number; title: string }[] = [];
  const completions: CompletionRequest[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const { pathname } = new URL(String(input));
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    if (pathname === '/creator/assistant/get_assistants')
      return Response.json({ assistants, total_count: assistants.length });
    if (pathname === '/creator/chats') {
      chats.push(body);
      return Response.json({ id: `chat-${chats.length}` });
    }
    const id = /^\/creator\/assistant\/(\d+)\/chat\/completions$/.exec(pathname)?.[1];
    if (!id) return Response.json({ detail: 'Not Found' }, { status: 404 });
    const request = { assistantId: Number(id), ...body };
    completions.push(request);
    return answer(request, init?.signal);
  });
  vi.stubGlobal('fetch', fetch);
  return { fetch, chats, completions };
}
