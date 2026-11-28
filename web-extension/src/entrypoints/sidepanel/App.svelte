<script lang="ts">
  import { auth } from '@/lib/auth.svelte';
  import AppHeader from '@/lib/components/AppHeader.svelte';
  import AssistantList from '@/lib/components/AssistantList.svelte';
  import TeacherCheck from '@/lib/components/TeacherCheck.svelte';
  import LoginForm from '@/lib/components/LoginForm.svelte';
  import UserCard from '@/lib/components/UserCard.svelte';
  import { t } from '@/lib/i18n/index.svelte';

  auth.init();
</script>

<main class="flex min-h-screen flex-col gap-4 p-4 font-sans">
  <AppHeader />

  {#if auth.status === 'loading'}
    <p class="text-sm text-subtle">{t('app.loading')}</p>
  {:else if auth.session}
    <UserCard session={auth.session} />
    <TeacherCheck />
    <AssistantList session={auth.session} />
  {:else}
    <LoginForm />
  {/if}
</main>
