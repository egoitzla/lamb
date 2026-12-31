<script lang="ts">
  import { on } from 'svelte/events';
  import { renderReply } from '../../chat/markdown';
  import type { CitedSource } from '../../chat/sources';
  import type { ChatMessage } from '../../chat/state.svelte';
  import { t } from '../../i18n/index.svelte';
  import LambLogo from '../LambLogo.svelte';

  /** A reply of the assistant. */
  let {
    message,
    name,
    writing = false,
    onretry,
    onopen,
  }: {
    message: ChatMessage;
    /** Of the assistant. */
    name: string;
    /** Whether it is still being written. */
    writing?: boolean;
    /** Asks for another reply; without it, there is no such button. */
    onretry?: () => void;
    /**
     * Opens a cited document, and resolves to why it could not; without it, only those
     * with a link can be opened.
     */
    onopen?: (source: CitedSource) => Promise<string | null>;
  } = $props();

  const html = $derived(renderReply(message.content, t('chat.sources'), { writing, openable: !!onopen }));

  let openError = $state<string | null>(null);

  /** The labels of the sources are part of the HTML, so their clicks are taken here. */
  async function onclick(event: Event) {
    const label = (event.target as Element).closest<HTMLElement>('.source[data-title]');
    if (!label || !onopen) return;
    // One with a link too: it is only used if the document is not found.
    event.preventDefault();
    if (label.ariaBusy) return;
    openError = null;
    label.ariaBusy = 'true';
    try {
      const { title, detail = null } = label.dataset;
      openError = await onopen({ title: title!, detail, url: label.getAttribute('href') });
    } finally {
      label.ariaBusy = null;
    }
  }

  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => () => clearTimeout(timer));

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
    } catch {
      // The button simply does not turn into a tick.
      return;
    }
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 2000);
  }

  const actionClass =
    'flex size-8 items-center justify-center rounded-lg hover:bg-surface-hover hover:text-fg-soft focus-visible:outline-3 focus-visible:outline-accent';
</script>

<article class="flex flex-col gap-2.5 text-sm leading-relaxed text-fg" aria-busy={writing}>
  <h2 class="flex items-center gap-2 text-[13px] font-semibold text-fg-soft">
    <LambLogo class="size-5.5" alt="" />
    <span class="min-w-0 truncate">{name}</span>
  </h2>

  {#if message.content}
    <div
      class={['markdown', writing && 'writing']}
      {@attach (element) => on(element, 'click', onclick)}
    >
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by renderReply -->
      {@html html}
    </div>
  {:else if writing}
    <p class="flex items-center gap-1 text-[13px] text-subtle">
      <span class="motion-safe:animate-pulse">{t('chat.thinking')}</span>
    </p>
  {/if}

  {#if openError}
    <p class="text-[13px] text-danger-fg" role="alert">{openError}</p>
  {/if}

  {#if message.stopped}
    <p class="text-[13px] text-subtle">{t('chat.stopped')}</p>
  {/if}

  {#if !writing && (message.content || onretry)}
    <div class="-ml-2 flex text-subtle">
      {#if message.content}
        <button
          class={actionClass}
          type="button"
          aria-label={copied ? t('chat.copied') : t('chat.copy')}
          title={copied ? t('chat.copied') : t('chat.copy')}
          onclick={copy}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            {#if copied}
              <path d="M5 12l5 5 9-10" />
            {:else}
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15H4V5a1 1 0 0 1 1-1h10v1" />
            {/if}
          </svg>
        </button>
      {/if}
      {#if onretry}
        <button
          class={actionClass}
          type="button"
          aria-label={t('chat.repeat')}
          title={t('chat.repeat')}
          onclick={onretry}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M20 11a8 8 0 1 0-2 6" />
            <path d="M20 5v6h-6" />
          </svg>
        </button>
      {/if}
    </div>
  {/if}
</article>

<style>
  /* The HTML comes from the reply, so its elements are styled from here. */
  .markdown {
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-wrap: anywhere;
  }
  .markdown :global(:is(h1, h2, h3, h4, h5, h6)) {
    margin-top: 4px;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.35;
  }
  .markdown :global(strong) {
    font-weight: 600;
  }
  .markdown :global(:is(ul, ol)) {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-left: 20px;
  }
  .markdown :global(ul) {
    list-style: disc;
  }
  .markdown :global(ol) {
    list-style: decimal;
  }
  .markdown :global(li > :is(ul, ol)) {
    margin-top: 4px;
  }
  .markdown :global(a[href]:not(.source)) {
    color: var(--color-link);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .markdown :global(:is(code, pre)) {
    font-family: ui-monospace, Menlo, monospace;
    font-size: 13px;
  }
  .markdown :global(:not(pre) > code) {
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--color-neutral-bg);
  }
  .markdown :global(pre) {
    overflow-x: auto;
    padding: 12px 14px;
    border: 1px solid var(--color-line);
    border-radius: 10px;
    background: var(--color-disabled-bg);
    overflow-wrap: normal;
  }
  .markdown :global(blockquote) {
    padding-left: 12px;
    border-left: 3px solid var(--color-line-strong);
    color: var(--color-muted);
  }
  .markdown :global(hr) {
    border-color: var(--color-line);
  }
  .markdown :global(table) {
    display: block;
    overflow-x: auto;
    border-collapse: collapse;
    font-size: 13px;
    overflow-wrap: normal;
  }
  .markdown :global(:is(th, td)) {
    padding: 6px 10px;
    border: 1px solid var(--color-line);
    text-align: left;
    vertical-align: top;
  }
  .markdown :global(th) {
    background: var(--color-disabled-bg);
    font-weight: 600;
  }
  .markdown :global(.sources) {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 6px;
    max-width: 100%;
    vertical-align: middle;
  }
  /* On a line of its own, a little apart from the text above. */
  .markdown :global(br + .sources) {
    margin-top: 6px;
  }
  .markdown :global(.summary) {
    display: flex;
    align-items: center;
  }
  .markdown :global(.summary-title) {
    color: var(--color-subtle);
    font-size: 12px;
    font-weight: 500;
  }
  .markdown :global(.source) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--color-line);
    border-radius: 999px;
    color: var(--color-muted);
    font-size: 12px;
    font-weight: 500;
    text-decoration: none;
    white-space: nowrap;
  }
  .markdown :global(:is(a, button).source) {
    color: var(--color-link);
    cursor: pointer;
  }
  .markdown :global(.source[aria-busy]) {
    cursor: progress;
    opacity: 0.6;
  }
  .markdown :global(:is(a, button).source:focus-visible) {
    outline: 3px solid var(--color-accent);
  }
  .markdown :global(:is(a, button).source:hover) {
    background: var(--color-surface-hover);
  }
  .markdown :global(.source svg) {
    flex-shrink: 0;
  }
  .markdown :global(.source-title) {
    overflow: hidden;
    min-width: 0;
    text-overflow: ellipsis;
  }
  .markdown :global(.source-detail) {
    overflow: hidden;
    flex-shrink: 0;
    max-width: 50%;
    color: var(--color-subtle);
    text-overflow: ellipsis;
  }
  /* The cursor, after the last words written. */
  .writing > :global(:last-child:not(pre, ul, ol, table, hr))::after,
  .writing > :global(:is(ul, ol):last-child > li:last-child)::after {
    content: '';
    display: inline-block;
    width: 8px;
    height: 15px;
    margin-left: 3px;
    border-radius: 2px;
    background: var(--color-accent);
    vertical-align: -2px;
  }
</style>
