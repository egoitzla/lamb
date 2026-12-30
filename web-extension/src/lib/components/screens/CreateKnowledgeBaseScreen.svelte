<script lang="ts">
  import { onMount } from 'svelte';
  import { replace } from 'svelte-spa-router';
  import { SessionExpiredError } from '../../api/errors';
  import { createKnowledgeBase } from '../../api/knowledge-bases';
  import { auth } from '../../auth.svelte';
  import { t } from '../../i18n/index.svelte';
  import { paths } from '../../navigation/paths';
  import { getSessionContext } from '../../session/context';
  import AccountMenu from '../AccountMenu.svelte';
  import BackButton from '../BackButton.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  /** Creates a knowledge base and goes on to adding materials to it. */

  /** The same as in LAMB's web. */
  const NAME_MAX_LENGTH = 50;

  const context = getSessionContext();
  const session = $derived(context.session);

  let name = $state('');
  let description = $state('');
  let submitting = $state(false);
  let error = $state<string | null>(null);

  let nameInput = $state<HTMLInputElement>();
  /** Set when the screen is left, so an answer still on its way does not move the user. */
  let left = false;

  const ready = $derived(name.trim() !== '');

  onMount(() => {
    nameInput?.focus();
    return () => {
      left = true;
    };
  });

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!ready || submitting) return;
    submitting = true;
    error = null;
    try {
      const { serverUrl, token } = session;
      const kb = await createKnowledgeBase(serverUrl, token, {
        name: name.trim(),
        description: description.trim(),
      });
      context.knowledgeBases.addCreated(session, kb);
      // Replaced, so going back in the history does not offer to create it again.
      if (!left) await replace(paths.addMaterials(kb.id));
    } catch (reason) {
      if (reason instanceof SessionExpiredError) {
        await auth.logout(reason.message);
        return;
      }
      error = reason instanceof Error ? reason.message : String(reason);
    } finally {
      submitting = false;
    }
  }

  const fieldClass =
    'rounded-lg border border-field-line bg-surface px-3 text-[15px] text-fg placeholder:text-subtle focus:border-accent focus:outline-3 focus:outline-accent/25 disabled:border-line disabled:bg-disabled-bg disabled:text-muted';
</script>

<form class="flex h-screen flex-col" {onsubmit}>
  <ScreenHeader>
    {#snippet start()}
      <BackButton to={paths.knowledgeBases} />
      <h1 class="text-lg leading-tight font-bold tracking-tight text-fg">{t('kb.new')}</h1>
    {/snippet}
    {#snippet end()}
      <ThemeToggle />
      <AccountMenu {session} />
    {/snippet}
  </ScreenHeader>

  <main class="flex min-h-0 grow flex-col gap-6 overflow-y-auto px-4 pt-4 pb-4">
    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-semibold text-fg-soft" for="kb-name">{t('create.name')}</label>
      <input
        id="kb-name"
        class={['h-11', fieldClass]}
        type="text"
        required
        maxlength={NAME_MAX_LENGTH}
        autocomplete="off"
        placeholder={t('create.namePlaceholder')}
        disabled={submitting}
        bind:this={nameInput}
        bind:value={name}
      />
    </div>

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-semibold text-fg-soft" for="kb-description">
        {t('create.description')}
      </label>
      <textarea
        id="kb-description"
        class={['resize-none py-2.5 leading-snug', fieldClass]}
        rows="3"
        aria-describedby="kb-description-hint"
        disabled={submitting}
        bind:value={description}
      ></textarea>
      <span id="kb-description-hint" class="text-xs text-subtle">
        {t('create.descriptionHint')}
      </span>
    </div>

    {#if error}
      <p
        class="rounded-lg bg-danger-bg px-3 py-2.5 text-[13px] leading-snug text-danger-fg"
        role="alert"
      >
        {error}
      </p>
    {/if}
  </main>

  <footer class="flex flex-col gap-2.5 border-t border-line px-4 pt-3 pb-4">
    <p class="text-center text-xs text-subtle">{t('create.next')}</p>
    <button
      class={[
        'flex h-12 items-center justify-center gap-2 rounded-lg text-[15px] font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent',
        ready
          ? 'bg-accent text-white shadow-xs hover:bg-accent-hover'
          : 'cursor-not-allowed border border-line bg-neutral-bg text-subtle',
        submitting && 'cursor-wait opacity-90',
      ]}
      type="submit"
      disabled={!ready || submitting}
    >
      {#if submitting}
        <svg
          class="shrink-0 motion-safe:animate-spin"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M12 3a9 9 0 1 0 9 9" />
        </svg>
        {t('create.submitting')}
      {:else}
        {t('create.submit')}
      {/if}
    </button>
  </footer>
</form>
