<script lang="ts">
  import { onDestroy } from 'svelte';
  import Router from 'svelte-spa-router';
  import { ChatState } from '../../chat/state.svelte';
  import { KnowledgeBasesState } from '../../knowledge-bases/state.svelte';
  import { sessionRoutes } from '../../navigation/routes';
  import { setSessionContext } from '../../session/context';
  import ResourceMarks from '../ResourceMarks.svelte';
  import type { LambSession } from '../../types';

  /**
   * The screens of a logged-in user and what belongs to their login. App.svelte
   * mounts one per token, so logging out or in again starts from scratch.
   */
  let { session }: { session: LambSession } = $props();

  const knowledgeBases = new KnowledgeBasesState();
  const chat = new ChatState();
  // A reply still being written must not go on after logging out.
  onDestroy(() => chat.dispose());

  setSessionContext({
    // A getter, so the screens see the profile refreshed by `auth.init()`.
    get session() {
      return session;
    },
    knowledgeBases,
    chat,
  });
</script>

<Router routes={sessionRoutes} />
<ResourceMarks />
