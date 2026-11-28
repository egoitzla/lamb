<script lang="ts">
  import { assistantDisplayName, fetchAssistants } from '../api/assistants';
  import { SessionExpiredError } from '../api/errors';
  import { auth } from '../auth.svelte';
  import { t } from '../i18n/index.svelte';
  import type { LambAssistant, LambSession } from '../types';

  let { session }: { session: LambSession } = $props();

  let assistants = $state.raw<LambAssistant[]>([]);
  let total = $state(0);
  let loading = $state(true);
  let error = $state<string | null>(null);

  const hasMore = $derived(assistants.length < total);

  /** Loads the next page, or the first one when `reset` is set. */
  async function load(reset = false) {
    loading = true;
    error = null;
    try {
      const offset = reset ? 0 : assistants.length;
      const page = await fetchAssistants(session.serverUrl, session.token, offset);
      assistants = reset ? page.assistants : [...assistants, ...page.assistants];
      total = page.total_count;
    } catch (e) {
      if (e instanceof SessionExpiredError) {
        await auth.logout(e.message);
        return;
      }
      error = e instanceof Error ? e.message : t('assistants.loadFailed');
    } finally {
      loading = false;
    }
  }

  load(true);
</script>

<section class="flex flex-col gap-2">
  <div class="flex items-center justify-between">
    <h2 class="text-sm font-semibold text-fg">
      {t('assistants.title')}
      {#if total > 0}<span class="font-normal text-subtle">({total})</span>{/if}
    </h2>
    <button
      class="text-xs text-link hover:underline disabled:opacity-50"
      type="button"
      disabled={loading}
      onclick={() => load(true)}
    >
      {t('assistants.refresh')}
    </button>
  </div>

  {#if error}
    <p class="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg" role="alert">{error}</p>
  {/if}

  {#if assistants.length > 0}
    <ul class="flex flex-col gap-2">
      {#each assistants as assistant (assistant.id)}
        <li>
          <a
            class="flex flex-col gap-1 rounded-md border border-line px-3 py-2 hover:bg-surface-hover"
            href="{session.serverUrl}/assistants?view=detail&id={assistant.id}"
            target="_blank"
            rel="noreferrer"
          >
            <span class="flex items-center justify-between gap-2">
              <span class="truncate text-sm font-medium text-fg">
                {assistantDisplayName(assistant.name)}
              </span>
              {#if assistant.published}
                <span class="shrink-0 rounded-full bg-success-bg px-2 py-0.5 text-xs text-success-fg">
                  {t('assistants.published')}
                </span>
              {:else}
                <span class="shrink-0 rounded-full bg-neutral-bg px-2 py-0.5 text-xs text-neutral-fg">
                  {t('assistants.draft')}
                </span>
              {/if}
            </span>
            {#if assistant.description}
              <span class="line-clamp-2 text-xs text-muted">{assistant.description}</span>
            {/if}
          </a>
        </li>
      {/each}
    </ul>
  {:else if !loading && !error}
    <p class="text-sm text-subtle">{t('assistants.empty')}</p>
  {/if}

  {#if loading}
    <p class="text-sm text-subtle">{t('assistants.loading')}</p>
  {:else if hasMore}
    <button
      class="rounded-md border border-line-strong px-3 py-2 text-sm font-medium text-fg-soft hover:bg-surface-hover"
      type="button"
      onclick={() => load()}
    >
      {t('assistants.loadMore')}
    </button>
  {/if}
</section>
