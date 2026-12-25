<script lang="ts">
  import { onMount } from 'svelte';
  import { formatSize as formatBytes } from '../../format';
  import type { MessageKey } from '../../i18n/en';
  import { i18n, t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import { CourseResources, type ResourceItem } from '../../sources/course-resources.svelte';
  import type { SourceKind } from '../../sources/registry';
  import type { FailureReason } from '../../sources/types';
  import { watchActivePage } from '../../teacher';
  import AccountMenu from '../AccountMenu.svelte';
  import BackButton from '../BackButton.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  /**
   * Test screen of the source detection: the activities of the Moodle course in
   * the active tab, what LAMB makes of each one, and a download to check it gets
   * the content. Nothing is sent to LAMB.
   */

  const context = getSessionContext();
  const session = $derived(context.session);

  const resources = new CourseResources();

  onMount(() => {
    resources.load();
    const stopWatching = watchActivePage(() => resources.load());
    return () => {
      stopWatching();
      resources.dispose();
    };
  });

  const KIND_LABELS: Record<SourceKind, MessageKey> = {
    'moodle-file': 'resources.kind.moodle-file',
    'google-docs': 'resources.kind.google-docs',
    dropbox: 'resources.kind.dropbox',
    onedrive: 'resources.kind.onedrive',
  };

  const FAILURE_MESSAGES: Record<FailureReason, MessageKey> = {
    'moodle-login': 'resources.failed.moodle-login',
    'not-found': 'resources.failed.not-found',
    network: 'resources.failed.network',
    'unexpected-response': 'resources.failed.unexpected-response',
    'link-unreadable': 'source.failed.link-unreadable',
    'google-not-public': 'source.failed.google-not-public',
    'google-not-found': 'source.failed.google-not-found',
    'google-network': 'source.failed.google-network',
    'google-unexpected-response': 'source.failed.google-unexpected-response',
    'dropbox-not-available': 'source.failed.dropbox-not-available',
    'dropbox-network': 'source.failed.dropbox-network',
    'dropbox-unexpected-response': 'source.failed.dropbox-unexpected-response',
    'onedrive-not-available': 'source.failed.onedrive-not-available',
    'onedrive-network': 'source.failed.onedrive-network',
    'onedrive-unexpected-response': 'source.failed.onedrive-unexpected-response',
  };

  /** `245 kB`, `1.2 MB`, in the interface language. */
  const formatSize = (bytes: number) => formatBytes(bytes, i18n.locale);

  /** Second line of an activity: what it is, or why it cannot be used. */
  function describe({ module, detection }: ResourceItem): string {
    if (!detection) return t('resources.detecting');
    if (detection.status === 'failed') return t(FAILURE_MESSAGES[detection.reason]);
    if (detection.status === 'unsupported') {
      if (detection.reason === 'module-type') {
        return `${t('resources.unsupportedModule')} · ${module.modname}`;
      }
      const { target, file } = detection;
      if (target?.type === 'link' && !file) return t('source.unsupportedLink');
      const ext = file?.extension ?? (target?.type === 'file' ? target.extension : '');
      return ext ? `${t('resources.unsupportedFile')} · .${ext}` : t('resources.unsupportedFile');
    }
    const { target, file } = detection;
    const parts = [t(KIND_LABELS[detection.kind])];
    if (file?.extension) parts.unshift(file.extension.toUpperCase());
    if (target.type === 'file' && target.size !== null) parts.push(formatSize(target.size));
    return parts.join(' · ');
  }
</script>

<div class="flex h-screen flex-col">
  <ScreenHeader>
    {#snippet start()}
      <BackButton to={paths.home} />
      <h1 class="truncate text-xl leading-tight font-bold text-fg">{t('resources.title')}</h1>
    {/snippet}
    {#snippet end()}
      <ThemeToggle />
      <AccountMenu {session} />
    {/snippet}
  </ScreenHeader>

  <main class="flex min-h-0 grow flex-col gap-4 overflow-y-auto px-4 pb-6">
    <p class="rounded-lg bg-warning-bg px-3.5 py-2.5 text-sm leading-normal text-warning-fg">
      {t('resources.intro')}
    </p>

    {#if resources.status === 'loading'}
      <p class="text-sm text-muted" role="status">{t('resources.loading')}</p>
    {:else if resources.status === 'not-a-course'}
      <p class="text-sm text-muted" role="status">{t('resources.notACourse')}</p>
    {:else if resources.status === 'page-unreadable'}
      <p class="text-sm text-danger-fg" role="alert">{t('resources.pageUnreadable')}</p>
    {:else if resources.items.length === 0}
      <p class="text-sm text-muted" role="status">{t('resources.empty')}</p>
    {:else}
      <ul class="flex flex-col gap-2">
        {#each resources.items as item (item.module.cmid)}
          {@const detected = item.detection?.status === 'detected'}
          {@const failed = item.detection?.status === 'failed'}
          <li
            class={[
              'flex flex-col gap-2 rounded-xl border px-3.5 py-3',
              detected ? 'border-line bg-surface' : 'border-dashed border-line bg-disabled-bg',
            ]}
          >
            <span class="flex min-w-0 flex-col gap-1">
              <span
                class={[
                  'line-clamp-2 text-[15px] leading-snug font-semibold',
                  detected ? 'text-fg' : 'text-fg-soft',
                ]}
              >
                {item.module.name}
              </span>
              <span
                class={['text-xs', failed ? 'text-danger-fg' : 'text-subtle']}
                role={failed ? 'alert' : undefined}
              >
                {describe(item)}
              </span>
            </span>

            {#if detected}
              {#if item.download.status === 'done'}
                <a
                  class="flex min-h-10 items-center gap-2 self-start rounded-lg px-1 text-sm font-semibold text-success-fg hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  href={item.download.href}
                  download={item.download.filename ?? undefined}
                  target={item.download.filename ? undefined : '_blank'}
                  rel="noreferrer"
                >
                  <svg
                    class="shrink-0"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                  <span class="truncate">
                    {item.download.filename
                      ? t('resources.save', { filename: item.download.filename })
                      : t('resources.openLink')}
                    {#if item.download.size !== null}
                      <span class="font-normal text-subtle">({formatSize(item.download.size)})</span>
                    {/if}
                  </span>
                </a>
              {:else}
                {#if item.download.status === 'failed'}
                  <p class="text-xs text-danger-fg" role="alert">
                    {t(FAILURE_MESSAGES[item.download.reason])}
                  </p>
                {/if}
                <button
                  class="h-10 self-start rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-semibold text-fg hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:text-subtle"
                  type="button"
                  disabled={item.download.status === 'loading'}
                  onclick={() => resources.download(item)}
                >
                  {#if item.download.status === 'loading'}
                    {t('resources.downloading')}
                  {:else if item.download.status === 'failed'}
                    {t('resources.retry')}
                  {:else}
                    {t('resources.tryDownload')}
                  {/if}
                </button>
              {/if}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </main>
</div>
