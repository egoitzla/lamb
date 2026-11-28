<script lang="ts">
  import { auth } from '@/lib/auth.svelte';
  import HomeScreen from '@/lib/components/screens/HomeScreen.svelte';
  import LoginScreen from '@/lib/components/screens/LoginScreen.svelte';
  import RoleScreen from '@/lib/components/screens/RoleScreen.svelte';
  import WelcomeScreen from '@/lib/components/screens/WelcomeScreen.svelte';
  import { t } from '@/lib/i18n/index.svelte';
  import { roleItem } from '@/lib/storage';

  /** Screens of a logged-out user: welcome → role → login. Logged in, it is always home. */
  type LoggedOutScreen = 'welcome' | 'role' | 'login';

  /** Null until the stored role is read. */
  let screen = $state<LoggedOutScreen | null>(null);

  auth.init();
  // The role is asked only once: after that, start at the login screen.
  roleItem.getValue().then((role) => (screen = role === 'teacher' ? 'login' : 'welcome'));

  async function chooseTeacher() {
    await roleItem.setValue('teacher');
    screen = 'login';
  }
</script>

<div class="flex min-h-screen flex-col font-sans">
  {#if auth.status === 'loading' || screen === null}
    <p class="m-auto text-sm text-subtle">{t('app.loading')}</p>
  {:else if auth.session}
    <HomeScreen session={auth.session} />
  {:else if screen === 'welcome'}
    <WelcomeScreen onstart={() => (screen = 'role')} />
  {:else if screen === 'role'}
    <RoleScreen onback={() => (screen = 'welcome')} onteacher={chooseTeacher} />
  {:else}
    <LoginScreen onback={() => (screen = 'role')} />
  {/if}
</div>
