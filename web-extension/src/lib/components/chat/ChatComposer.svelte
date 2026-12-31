<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../../i18n/index.svelte';

  /** The message box. While a reply is being written, its button stops it. */
  let {
    replying,
    onsend,
    onstop,
  }: { replying: boolean; onsend: (question: string) => void; onstop: () => void } = $props();

  let text = $state('');
  let field = $state<HTMLTextAreaElement>();

  const ready = $derived(text.trim() !== '');

  onMount(() => field?.focus());

  function send() {
    if (!ready || replying) return;
    onsend(text);
    text = '';
    field?.focus();
  }

  function onkeydown(event: KeyboardEvent) {
    // Enter also ends a composition (accents, other scripts): that one does not send.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    send();
  }

  const buttonClass =
    'flex size-10 items-center justify-center rounded-[10px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent';
</script>

<form
  class="flex flex-col rounded-[14px] border border-field-line bg-surface focus-within:border-accent focus-within:outline-3 focus-within:outline-accent/25"
  onsubmit={(event) => {
    event.preventDefault();
    send();
  }}
>
  <textarea
    class="field-sizing-content max-h-40 min-h-[38px] w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-[15px] leading-snug text-fg outline-none placeholder:text-subtle"
    rows="1"
    aria-label={t('chat.placeholder')}
    placeholder={t('chat.placeholder')}
    bind:this={field}
    bind:value={text}
    {onkeydown}
  ></textarea>
  <div class="flex justify-end px-1.5 pt-1 pb-1.5">
    {#if replying}
      <button
        class={[buttonClass, 'bg-accent text-white hover:bg-accent-hover']}
        type="button"
        aria-label={t('chat.stop')}
        title={t('chat.stop')}
        onclick={onstop}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      </button>
    {:else}
      <button
        class={[
          buttonClass,
          ready
            ? 'bg-accent text-white hover:bg-accent-hover'
            : 'cursor-not-allowed border border-line bg-neutral-bg text-subtle',
        ]}
        type="submit"
        disabled={!ready}
        aria-label={t('chat.send')}
        title={t('chat.send')}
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
          <path d="M12 19V5" />
          <path d="M6 11l6-6 6 6" />
        </svg>
      </button>
    {/if}
  </div>
</form>
