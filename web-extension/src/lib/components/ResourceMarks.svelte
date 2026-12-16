<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { clearMarks, markActiveTab } from '../resources/marks';
  import { watchActivePage } from '../teacher';

  /**
   * Shows nothing in the panel: it keeps the LAMB icons in the Moodle course of
   * the active tab while the user is logged in, and removes them on logout.
   */

  /** Tabs that may show icons, to clean them all up on logout. */
  const markedTabs = new Set<number>();
  let lastMark = 0;

  async function mark() {
    const id = ++lastMark;
    const result = await markActiveTab(t('resources.mark'));
    // Even from an outdated call: its tab may show icons now.
    if (result.tabId !== null) markedTabs.add(result.tabId);
    // The page changed again while marking: a newer call has the answer.
    if (id !== lastMark) return;
    console.log('[LAMB] Course resources:', result.modules);
  }

  onMount(() => {
    mark();
    const stopWatching = watchActivePage(mark);
    return () => {
      stopWatching();
      for (const tabId of markedTabs) clearMarks(tabId);
    };
  });
</script>
