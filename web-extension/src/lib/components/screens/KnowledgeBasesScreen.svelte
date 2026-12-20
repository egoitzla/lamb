<script lang="ts">
  import { onMount } from 'svelte';
  import { knowledgeBasesWebUrl } from '../../api/knowledge-bases';
  import { i18n, t } from '../../i18n/index.svelte';
  import type { MessageKey } from '../../i18n/en';
  import {
    filterKnowledgeBases,
    hasActiveFilters,
    type OwnerFilter,
  } from '../../knowledge-bases/filter';
  import { paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import type { LambKnowledgeBase } from '../../types';
  import AccountMenu from '../AccountMenu.svelte';
  import BackButton from '../BackButton.svelte';
  import KnowledgeBaseRow from '../knowledge-bases/KnowledgeBaseRow.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  const context = getSessionContext();
  const session = $derived(context.session);
  /** Kept by the session, so the filters survive a visit to a knowledge base. */
  const list = context.knowledgeBases;

  // Asked again on every visit: the list may have changed in LAMB's web meanwhile.
  onMount(() => list.refresh(session));

  /** The user comes back to the panel, maybe after changing something in LAMB's web. */
  function onreturn() {
    if (document.visibilityState === 'visible') list.refreshIfStale(session);
  }

  const OWNER_OPTIONS: { value: OwnerFilter; label: MessageKey }[] = [
    { value: 'all', label: 'kb.filterAll' },
    { value: 'mine', label: 'kb.filterMine' },
    { value: 'shared', label: 'kb.filterShared' },
  ];

  let searchInput = $state<HTMLInputElement>();

  const shown = $derived(filterKnowledgeBases(list.items, list.filters, list.usage, i18n.locale));
  const total = $derived(list.items.length);
  const query = $derived(list.filters.query.trim());
  const filtersActive = $derived(hasActiveFilters(list.filters));
  /** The controls only make sense while loading or once there is something to filter. */
  const showControls = $derived(
    list.status === 'loading' || (list.status === 'ready' && total > 0),
  );

  const countLabel = $derived(
    shown.length < total
      ? t('kb.countFiltered', { shown: shown.length, total })
      : total === 1
        ? t('kb.countOne')
        : t('kb.count', { count: total }),
  );

  function usageCount(kb: LambKnowledgeBase): number | null {
    return list.usage ? (list.usage.get(kb.id)?.length ?? 0) : null;
  }

  function clearSearch() {
    list.filters.query = '';
    searchInput?.focus();
  }

  function clearAll() {
    list.resetFilters();
    searchInput?.focus();
  }

  function onsearchkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && list.filters.query) {
      event.preventDefault();
      clearSearch();
    }
  }
</script>

<svelte:window onfocus={onreturn} />
<svelte:document onvisibilitychange={onreturn} />

<div class="flex h-screen flex-col">
  <ScreenHeader>
    {#snippet start()}
      <BackButton to={paths.home} />
      <h1 class="truncate text-xl leading-tight font-bold text-fg">{t('kb.title')}</h1>
    {/snippet}
    {#snippet end()}
      <ThemeToggle />
      <AccountMenu {session} />
    {/snippet}
  </ScreenHeader>

  {#if showControls}
    <div class="flex flex-col gap-3 px-4 pb-1">
      <details class="group rounded-lg text-sm text-muted">
        <summary
          class="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg font-medium text-link hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
        >
          <svg
            class="shrink-0"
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
            <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" />
            <path d="M12 17.5v.5" />
          </svg>
          {t('kb.help')}
        </summary>
        <p class="pt-1 pb-2 leading-normal">{t('kb.helpText')}</p>
      </details>

      <div
        class="flex h-11 items-center gap-2 rounded-lg border border-field-line bg-surface pl-3 text-subtle focus-within:outline-3 focus-within:outline-offset-1 focus-within:outline-accent"
      >
        <svg
          class="shrink-0"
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
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          class="h-full min-w-0 grow bg-transparent text-[15px] text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:appearance-none"
          type="search"
          aria-label={t('kb.search')}
          placeholder={t('kb.searchPlaceholder')}
          autocomplete="off"
          bind:this={searchInput}
          bind:value={list.filters.query}
          onkeydown={onsearchkeydown}
        />
        {#if list.filters.query}
          <button
            class="flex size-11 shrink-0 items-center justify-center rounded-lg text-fg-soft hover:text-fg"
            type="button"
            aria-label={t('kb.clearSearch')}
            title={t('kb.clearSearch')}
            onclick={clearSearch}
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
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        {/if}
      </div>

      <div
        class="grid grid-cols-3 gap-1 rounded-[10px] bg-track p-1"
        role="group"
        aria-label={t('kb.ownerFilter')}
      >
        {#each OWNER_OPTIONS as option (option.value)}
          {@const pressed = list.filters.owner === option.value}
          <button
            class={[
              'h-10 truncate rounded-[7px] border px-2 text-[13px] transition-colors',
              pressed
                ? 'border-selected-line bg-segment font-bold text-fg shadow-xs'
                : 'border-transparent font-semibold text-muted hover:text-fg',
            ]}
            type="button"
            aria-pressed={pressed}
            onclick={() => (list.filters.owner = option.value)}
          >
            {t(option.label)}
          </button>
        {/each}
      </div>

      <!-- Without the user's assistants there is nothing to filter by. -->
      {#if list.status === 'loading' || list.usage}
        <label class="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-fg-soft">
          <input class="size-4 shrink-0" type="checkbox" bind:checked={list.filters.usedOnly} />
          {t('kb.usedOnly')}
        </label>
      {/if}
    </div>
  {/if}

  <div class="min-h-0 grow overflow-y-auto px-4 pt-2 pb-4">
    {#if list.status === 'idle' || list.status === 'loading'}
      <p class="sr-only" role="status">{t('kb.loading')}</p>
      <ul class="flex flex-col gap-2" aria-hidden="true">
        {#each [0, 1, 2, 3] as row (row)}
          <li
            class="flex flex-col gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3.5 motion-safe:animate-pulse"
          >
            <span class="h-3.5 w-4/5 rounded bg-neutral-bg"></span>
            <span class="h-3 w-2/5 rounded bg-neutral-bg"></span>
            <span class="h-3 w-1/3 rounded bg-neutral-bg"></span>
          </li>
        {/each}
      </ul>
    {:else if list.status === 'error'}
      <div class="flex flex-col items-center gap-3 px-4 py-10 text-center" role="alert">
        <svg
          class="text-danger-fg"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3l9.5 17h-19z" />
          <path d="M12 10v4.5" />
          <path d="M12 17.5v.5" />
        </svg>
        <p class="text-[15px] leading-snug font-semibold text-fg">{list.error}</p>
        <button
          class="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="button"
          onclick={() => list.load(session)}
        >
          {t('kb.retry')}
        </button>
      </div>
    {:else if total === 0}
      <div class="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <span
          class="flex size-14 items-center justify-center rounded-[14px] bg-brand-soft text-brand-tile-fg"
          aria-hidden="true"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <ellipse cx="12" cy="6" rx="7" ry="2.8" />
            <path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6" />
            <path d="M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6" />
          </svg>
        </span>
        <p class="text-[15px] font-semibold text-fg">{t('kb.firstTitle')}</p>
        <p class="max-w-[300px] text-sm leading-normal text-muted">{t('kb.firstText')}</p>
        <a
          class="flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          href={knowledgeBasesWebUrl(session.serverUrl)}
          target="_blank"
          rel="noreferrer"
        >
          {t('kb.createInLamb')}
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
            <path d="M14 4h6v6" />
            <path d="M20 4l-9 9" />
            <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
      </div>
    {:else}
      <p class="pb-2 text-xs text-subtle tabular-nums" role="status">{countLabel}</p>
      {#if shown.length > 0}
        <ul class="flex flex-col gap-2" aria-label={t('kb.title')}>
          {#each shown as kb (kb.id)}
            <li>
              <KnowledgeBaseRow {kb} usageCount={usageCount(kb)} />
            </li>
          {/each}
        </ul>
      {:else}
        <div class="flex flex-col items-center gap-3 px-4 py-10 text-center">
          <svg
            class="text-subtle"
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
            <path d="M8.5 11h5" />
          </svg>
          <p class="text-[15px] leading-snug font-semibold text-fg">
            {query ? t('kb.noMatchQuery', { query }) : t('kb.noMatchFilters')}
          </p>
          <button
            class="h-10 rounded-lg border border-line-strong bg-surface px-4 text-sm font-medium text-fg-soft hover:bg-surface-hover"
            type="button"
            onclick={query && !filtersActive ? clearSearch : clearAll}
          >
            {query
              ? filtersActive
                ? t('kb.clearSearchAndFilters')
                : t('kb.clearSearch')
              : t('kb.clearFilters')}
          </button>
        </div>
      {/if}
    {/if}
  </div>
</div>
