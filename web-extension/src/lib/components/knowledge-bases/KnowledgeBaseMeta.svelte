<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { LambKnowledgeBase } from '../../types';

  /**
   * Who can see a knowledge base and whether the user's assistants use it. An own one
   * says who can see it; one shared with the user says whose it is, since it is
   * always visible to the organization. Those made before LAMB 1.0 are marked: they
   * can only be read.
   */
  let {
    kb,
    usageCount,
  }: {
    kb: LambKnowledgeBase;
    /** How many of the user's assistants use it; null if unknown. */
    usageCount: number | null;
  } = $props();
</script>

<span class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-subtle">
  {#if kb.is_owner}
    <span class="flex items-center gap-1">
      <svg
        class="shrink-0"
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
        {#if kb.is_shared}
          <!-- Open padlock. -->
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 7.5-1.9" />
        {:else}
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        {/if}
      </svg>
      {kb.is_shared ? t('kb.organization') : t('kb.onlyYou')}
    </span>
  {:else}
    <span class="flex min-w-0 items-center gap-1">
      <!-- A group of people: someone else's knowledge base. -->
      <svg
        class="shrink-0"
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
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
        <circle cx="17" cy="9" r="2.6" />
        <path d="M16.5 13.6c2.7.2 4.5 2.2 4.5 4.9" />
      </svg>
      <span class="truncate">
        {kb.shared_by ? t('kb.sharedBy', { name: kb.shared_by }) : t('kb.sharedWithYou')}
      </span>
    </span>
  {/if}

  {#if kb.legacy}
    <span class="rounded-full bg-neutral-bg px-2 py-0.5 font-medium text-neutral-fg">
      {t('kb.legacy')}
    </span>
  {/if}

  {#if usageCount}
    <span
      class="flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 font-medium text-success-fg"
    >
      <svg
        class="shrink-0"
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
        <rect x="4" y="8" width="16" height="11" rx="3" />
        <path d="M12 4v4" />
        <circle cx="9" cy="13.5" r="1" />
        <circle cx="15" cy="13.5" r="1" />
      </svg>
      {usageCount === 1 ? t('kb.usedInOne') : t('kb.usedIn', { count: usageCount })}
    </span>
  {/if}
</span>
