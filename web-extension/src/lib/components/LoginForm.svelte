<script lang="ts">
  import { auth } from '../auth.svelte';
  import { t } from '../i18n/index.svelte';

  let serverUrl = $state(auth.serverUrl);
  let email = $state('');
  let password = $state('');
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
</script>

<form class="flex flex-col gap-3" {onsubmit}>
  {#if auth.notice}
    <p class="rounded-md bg-warning-bg px-3 py-2 text-sm text-warning-fg">{auth.notice}</p>
  {/if}

  <label class="flex flex-col gap-1 text-sm font-medium text-fg-soft">
    {t('login.server')}
    <input
      class="rounded-md border border-line-strong bg-surface px-3 py-2 font-normal text-fg focus:border-accent focus:outline-none"
      type="url"
      required
      placeholder="https://lamb.example.org"
      bind:value={serverUrl}
    />
  </label>

  <label class="flex flex-col gap-1 text-sm font-medium text-fg-soft">
    {t('login.email')}
    <input
      class="rounded-md border border-line-strong bg-surface px-3 py-2 font-normal text-fg focus:border-accent focus:outline-none"
      type="email"
      required
      autocomplete="username"
      bind:value={email}
    />
  </label>

  <label class="flex flex-col gap-1 text-sm font-medium text-fg-soft">
    {t('login.password')}
    <input
      class="rounded-md border border-line-strong bg-surface px-3 py-2 font-normal text-fg focus:border-accent focus:outline-none"
      type="password"
      required
      autocomplete="current-password"
      bind:value={password}
    />
  </label>

  {#if error}
    <p class="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg" role="alert">{error}</p>
  {/if}

  <button
    class="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
    type="submit"
    disabled={submitting}
  >
    {submitting ? t('login.submitting') : t('login.submit')}
  </button>
</form>
