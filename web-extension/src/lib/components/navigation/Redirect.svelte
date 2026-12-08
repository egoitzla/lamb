<script lang="ts">
  import { onMount } from 'svelte';
  import { replace } from 'svelte-spa-router';

  /** Sends the router to `to` without leaving the current address in the history. */
  let { to }: { to: string } = $props();

  onMount(() => {
    replace(to);
  });
</script>
