<script lang="ts" generics="Props extends Record<string, any>">
  import type { Component } from 'svelte';
  import type { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
  import { setSessionContext } from '@/lib/session/context';
  import type { LambSession } from '@/lib/types';

  /** Renders a screen of the session area with the context SessionArea gives it. */
  let {
    screen: Screen,
    session,
    knowledgeBases,
    screenProps,
  }: {
    screen: Component<Props>;
    session: LambSession;
    knowledgeBases: KnowledgeBasesState;
    screenProps: Props;
  } = $props();

  setSessionContext({
    get session() {
      return session;
    },
    get knowledgeBases() {
      return knowledgeBases;
    },
  });
</script>

<Screen {...screenProps} />
