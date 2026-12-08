<script lang="ts">
  import { replace } from 'svelte-spa-router';
  import { t } from '../i18n/index.svelte';

  /**
   * Goes up to the parent screen at `to`. It replaces the current address rather
   * than going back in the history, so it also works on a screen opened directly.
   */
  let { to }: { to: string } = $props();
</script>

<button
  class="-ml-2 flex size-11 items-center justify-center rounded-lg text-fg-soft hover:bg-surface-hover"
  type="button"
  aria-label={t('header.back')}
  title={t('header.back')}
  onclick={() => replace(to)}
>
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M19 12H5" />
    <path d="M11 6l-6 6 6 6" />
  </svg>
</button>
