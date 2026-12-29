<script lang="ts">
  import { onMount } from 'svelte';
  import { replace } from 'svelte-spa-router';
  import { formatCountdown, formatSize } from '../../format';
  import { i18n, t } from '../../i18n/index.svelte';
  import { AddMaterials, canAdd, type MaterialItem } from '../../ingestion/add-materials.svelte';
  import { knowledgeBaseTitle } from '../../knowledge-bases/filter';
  import { paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import { failureMessage } from '../../sources/failure-message';
  import { watchActivePage } from '../../teacher';
  import AccountMenu from '../AccountMenu.svelte';
  import BackButton from '../BackButton.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  /**
   * Adds materials of the Moodle course in the active tab to one of the user's
   * knowledge bases: pick them, then follow how each one is sent.
   */
  let { params }: { params: { id: string } } = $props();

  const context = getSessionContext();
  const session = $derived(context.session);
  const list = context.knowledgeBases;

  // The screen is keyed by the knowledge base in the router, so the id does not change.
  // svelte-ignore state_referenced_locally
  const materials = new AddMaterials(context.session, params.id);

  const kb = $derived(list.items.find((item) => item.id === params.id));
  /** Why nothing can be added to it; null if it can. */
  const closed = $derived(
    kb?.legacy ? t('kb.legacyHelp') : kb && !kb.is_owner ? t('add.ownerOnly') : null,
  );
  const backTo = $derived(paths.knowledgeBase(params.id));

  onMount(() => {
    list.ensureLoaded(context.session);
    materials.load();
    // Another course in the tab: show its materials, unless they are being added.
    const stopWatching = watchActivePage(() => materials.load());
    return () => {
      stopWatching();
      materials.dispose();
    };
  });

  const addable = $derived(materials.items.filter(canAdd));
  const pickedCount = $derived(materials.selected.length);
  const allPicked = $derived(addable.length > 0 && pickedCount === addable.length);
  const sent = $derived(materials.sent);
  const finished = $derived(
    sent.filter((item) => item.upload.status === 'added' || item.upload.status === 'failed')
      .length,
  );
  const failedCount = $derived(sent.filter((item) => item.upload.status === 'failed').length);
  const choosing = $derived(materials.phase === 'choosing');

  const pause = $derived(materials.pause);
  const pauseText = $derived.by(() => {
    if (!pause) return '';
    if (!pause.long) return t('add.limitShort');
    const time = new Intl.DateTimeFormat(i18n.locale, { timeStyle: 'short' }).format(pause.until);
    return t('add.limitLong', { time });
  });

  type FileFamily = 'document' | 'slides' | 'sheet';
  const FAMILIES: Record<string, FileFamily> = {
    pptx: 'slides',
    xlsx: 'sheet',
    xls: 'sheet',
    csv: 'sheet',
  };

  function family(item: MaterialItem): FileFamily {
    const file = item.detection?.status === 'detected' ? item.detection.file : null;
    return (file && FAMILIES[file.extension]) || 'document';
  }

  /** What it is (`PDF · 2.4 MB`, `DOCX · Google document`), or why it cannot be added. */
  function describe(item: MaterialItem): { text: string; tone: 'muted' | 'danger' } {
    const { detection, importable } = item;
    if (!detection) return { text: t('add.detecting'), tone: 'muted' };
    if (detection.status === 'failed') {
      return { text: failureMessage(detection.reason, detection.kind), tone: 'danger' };
    }
    if (detection.status === 'unsupported') {
      if (detection.reason === 'module-type') return { text: t('add.unsupportedModule'), tone: 'muted' };
      const { target, file } = detection;
      if (target?.type === 'link' && !file) return { text: t('source.unsupportedLink'), tone: 'muted' };
      const ext = file?.extension ?? (target?.type === 'file' ? target.extension : '');
      return {
        text: ext ? `${t('add.unsupportedFile')} · .${ext}` : t('add.unsupportedFile'),
        tone: 'muted',
      };
    }
    const { kind, target, file } = detection;
    const parts: string[] = [];
    if (file?.extension) parts.push(file.extension.toUpperCase());
    // Files of Moodle are the usual case: only say where the others are.
    if (target.type === 'link') parts.push(t(`resources.kind.${kind}`));
    if (target.type === 'file' && target.size !== null) {
      parts.push(formatSize(target.size, i18n.locale));
    }
    if (importable === false) parts.push(t('add.noPlugin'));
    return { text: parts.join(' · '), tone: 'muted' };
  }

  function failureText(item: MaterialItem): string {
    const { upload, detection } = item;
    if (upload.status !== 'failed') return '';
    if (!upload.reason) return upload.message ?? '';
    return failureMessage(upload.reason, detection?.status === 'detected' ? detection.kind : null);
  }
</script>

{#snippet fileIcon(kind: FileFamily)}
  <svg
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
    {#if kind === 'slides'}
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M12 16v4M8 20h8M7 12l3-3 2 2 4-4" />
    {:else if kind === 'sheet'}
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <path d="M4 10h16M4 15h16M10 10v10" />
    {:else}
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    {/if}
  </svg>
{/snippet}

{#snippet spinner(size: number)}
  <svg
    class="shrink-0 motion-safe:animate-spin"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <path d="M21 12a9 9 0 1 1-6.2-8.6" />
  </svg>
{/snippet}

<div class="flex h-screen flex-col">
  <ScreenHeader>
    {#snippet start()}
      <BackButton to={backTo} />
      <h1 class="truncate text-xl leading-tight font-bold text-fg">{t('add.title')}</h1>
    {/snippet}
    {#snippet end()}
      <ThemeToggle />
      <AccountMenu {session} />
    {/snippet}
  </ScreenHeader>

  <main class="flex min-h-0 grow flex-col gap-4 overflow-y-auto px-4 pb-4">
    <div class="flex flex-col gap-1">
      {#if kb}
        <p class="truncate text-sm font-semibold text-fg-soft">
          {t('add.to', { name: knowledgeBaseTitle(kb) })}
        </p>
      {/if}
      {#if !closed}
        <p class="text-sm leading-normal text-muted">{t('add.intro')}</p>
      {/if}
    </div>

    {#if closed}
      <p class="text-sm text-muted" role="alert">{closed}</p>
    {:else if materials.status === 'loading'}
      <p class="text-sm text-muted" role="status">{t('add.loading')}</p>
    {:else if materials.status === 'not-a-course'}
      <p class="text-sm text-muted" role="status">{t('add.notACourse')}</p>
    {:else if materials.status === 'page-unreadable'}
      <p class="text-sm text-danger-fg" role="alert">{t('add.pageUnreadable')}</p>
    {:else if materials.status === 'error'}
      <div class="flex flex-col items-start gap-3" role="alert">
        <p class="text-sm text-danger-fg">{materials.error}</p>
        <button
          class="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="button"
          onclick={() => materials.load()}
        >
          {t('kb.retry')}
        </button>
      </div>
    {:else if materials.items.length === 0}
      <p class="text-sm text-muted" role="status">{t('add.empty')}</p>
    {:else}
      {#if choosing && addable.length > 1}
        <button
          class="-my-1 self-start rounded-lg px-1 py-1.5 text-sm font-semibold text-link hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="button"
          onclick={() => materials.selectAll(!allPicked)}
        >
          {allPicked ? t('add.selectNone') : t('add.selectAll')}
        </button>
      {/if}

      <ul class="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface">
        {#each materials.items as item (item.module.cmid)}
          {@const usable = canAdd(item)}
          {@const description = describe(item)}
          {@const upload = item.upload}
          {@const inputId = `material-${item.module.cmid}`}
          <li class={['flex items-start gap-3 px-3.5 py-3', !usable && 'bg-disabled-bg']}>
            {#if choosing}
              <input
                id={inputId}
                class="mt-2.5 size-4 shrink-0 disabled:cursor-not-allowed"
                type="checkbox"
                checked={item.selected}
                disabled={!usable}
                onchange={() => materials.toggle(item)}
              />
            {/if}
            <span
              class={[
                'flex size-9 shrink-0 items-center justify-center rounded-lg',
                usable ? 'bg-neutral-bg text-fg-soft' : 'bg-transparent text-subtle',
              ]}
            >
              {@render fileIcon(family(item))}
            </span>
            <span class="flex min-w-0 grow flex-col gap-0.5">
              <label
                for={choosing ? inputId : undefined}
                class={[
                  'line-clamp-2 text-[15px] leading-snug font-semibold',
                  usable ? 'text-fg' : 'text-fg-soft',
                  choosing && usable && 'cursor-pointer',
                ]}
              >
                {item.module.name}
              </label>
              <span class="flex flex-wrap items-center gap-x-1.5 text-xs">
                <span class={description.tone === 'danger' ? 'text-danger-fg' : 'text-subtle'}>
                  {description.text}
                </span>
                {#if upload.status === 'waiting'}
                  <span class="text-subtle">· {t('add.waiting')}</span>
                {:else if upload.status === 'uploading'}
                  <span class="flex items-center gap-1 font-semibold text-link">
                    · {@render spinner(12)}
                    {t('add.uploading')}
                  </span>
                {:else if upload.status === 'added'}
                  <span class="font-semibold text-success-fg">· ✓ {t('add.added')}</span>
                {:else if item.alreadyIn && usable}
                  <span class="text-warning-fg">· {t('add.alreadyIn')}</span>
                {/if}
              </span>
              {#if upload.status === 'failed'}
                <span class="flex items-start justify-between gap-3 pt-1">
                  <span class="text-xs leading-snug text-danger-fg" role="alert">
                    {failureText(item)}
                  </span>
                  {#if materials.phase === 'done'}
                    <button
                      class="h-9 shrink-0 rounded-lg border border-line-strong bg-surface px-3 text-sm font-semibold text-fg hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      type="button"
                      onclick={() => materials.retry(item)}
                    >
                      {t('add.retry')}
                    </button>
                  {/if}
                </span>
              {/if}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
  </main>

  {#if materials.status === 'ready' && materials.items.length > 0 && !closed}
    <footer class="flex flex-col gap-2.5 border-t border-line px-4 pt-3 pb-4">
      {#if choosing}
        <p class="text-center text-xs text-subtle" role="status">
          {pickedCount === 0 ? t('add.pickHint') : ''}
        </p>
        <button
          class="h-11 rounded-lg bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-subtle"
          type="button"
          disabled={pickedCount === 0}
          onclick={() => materials.add()}
        >
          {pickedCount === 1 ? t('add.submitOne') : t('add.submit', { count: pickedCount })}
        </button>
      {:else}
        <div
          class="h-1.5 overflow-hidden rounded-full bg-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={sent.length}
          aria-valuenow={finished}
          aria-label={t('add.progress', { done: finished, total: sent.length })}
        >
          <div
            class="h-full rounded-full bg-accent transition-[width]"
            style:width="{sent.length ? (finished / sent.length) * 100 : 0}%"
          ></div>
        </div>
        {#if pause}
          <!-- Constant while it lasts, so screen readers say it once; the countdown is apart. -->
          <p class="text-center text-sm leading-snug text-warning-fg" role="status">
            {pauseText}
          </p>
          <p class="text-center text-sm font-semibold text-fg tabular-nums">
            {t('add.resumesIn', { time: formatCountdown(pause.secondsLeft) })}
          </p>
          <button
            class="h-11 rounded-lg border border-line-strong bg-surface text-[15px] font-semibold text-fg hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="button"
            onclick={() => materials.stopWaiting()}
          >
            {t('add.stopWaiting')}
          </button>
        {:else if materials.phase === 'adding'}
          <p class="text-center text-xs text-subtle tabular-nums" role="status">
            {t('add.progress', { done: finished, total: sent.length })}
          </p>
          <button
            class="flex h-11 cursor-wait items-center justify-center gap-2 rounded-lg bg-accent text-[15px] font-semibold text-white opacity-90"
            type="button"
            disabled
          >
            {@render spinner(16)}
            {t('add.adding')}
          </button>
        {:else}
          <p
            class={[
              'text-center text-sm leading-snug',
              failedCount ? 'text-danger-fg' : 'text-success-fg',
            ]}
            role="status"
          >
            {failedCount
              ? t('add.doneSome', { failed: failedCount, total: sent.length })
              : t('add.doneAll')}
          </p>
          {#if failedCount > 1}
            <button
              class="h-11 rounded-lg border border-line-strong bg-surface text-[15px] font-semibold text-fg hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
              type="button"
              onclick={() => materials.retryFailed()}
            >
              {t('add.retryAll', { count: failedCount })}
            </button>
          {/if}
          <button
            class="h-11 rounded-lg bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            type="button"
            onclick={() => replace(backTo)}
          >
            {t('add.backToKb')}
          </button>
        {/if}
      {/if}
    </footer>
  {/if}
</div>
