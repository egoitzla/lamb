<script lang="ts">
  import Router from 'svelte-spa-router';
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

  setSessionContext({
    // A getter, so the screens see the profile refreshed by `auth.init()`.
    get session() {
      return session;
    },
    knowledgeBases,
  });
</script>

<Router routes={sessionRoutes} />
<ResourceMarks />
