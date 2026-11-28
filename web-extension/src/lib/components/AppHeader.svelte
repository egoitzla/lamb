<script lang="ts">
  import iconOnDark from '@/assets/lamb-icon-on-dark.png';
  import iconOnLight from '@/assets/lamb-icon-on-light.png';
  import { i18n, LOCALES, t, type Locale } from '../i18n/index.svelte';
  import { theme } from '../theme.svelte';

  const isDark = $derived(theme.current === 'dark');
  const themeLabel = $derived(isDark ? t('header.toLight') : t('header.toDark'));
</script>

<header class="flex items-center justify-between">
  <div class="flex items-center gap-2">
    <img class="size-8" src={isDark ? iconOnDark : iconOnLight} alt="" />
    <h1 class="text-base font-bold text-fg">LAMB</h1>
  </div>

  <div class="flex items-center gap-2">
    <button
      class="flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-fg-soft hover:bg-surface-hover"
      type="button"
      aria-label={themeLabel}
      title={themeLabel}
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

    <!-- Looks like the design's "🌐 ES ▾" button; a transparent native select on top does the work. -->
    <div
      class="relative flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[13px] font-medium text-fg-soft focus-within:ring-2 focus-within:ring-accent hover:bg-surface-hover"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
      </svg>
      <span aria-hidden="true">{i18n.locale.toUpperCase()}</span>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
      <select
        class="absolute inset-0 cursor-pointer opacity-0"
        aria-label={t('header.language')}
        title={t('header.language')}
        value={i18n.locale}
        onchange={(event) => i18n.setLocale(event.currentTarget.value as Locale)}
      >
        {#each Object.entries(LOCALES) as [code, { name }] (code)}
          <option value={code}>{name}</option>
        {/each}
      </select>
    </div>
  </div>
</header>
