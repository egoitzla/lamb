<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * Top bar shared by the screens: `start` on the left (back button or logo),
   * `end` on the right (theme toggle, language picker, account menu…).
   */
  let { start, end }: { start?: Snippet; end: Snippet } = $props();
</script>

<header class="flex items-center justify-between px-4 py-3">
  <div class="flex items-center gap-2">
    {@render start?.()}
  </div>
  <div class="flex items-center gap-2">
    {@render end()}
  </div>
</header>
