<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import AccountMenu from '../AccountMenu.svelte';
  import BackButton from '../BackButton.svelte';
  import KnowledgeBaseDetail from '../knowledge-bases/KnowledgeBaseDetail.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  /**
   * The route of one knowledge base. The address only carries its id: the knowledge
   * base itself comes from the session's list, loaded here if the screen is opened directly.
   */
  let { params }: { params: { id: string } } = $props();

  const context = getSessionContext();
  const list = context.knowledgeBases;

  const id = $derived(params.id);
  const kb = $derived(list.items.find((item) => item.id === id));
  const assistants = $derived(list.usage ? (list.usage.get(id) ?? []) : null);

  onMount(() => list.ensureLoaded(context.session));
</script>

{#if kb}
  {#key kb.id}
    <KnowledgeBaseDetail session={context.session} {kb} {assistants} />
  {/key}
{:else}
  <div class="flex h-screen flex-col">
    <ScreenHeader>
      {#snippet start()}
        <BackButton to={paths.knowledgeBases} />
      {/snippet}
      {#snippet end()}
        <ThemeToggle />
        <AccountMenu session={context.session} />
      {/snippet}
    </ScreenHeader>
    <main class="flex grow flex-col items-start gap-3 px-4">
      {#if list.status === 'error'}
        <p class="text-sm text-danger-fg" role="alert">{list.error}</p>
        <button
          class="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
          type="button"
          onclick={() => list.load(context.session)}
        >
          {t('kb.retry')}
        </button>
      {:else if list.status === 'ready'}
        <p class="text-sm text-muted" role="alert">{t('kb.notFound')}</p>
      {:else}
        <p class="text-sm text-muted" role="status">{t('app.loading')}</p>
      {/if}
    </main>
  </div>
{/if}
