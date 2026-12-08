<script lang="ts">
  import { auth } from '@/lib/auth.svelte';
  import PublicArea from '@/lib/components/navigation/PublicArea.svelte';
  import SessionArea from '@/lib/components/navigation/SessionArea.svelte';
  import { t } from '@/lib/i18n/index.svelte';

  auth.init();
</script>

<!--
  The login state picks the area; inside it, svelte-spa-router picks the screen
  from the URL hash. Logging in or out swaps the area, and each area sends an
  address it does not know to its own start.
-->
<div class="flex min-h-screen flex-col font-sans">
  {#if auth.status === 'loading'}
    <p class="m-auto text-sm text-subtle">{t('app.loading')}</p>
  {:else if auth.session}
    {#key auth.session.token}
      <SessionArea session={auth.session} />
    {/key}
  {:else}
    <PublicArea />
  {/if}
</div>
