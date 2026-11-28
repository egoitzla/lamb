<script lang="ts">
  import { auth } from '../auth.svelte';
  import { t } from '../i18n/index.svelte';
  import type { LambSession } from '../types';

  let { session }: { session: LambSession } = $props();

  let open = $state(false);
  let root = $state<HTMLDivElement>();

  /** Up to two initials of the user's name, e.g. "Ane Goikoetxea" → "AG". */
  const initials = $derived(
    session.user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0] ?? '')
      .join('')
      .toUpperCase() || session.user.email[0]?.toUpperCase(),
  );

  /** Closes the menu on a click outside it. */
  function onpointerdown(event: PointerEvent) {
    if (open && root && !root.contains(event.target as Node)) open = false;
  }

  function onkeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape') open = false;
  }
</script>

<svelte:window {onpointerdown} {onkeydown} />

<div class="relative" bind:this={root}>
  <button
    class="flex size-10 items-center justify-center rounded-full bg-avatar-bg text-sm font-semibold text-avatar-fg"
    type="button"
    aria-label={t('home.account', { name: session.user.name })}
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    {initials}
  </button>

  {#if open}
    <div
      class="absolute top-12 right-0 z-10 flex w-58 flex-col rounded-[10px] border border-line bg-surface p-1.5 shadow-xl"
    >
      <div class="mb-1 border-b border-line px-2.5 pt-2 pb-2.5">
        <p class="truncate text-sm font-semibold text-fg">{session.user.name}</p>
        <p class="mt-0.5 truncate text-xs text-subtle">{session.user.email}</p>
      </div>
      <a
        class="flex h-10 items-center gap-2.5 rounded-md px-2.5 text-sm text-fg hover:bg-surface-hover"
        href={session.serverUrl}
        target="_blank"
        rel="noreferrer"
        onclick={() => (open = false)}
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
          <path d="M14 4h6v6" />
          <path d="M20 4l-9 9" />
          <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
        </svg>
        {t('home.openLamb')}
      </a>
      <button
        class="flex h-10 items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-fg hover:bg-surface-hover"
        type="button"
        onclick={() => {
          open = false;
          auth.logout();
        }}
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
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
          <path d="M10 17l-5-5 5-5" />
          <path d="M5 12h11" />
        </svg>
        {t('home.logout')}
      </button>
    </div>
  {/if}
</div>
