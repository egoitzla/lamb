<script lang="ts">
  import { tick } from 'svelte';
  import { assistantTitle } from '../../api/assistants';
  import { t } from '../../i18n/index.svelte';
  import type { LambAssistant } from '../../types';
  import AssistantIcon from './AssistantIcon.svelte';

  /** The assistant of the chat, and the list to change it. */
  let {
    assistants,
    current,
    onpick,
  }: {
    assistants: LambAssistant[];
    current: LambAssistant;
    onpick: (assistant: LambAssistant) => void;
  } = $props();

  let open = $state(false);
  let query = $state('');
  let root = $state<HTMLDivElement>();
  let trigger = $state<HTMLButtonElement>();
  let search = $state<HTMLInputElement>();

  /** Ignoring case and accents: "programacion" finds "Programación". */
  const plain = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();

  const matches = $derived(
    assistants.filter(({ name, description }) =>
      plain(`${assistantTitle(name)} ${description ?? ''}`).includes(plain(query.trim())),
    ),
  );

  async function toggle() {
    open = !open;
    if (!open) return;
    query = '';
    await tick();
    search?.focus();
  }

  function pick(assistant: LambAssistant) {
    open = false;
    trigger?.focus();
    onpick(assistant);
  }

  function onpointerdown(event: PointerEvent) {
    if (open && root && !root.contains(event.target as Node)) open = false;
  }

  function onkeydown(event: KeyboardEvent) {
    if (!open || event.key !== 'Escape') return;
    open = false;
    trigger?.focus();
  }

  /** Closes it when the keyboard moves on to something else. */
  function onfocusout(event: FocusEvent) {
    if (event.relatedTarget && !root?.contains(event.relatedTarget as Node)) open = false;
  }
</script>

<svelte:window {onpointerdown} {onkeydown} />

<div class="min-w-0 grow" bind:this={root} {onfocusout}>
  <button
    class={[
      'flex h-11 w-full items-center gap-1.5 rounded-[10px] border bg-surface pr-2 pl-1.5 text-left text-subtle hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-accent/25',
      open ? 'border-accent outline-3 outline-accent/25' : 'border-line',
    ]}
    type="button"
    aria-expanded={open}
    aria-label={t('chat.changeAssistant', { name: assistantTitle(current.name) })}
    bind:this={trigger}
    onclick={toggle}
  >
    <AssistantIcon class="size-7 bg-avatar-bg" />
    <span class="min-w-0 grow truncate text-sm font-semibold tracking-tight text-fg">
      {assistantTitle(current.name)}
    </span>
    <svg
      class={['shrink-0', open && 'rotate-180']}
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
      <path d="M6 9l6 6 6-6" />
    </svg>
  </button>

  {#if open}
    <div
      class="absolute inset-x-4 top-[66px] z-10 flex max-h-[min(420px,calc(100vh-90px))] flex-col overflow-hidden rounded-[14px] border border-line-strong bg-surface shadow-xl"
    >
      <label
        class="mx-2.5 mt-2.5 mb-1.5 flex h-11 shrink-0 items-center gap-2 rounded-lg border border-field-line px-3 text-subtle focus-within:border-accent focus-within:outline-3 focus-within:outline-accent/25"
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
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4 4" />
        </svg>
        <input
          class="min-w-0 grow bg-transparent text-sm text-fg outline-none placeholder:text-subtle"
          type="text"
          autocomplete="off"
          aria-label={t('chat.searchAssistant')}
          placeholder={t('chat.searchAssistant')}
          bind:this={search}
          bind:value={query}
        />
      </label>

      {#if matches.length > 0}
        <ul class="min-h-0 divide-y divide-line overflow-y-auto">
          {#each matches as assistant (assistant.id)}
            {@const selected = assistant.id === current.id}
            <li>
              <button
                class={[
                  'flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent',
                  selected ? 'bg-brand-soft' : 'hover:bg-surface-hover',
                ]}
                type="button"
                aria-current={selected ? 'true' : undefined}
                onclick={() => pick(assistant)}
              >
                <AssistantIcon class={['size-9', selected ? 'bg-brand-tile' : 'bg-avatar-bg']} />
                <span class="flex min-w-0 grow flex-col gap-0.5">
                  <span class="text-sm leading-tight font-semibold wrap-anywhere text-fg">
                    {assistantTitle(assistant.name)}
                  </span>
                  {#if assistant.description}
                    <span class="line-clamp-2 text-[13px] leading-snug text-muted">
                      {assistant.description}
                    </span>
                  {/if}
                </span>
                {#if selected}
                  <svg
                    class="shrink-0 text-link"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                {/if}
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="px-4 pt-2 pb-4 text-center text-sm text-muted" role="status">
          {t('chat.noMatch', { query: query.trim() })}
        </p>
      {/if}
    </div>
  {/if}
</div>
