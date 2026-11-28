<script lang="ts">
  import { i18n, LOCALES, t, type Locale } from '../i18n/index.svelte';
</script>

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
