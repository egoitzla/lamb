import { fetchPublishedAssistants } from '../api/assistants';
import { createChat, streamReply, type ChatTurn } from '../api/chat';
import { LambHttpError, SessionExpiredError } from '../api/errors';
import { auth } from '../auth.svelte';
import { t } from '../i18n/index.svelte';
import { CitedDocuments } from './documents';
import type { CitedSource } from './sources';
import { chatAssistantItem } from '../storage';
import type { LambAssistant, LambSession } from '../types';

export interface ChatMessage extends ChatTurn {
  /** The user stopped this reply before it ended. */
  stopped?: boolean;
}

/**
 * The chat with the published assistants: which there are, the one picked and the open
 * conversation. Kept while the user is logged in, so a reply goes on being written, and
 * is there, when they go to another screen and back.
 */
export class ChatState {
  /** `ready` once there is a list, even if a later refresh of it fails. */
  status = $state<'loading' | 'ready' | 'error'>('loading');
  /** Message of the failed load of the list. */
  loadError = $state<string | null>(null);

  assistants = $state.raw<LambAssistant[]>([]);
  assistant = $state.raw<LambAssistant | null>(null);

  messages = $state<ChatMessage[]>([]);
  /** Whether the assistant is answering; its reply is then the last message. */
  replying = $state(false);
  /** Why the last question got no reply, or only part of it. */
  error = $state<string | null>(null);

  /** The conversation in LAMB; null until its first question. */
  #chatId: string | null = null;
  /** Of the reply under way. */
  #controller: AbortController | null = null;
  #lastLoad = 0;
  #documents = new CitedDocuments();

  /**
   * Asks for the published assistants. Those already shown stay meanwhile, so coming back
   * to the chat does not flicker.
   */
  async load({ serverUrl, token }: LambSession): Promise<void> {
    const id = ++this.#lastLoad;
    if (this.status === 'error') this.status = 'loading';
    try {
      const [assistants, remembered] = await Promise.all([
        fetchPublishedAssistants(serverUrl, token),
        chatAssistantItem.getValue(),
      ]);
      if (id !== this.#lastLoad) return;
      this.assistants = assistants;
      this.#keepAssistant(this.assistant?.id ?? remembered);
      this.loadError = null;
      this.status = 'ready';
    } catch (error) {
      if (id !== this.#lastLoad) return;
      if (error instanceof SessionExpiredError) {
        await auth.logout(error.message);
        return;
      }
      if (this.status === 'ready') return;
      this.loadError = error instanceof Error ? error.message : String(error);
      this.status = 'error';
    }
  }

  /** Picks an assistant. A conversation belongs to one, so another one starts anew. */
  async pick(assistant: LambAssistant): Promise<void> {
    if (assistant.id === this.assistant?.id) return;
    this.assistant = assistant;
    this.startOver();
    await chatAssistantItem.setValue(assistant.id);
  }

  /** Leaves this conversation, which stays in LAMB, for an empty one. */
  startOver(): void {
    this.stop();
    this.messages = [];
    this.error = null;
    this.#chatId = null;
  }

  async send(session: LambSession, question: string): Promise<void> {
    const content = question.trim();
    if (!content || !this.assistant || this.replying) return;
    this.messages.push({ role: 'user', content });
    await this.#reply(session, this.assistant.id);
  }

  /** Asks the last question again, in place of the reply it got. */
  async retry(session: LambSession): Promise<void> {
    if (!this.assistant || this.replying) return;
    while (this.messages.at(-1)?.role === 'assistant') this.messages.pop();
    if (this.messages.length === 0) return;
    await this.#reply(session, this.assistant.id);
  }

  /**
   * Opens a document the assistant cites, looked for in its knowledge bases.
   * @returns Why it could not be opened; null if it was.
   */
  async openSource(session: LambSession, source: CitedSource): Promise<string | null> {
    if (!this.assistant) return null;
    try {
      await this.#documents.open(session, this.assistant, source);
      return null;
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        await auth.logout(error.message);
        return null;
      }
      if (error instanceof LambHttpError && error.status !== 429) return t('chat.sourceFailed');
      return error instanceof Error ? error.message : String(error);
    }
  }

  /** Call when the session ends. */
  dispose(): void {
    this.stop();
    this.#documents.dispose();
  }

  /** Stops the reply under way, keeping what it has so far. */
  stop(): void {
    const reply = this.messages.at(-1);
    if (this.replying && reply?.role === 'assistant') reply.stopped = true;
    this.#controller?.abort();
    this.#controller = null;
    this.replying = false;
  }

  async #reply({ serverUrl, token }: LambSession, assistantId: number): Promise<void> {
    const controller = new AbortController();
    const { signal } = controller;
    this.#controller = controller;
    this.replying = true;
    this.error = null;

    const turns = this.messages
      .filter(({ content }) => content.trim())
      .map(({ role, content }) => ({ role, content }));
    this.messages.push({ role: 'assistant', content: '' });
    const reply = this.messages.at(-1)!;

    try {
      // LAMB puts what it has saved before a question sent alone, so asking the first one
      // again in the same conversation would show the assistant its earlier reply.
      if (!this.#chatId || turns.length === 1) {
        const id = await createChat(serverUrl, token, assistantId, turns.at(-1)!.content, signal);
        if (signal.aborted) return;
        this.#chatId = id;
      }
      const chat = { chatId: this.#chatId, messages: turns };
      for await (const piece of streamReply(serverUrl, token, assistantId, chat, signal)) {
        if (signal.aborted) return;
        reply.content += piece;
      }
      if (!signal.aborted && !reply.content.trim()) throw new Error(t('chat.failed'));
    } catch (error) {
      // Stopped by the user, or left for another conversation.
      if (signal.aborted) return;
      if (error instanceof SessionExpiredError) {
        await auth.logout(error.message);
        return;
      }
      if (!reply.content.trim()) this.messages.pop();
      this.error = messageOf(error);
    } finally {
      if (this.#controller === controller) {
        this.#controller = null;
        this.replying = false;
      }
    }
  }

  /** Keeps the assistant `id` picked if it is still published; else picks the first one. */
  #keepAssistant(id: number | null): void {
    const previous = this.assistant;
    this.assistant = this.assistants.find((one) => one.id === id) ?? this.assistants[0] ?? null;
    if (previous && previous.id !== this.assistant?.id) this.startOver();
  }
}

/** LAMB explains these failures in English and for developers, so only their kind is used. */
function messageOf(error: unknown): string {
  if (error instanceof LambHttpError && error.status === 403) return t('chat.unavailable');
  if (error instanceof LambHttpError && error.status !== 429) return t('chat.failed');
  return error instanceof Error ? error.message : String(error);
}
