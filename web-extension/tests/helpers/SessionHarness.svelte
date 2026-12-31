<script lang="ts" generics="Props extends Record<string, any>">
  import type { Component } from 'svelte';
  import type { ChatState } from '@/lib/chat/state.svelte';
  import type { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
  import { setSessionContext } from '@/lib/session/context';
  import type { LambSession } from '@/lib/types';

  /** Renders a screen of the session area with the context SessionArea gives it. */
  let {
    screen: Screen,
    session,
    knowledgeBases,
    chat,
    screenProps,
  }: {
    screen: Component<Props>;
    session: LambSession;
    knowledgeBases: KnowledgeBasesState;
    chat: ChatState;
    screenProps: Props;
  } = $props();

  setSessionContext({
    get session() {
      return session;
    },
    get knowledgeBases() {
      return knowledgeBases;
    },
    get chat() {
      return chat;
    },
  });
</script>

<Screen {...screenProps} />
