<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { LambSession } from '../../types';
  import AccountMenu from '../AccountMenu.svelte';
  import AppFooter from '../AppFooter.svelte';
  import LambLogo from '../LambLogo.svelte';
  import ScreenHeader from '../ScreenHeader.svelte';
  import TeacherCheck from '../TeacherCheck.svelte';
  import ThemeToggle from '../ThemeToggle.svelte';

  let { session }: { session: LambSession } = $props();

  const firstName = $derived(session.user.name.trim().split(/\s+/)[0] || session.user.email);
</script>

<ScreenHeader>
  {#snippet start()}
    <LambLogo class="size-8" alt="" />
    <span class="text-base font-bold text-fg">LAMB</span>
  {/snippet}
  {#snippet end()}
    <ThemeToggle />
    <AccountMenu {session} />
  {/snippet}
</ScreenHeader>

<main class="flex grow flex-col items-center justify-center gap-4 px-6 pb-12 text-center">
  <h1 class="text-[30px] leading-tight font-bold tracking-tight text-fg">
    {t('home.greeting', { name: firstName })}
  </h1>
  <TeacherCheck />
</main>

<AppFooter />
