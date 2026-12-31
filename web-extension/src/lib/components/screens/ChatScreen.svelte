<script lang="ts">
  import { onMount } from 'svelte';
  import { assistantTitle, ragCollectionIds } from '../../api/assistants';
  import { t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import BackButton from '../BackButton.svelte';
  import AssistantPicker from '../chat/AssistantPicker.svelte';
  import ChatComposer from '../chat/ChatComposer.svelte';
  import ChatReply from '../chat/ChatReply.svelte';
  import LambLogo from '../LambLogo.svelte';

  /** The chat with one of the user's published assistants. */

  const context = getSessionContext();
  const session = $derived(context.session);
  const chat = context.chat;

  const name = $derived(chat.assistant ? assistantTitle(chat.assistant.name) : '');
  const last = $derived(chat.messages.length - 1);

  let scroller = $state<HTMLElement>();
  /** Whether to follow the reply as it grows: not once the user scrolls up to read. */
  let following = true;

  onMount(() => {
    chat.load(session);
  });

  $effect(() => {
    // Read so this runs again with each message and each piece of the reply.
    void chat.messages.at(-1)?.content;
    void chat.replying;
    void chat.error;
    if (following && scroller) scroller.scrollTop = scroller.scrollHeight;
  });

  function onscroll() {
    if (!scroller) return;
    following = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 40;
  }

  function send(question: string) {
    following = true;
    chat.send(session, question);
  }

  function retry() {
    following = true;
    chat.retry(session);
  }

  const buttonClass =
    'flex min-h-11 items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-fg hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-accent';
</script>

<div class="relative flex h-screen flex-col">
  <header class="flex shrink-0 items-center gap-1.5 px-4 py-3">
    <BackButton to={paths.home} />
    {#if chat.assistant}
      <h1 class="sr-only">{t('chat.title')}</h1>
      <AssistantPicker
        assistants={chat.assistants}
        current={chat.assistant}
        onpick={(assistant) => chat.pick(assistant)}
      />
      <button
        class="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-soft hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-subtle disabled:opacity-60"
        type="button"
        aria-label={t('chat.new')}
        title={t('chat.new')}
        disabled={chat.messages.length === 0}
        onclick={() => chat.startOver()}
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
          <path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
          <path d="M18.4 2.9a2 2 0 0 1 2.8 2.8L13 14l-4 1 1-4z" />
        </svg>
      </button>
    {:else}
      <h1 class="text-lg leading-tight font-bold tracking-tight text-fg">{t('chat.title')}</h1>
    {/if}
  </header>

  {#if chat.assistant}
    <main
      class="flex min-h-0 grow flex-col gap-5 overflow-y-auto px-4 pt-3 pb-4"
      bind:this={scroller}
      {onscroll}
    >
      {#if chat.messages.length === 0}
        <div class="flex grow flex-col items-center justify-center gap-2 text-center">
          <LambLogo class="mb-2 size-16" alt="" />
          <h2 class="text-2xl leading-tight font-bold tracking-tight text-fg">
            {t('chat.welcome')}
          </h2>
          <p class="max-w-[290px] text-sm leading-normal wrap-anywhere text-muted">
            {t('chat.ask', { name })}
            {#if ragCollectionIds(chat.assistant).length > 0}
              {t('chat.fromMaterials')}
            {/if}
          </p>
        </div>
      {:else}
        {#each chat.messages as message, index (index)}
          {#if message.role === 'user'}
            <p
              class="max-w-[85%] self-end rounded-2xl rounded-br-sm border border-brand-line bg-brand-soft px-3.5 py-2.5 text-sm leading-normal wrap-anywhere whitespace-pre-wrap text-fg"
            >
              <!-- On one line: the spaces around the text would show. -->
              <span class="sr-only">{t('chat.you')}</span>{message.content}</p>
          {:else}
            <ChatReply
              {message}
              {name}
              writing={chat.replying && index === last}
              onopen={ragCollectionIds(chat.assistant).length > 0
                ? (title, detail) => chat.openSource(session, title, detail)
                : undefined}
              onretry={!chat.replying && !chat.error && index === last ? retry : undefined}
            />
          {/if}
        {/each}

        {#if chat.error}
          <div
            class="flex flex-col items-start gap-2 rounded-lg bg-danger-bg px-3 py-2.5 text-[13px] leading-snug text-danger-fg"
            role="alert"
          >
            {chat.error}
            <button
              class="font-semibold underline underline-offset-2 focus-visible:outline-3 focus-visible:outline-accent"
              type="button"
              onclick={retry}
            >
              {t('chat.retry')}
            </button>
          </div>
        {/if}
      {/if}
    </main>

    <!-- Tells screen readers once, instead of each piece of the reply. -->
    <p class="sr-only" role="status">{chat.replying ? t('chat.thinking') : ''}</p>

    <div class="flex shrink-0 flex-col gap-2 px-4 pb-2.5">
      <ChatComposer replying={chat.replying} onsend={send} onstop={() => chat.stop()} />
      <p class="text-center text-xs text-subtle">{t('chat.disclaimer')}</p>
    </div>
  {:else}
    <main class="flex grow flex-col items-center justify-center gap-3 px-6 pb-16 text-center">
      {#if chat.status === 'loading'}
        <p class="text-sm text-muted" role="status">{t('chat.loading')}</p>
      {:else if chat.status === 'error'}
        <p class="text-sm text-danger-fg" role="alert">{chat.loadError}</p>
        <button class={buttonClass} type="button" onclick={() => chat.load(session)}>
          {t('chat.retry')}
        </button>
      {:else}
        <h2 class="text-lg font-bold tracking-tight text-fg">{t('chat.noneTitle')}</h2>
        <p class="max-w-[300px] text-sm leading-normal text-muted">{t('chat.noneText')}</p>
        <a
          class={[buttonClass, 'mt-1']}
          href={`${session.serverUrl}/assistants`}
          target="_blank"
          rel="noreferrer"
        >
          {t('home.openLamb')}
        </a>
      {/if}
    </main>
  {/if}
</div>
