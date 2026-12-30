<script lang="ts">
  import { onMount } from 'svelte';
  import { assistantDisplayName } from '../../api/assistants';
  import { SessionExpiredError } from '../../api/errors';
  import { fetchKnowledgeBase, knowledgeBaseWebUrl } from '../../api/knowledge-bases';
  import { auth } from '../../auth.svelte';
  import { i18n, t } from '../../i18n/index.svelte';
  import { documentRows, isInProgress, type DocumentRow } from '../../knowledge-bases/documents';
  import { knowledgeBaseSubtitle, knowledgeBaseTitle } from '../../knowledge-bases/filter';
  import { hrefTo, paths } from '../../navigation/paths';
  import type { LambAssistant, LambKnowledgeBase, LambSession } from '../../types';
  import AccountMenu from '../AccountMenu.svelte';
  import BackButton from '../BackButton.svelte';
  import DocumentStatus from './DocumentStatus.svelte';
  import KnowledgeBaseMeta from './KnowledgeBaseMeta.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  /**
   * One knowledge base: who uses it and how far each of its documents is, and the way
   * to add materials of a Moodle course to it (only for its owner). Those on the
   * old KB server can only be read.
   */
  let {
    session,
    kb,
    assistants,
  }: {
    session: LambSession;
    kb: LambKnowledgeBase;
    /** The user's assistants that use it; null if they could not be read. */
    assistants: readonly LambAssistant[] | null;
  } = $props();

  let status = $state<'loading' | 'ready' | 'error'>('loading');
  let error = $state<string | null>(null);
  let documents = $state.raw<DocumentRow[]>([]);

  const title = $derived(knowledgeBaseTitle(kb));
  const subtitle = $derived(knowledgeBaseSubtitle(kb));
  const processing = $derived(documents.filter(isInProgress).length);
  const failed = $derived(documents.filter((document) => document.problem).length);
  const dateFormat = $derived(new Intl.DateTimeFormat(i18n.locale, { dateStyle: 'medium' }));

  /** How often the documents are asked again while LAMB is still preparing some. */
  const POLL_MS = 4000;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  /** Set when the screen is left, so an answer still on its way schedules nothing. */
  let left = false;

  /**
   * @param quiet Keep showing the current documents while asking again, and if the
   *   request fails: used to follow those in progress.
   */
  async function load(quiet = false) {
    clearTimeout(pollTimer);
    if (!quiet) {
      status = 'loading';
      error = null;
    }
    const { serverUrl, token } = session;
    try {
      documents = documentRows(await fetchKnowledgeBase(serverUrl, token, kb.id));
      status = 'ready';
    } catch (reason) {
      if (reason instanceof SessionExpiredError) {
        await auth.logout(reason.message);
        return;
      }
      if (!quiet) {
        error = reason instanceof Error ? reason.message : String(reason);
        status = 'error';
        return;
      }
    }
    // Also after a failed quiet request: the next one may work.
    if (processing > 0 && !left) pollTimer = setTimeout(() => load(true), POLL_MS);
  }

  onMount(() => {
    load();
    return () => {
      left = true;
      clearTimeout(pollTimer);
    };
  });
</script>

<div class="flex h-screen flex-col">
  <ScreenHeader>
    {#snippet start()}
      <BackButton to={paths.knowledgeBases} />
    {/snippet}
    {#snippet end()}
      <ThemeToggle />
      <AccountMenu {session} />
    {/snippet}
  </ScreenHeader>

  <main class="flex min-h-0 grow flex-col gap-6 overflow-y-auto px-4 pb-6">
    <div class="flex flex-col gap-2">
      <h1 class="text-xl leading-snug font-bold text-fg">{title}</h1>
      {#if subtitle}
        <p
          class={kb.legacy
            ? 'font-mono text-xs break-all text-subtle'
            : 'text-sm leading-normal wrap-break-word text-muted'}
        >
          {subtitle}
        </p>
      {/if}
      <KnowledgeBaseMeta {kb} usageCount={assistants?.length ?? null} />
    </div>

    <div class="flex flex-col gap-2">
      {#if kb.legacy}
        <p class="rounded-xl bg-neutral-bg px-3.5 py-3 text-sm leading-normal text-neutral-fg">
          {t('kb.legacyHelp')}
        </p>
      {:else if kb.is_owner}
        <a
          class="flex h-11 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          href={hrefTo(paths.addMaterials(kb.id))}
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
            <path d="M12 5v14M5 12h14" />
          </svg>
          {t('kb.addMaterials')}
        </a>
      {:else}
        <p class="text-sm text-muted">{t('add.ownerOnly')}</p>
      {/if}
      <a
        class="flex h-11 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface text-sm font-semibold text-fg hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        href={knowledgeBaseWebUrl(session.serverUrl, kb.id)}
        target="_blank"
        rel="noreferrer"
      >
        {t('kb.openInLamb')}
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

    <section class="flex flex-col gap-2" aria-labelledby="kb-used-by">
      <h2 id="kb-used-by" class="text-[15px] font-semibold text-fg">{t('kb.usedBy')}</h2>
      {#if assistants === null}
        <p class="text-sm text-muted">{t('kb.usageUnknown')}</p>
      {:else if assistants.length === 0}
        <p class="text-sm text-muted">{t('kb.notUsed')}</p>
      {:else}
        <ul class="flex flex-col gap-1.5">
          {#each assistants as assistant (assistant.id)}
            <li class="flex items-center gap-2 text-sm text-fg-soft">
              <svg
                class="shrink-0 text-success-fg"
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
                <rect x="4" y="8" width="16" height="11" rx="3" />
                <path d="M12 4v4" />
                <circle cx="9" cy="13.5" r="1" />
                <circle cx="15" cy="13.5" r="1" />
              </svg>
              <span class="truncate">{assistantDisplayName(assistant.name)}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="flex flex-col gap-2" aria-labelledby="kb-documents">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="kb-documents" class="text-[15px] font-semibold text-fg">{t('kb.documents')}</h2>
        {#if status === 'ready' && documents.length > 0}
          <span class="text-xs text-subtle tabular-nums">
            {documents.length === 1
              ? t('kb.documentCountOne')
              : t('kb.documentCount', { count: documents.length })}
          </span>
        {/if}
      </div>

      {#if status === 'loading'}
        <p class="sr-only" role="status">{t('app.loading')}</p>
        <ul class="flex flex-col gap-2" aria-hidden="true">
          {#each [0, 1, 2] as row (row)}
            <li class="flex flex-col gap-2 py-1.5 motion-safe:animate-pulse">
              <span class="h-3.5 w-3/4 rounded bg-neutral-bg"></span>
              <span class="h-3 w-1/4 rounded bg-neutral-bg"></span>
            </li>
          {/each}
        </ul>
      {:else if status === 'error'}
        <div class="flex flex-col items-start gap-3" role="alert">
          <p class="text-sm text-danger-fg">{error}</p>
          <button
            class="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="button"
            onclick={() => load()}
          >
            {t('kb.retry')}
          </button>
        </div>
      {:else}
        {#if processing > 0 || failed > 0}
          <p class="flex flex-wrap gap-2 text-xs font-medium">
            {#if processing > 0}
              <span class="rounded-full bg-warning-bg px-2 py-0.5 text-warning-fg">
                {t('kb.processing', { count: processing })}
              </span>
            {/if}
            {#if failed > 0}
              <span class="rounded-full bg-danger-bg px-2 py-0.5 text-danger-fg">
                {t('kb.failed', { count: failed })}
              </span>
            {/if}
          </p>
        {/if}
        {#if documents.length === 0}
          <p class="text-sm text-muted">{t('kb.noDocuments')}</p>
        {:else}
          <ul class="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
            {#each documents as document (document.id)}
              <li class="flex items-start gap-3 px-3.5 py-2.5">
                <svg
                  class="mt-0.5 shrink-0 text-subtle"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                  <path d="M14 3v5h5" />
                </svg>
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="truncate text-sm text-fg" title={document.title}>
                    {document.title}
                  </span>
                  <span class="flex flex-wrap items-center gap-x-2 text-xs text-subtle">
                    {#if document.status}
                      <DocumentStatus status={document.status} />
                    {/if}
                    {#if document.addedAt !== null}
                      <span>{t('kb.addedOn', { date: dateFormat.format(document.addedAt) })}</span>
                    {/if}
                  </span>
                  {#if document.problem}
                    <span class="text-xs leading-snug text-danger-fg">{t(document.problem)}</span>
                  {/if}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
    </section>
  </main>
</div>
