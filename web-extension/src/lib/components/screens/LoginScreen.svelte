<script lang="ts">
  import illustration from '@/assets/lamb-illustration.png';
  import { auth } from '../../auth.svelte';
  import { t } from '../../i18n/index.svelte';
  import AppFooter from '../AppFooter.svelte';
  import BackButton from '../BackButton.svelte';
  import LanguagePicker from '../LanguagePicker.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  let { onback }: { onback: () => void } = $props();

  let serverUrl = $state(auth.serverUrl);
  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let submitting = $state(false);
  let error = $state<string | null>(null);

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    submitting = true;
    error = null;
    try {
      await auth.login(serverUrl, email, password);
    } catch (e) {
      error = e instanceof Error ? e.message : t('login.failed');
    } finally {
      submitting = false;
    }
  }

  const inputClass =
    'h-11 rounded-lg border border-line-strong bg-surface px-3 text-[15px] text-fg placeholder:text-subtle focus:border-accent focus:outline-none';
</script>

<ScreenHeader>
  {#snippet start()}
    <BackButton onclick={onback} />
  {/snippet}
  {#snippet end()}
    <ThemeToggle />
    <LanguagePicker />
  {/snippet}
</ScreenHeader>

<main class="flex grow flex-col items-center gap-6 px-8 pb-6">
  <div class="flex flex-col items-center gap-3 text-center">
    <img class="h-[106px] w-24 object-cover object-[50%_52%]" src={illustration} alt="" />
    <h1 class="text-[28px] leading-tight font-bold tracking-tight text-fg">{t('login.title')}</h1>
    <p class="text-[15px] leading-normal text-muted">{t('login.subtitle')}</p>
  </div>

  <form class="flex w-full flex-col gap-4" {onsubmit}>
    {#if auth.notice}
      <p
        class="flex items-start gap-2.5 rounded-lg bg-warning-bg px-3 py-2.5 text-[13px] leading-snug text-warning-fg"
        role="status"
      >
        <svg
          class="mt-px shrink-0"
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
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v6" />
          <path d="M12 16.5v.5" />
        </svg>
        <span>{auth.notice}</span>
      </p>
    {/if}

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-medium text-fg-soft" for="login-server">{t('login.server')}</label>
      <input
        id="login-server"
        class={inputClass}
        type="url"
        required
        placeholder="https://lamb.example.org"
        aria-describedby="login-server-hint"
        bind:value={serverUrl}
      />
      <span id="login-server-hint" class="text-xs text-subtle">{t('login.serverHint')}</span>
    </div>

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-medium text-fg-soft" for="login-email">{t('login.email')}</label>
      <input
        id="login-email"
        class={inputClass}
        type="email"
        required
        autocomplete="username"
        placeholder={t('login.emailPlaceholder')}
        bind:value={email}
      />
    </div>

    <div class="flex flex-col gap-1.5">
      <label class="text-sm font-medium text-fg-soft" for="login-password">
        {t('login.password')}
      </label>
      <div
        class="flex h-11 items-center rounded-lg border border-line-strong bg-surface focus-within:border-accent"
      >
        <input
          id="login-password"
          class="h-full min-w-0 grow rounded-lg bg-transparent px-3 text-[15px] text-fg focus:outline-none"
          type={showPassword ? 'text' : 'password'}
          required
          autocomplete="current-password"
          bind:value={password}
        />
        <button
          class="flex h-full w-11 items-center justify-center text-subtle hover:text-fg-soft"
          type="button"
          aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
          title={showPassword ? t('login.hidePassword') : t('login.showPassword')}
          onclick={() => (showPassword = !showPassword)}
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
            {#if showPassword}
              <path d="M3 3l18 18" />
              <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1" />
              <path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
              <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            {:else}
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            {/if}
          </svg>
        </button>
      </div>
    </div>

    {#if error}
      <p
        class="flex items-start gap-2.5 rounded-lg bg-danger-bg px-3 py-2.5 text-[13px] leading-snug text-danger-fg"
        role="alert"
      >
        <svg
          class="mt-px shrink-0"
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
          <circle cx="12" cy="12" r="9" />
          <path d="M15 9l-6 6" />
          <path d="M9 9l6 6" />
        </svg>
        <span>{error}</span>
      </p>
    {/if}

    <button
      class="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[15px] font-semibold text-white shadow-sm hover:bg-accent-hover disabled:opacity-60"
      type="submit"
      disabled={submitting}
    >
      {#if submitting}
        <svg
          class="animate-spin"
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
        {t('login.submitting')}
      {:else}
        {t('login.submit')}
      {/if}
    </button>
  </form>
</main>

<AppFooter />
