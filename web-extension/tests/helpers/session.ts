import { render } from '@testing-library/svelte';
import type { Component } from 'svelte';
import { ChatState } from '@/lib/chat/state.svelte';
import { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
import type { LambSession } from '@/lib/types';
import { SESSION } from './fixtures';
import SessionHarness from './SessionHarness.svelte';

/** Renders a screen of the session area, as SessionArea would. */
export function renderInSession<Props extends Record<string, unknown>>(
  screen: Component<Props>,
  {
    props = {} as Props,
    session = SESSION,
    knowledgeBases = new KnowledgeBasesState(),
    chat = new ChatState(),
  }: {
    props?: Props;
    session?: LambSession;
    knowledgeBases?: KnowledgeBasesState;
    chat?: ChatState;
  } = {},
) {
  return render(SessionHarness, {
    props: { screen, session, knowledgeBases, chat, screenProps: props },
  } as never);
}

/** The route the app shows, without the `#`. */
export const currentPath = () => decodeURIComponent(window.location.hash.slice(1));
