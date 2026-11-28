<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { theme } from '../theme.svelte';

  const isDark = $derived(theme.current === 'dark');
  const label = $derived(isDark ? t('header.toLight') : t('header.toDark'));
</script>

<button
  class="flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-fg-soft hover:bg-surface-hover"
  type="button"
  aria-label={label}
  title={label}
  onclick={() => theme.toggle()}
>
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if isDark}
      <!-- Sun: back to light mode. -->
      <circle cx="12" cy="12" r="4" />
      <path
        d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
      />
    {:else}
      <!-- Moon: to dark mode. -->
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    {/if}
  </svg>
</button>
