<script lang="ts">
  import { auth } from '@/lib/auth.svelte';
  import HomeScreen from '@/lib/components/screens/HomeScreen.svelte';
  import KnowledgeBaseScreen from '@/lib/components/screens/KnowledgeBaseScreen.svelte';
  import KnowledgeBasesScreen from '@/lib/components/screens/KnowledgeBasesScreen.svelte';
  import LoginScreen from '@/lib/components/screens/LoginScreen.svelte';
  import RoleScreen from '@/lib/components/screens/RoleScreen.svelte';
  import WelcomeScreen from '@/lib/components/screens/WelcomeScreen.svelte';
  import { t } from '@/lib/i18n/index.svelte';
  import { KnowledgeBasesState } from '@/lib/knowledge-bases/state.svelte';
  import { roleItem } from '@/lib/storage';
  import type { LambKnowledgeBase, LambSession } from '@/lib/types';

  /** Screens of a logged-out user: welcome → role → login. */
  type LoggedOutScreen = 'welcome' | 'role' | 'login';

  /** Screens of a logged-in user: home → knowledge bases → one knowledge base. */
  type LoggedInScreen =
    | { name: 'home' }
    | { name: 'knowledge-bases' }
    | { name: 'knowledge-base'; kb: LambKnowledgeBase };

  /** Null until the stored role is read. */
  let screen = $state<LoggedOutScreen | null>(null);

  /** Each login (a new token) starts at home, with a fresh knowledge base list. */
  const sessionToken = $derived(auth.session?.token);

  let view = $derived.by<LoggedInScreen>(() => {
    void sessionToken;
    return { name: 'home' };
  });

  /** The knowledge base list, kept during the session so its filters survive navigation. */
  const knowledgeBases = $derived.by(() => {
    void sessionToken;
    return new KnowledgeBasesState();
  });

  auth.init();
  // The role is asked only once: after that, start at the login screen.
  roleItem.getValue().then((role) => (screen = role === 'teacher' ? 'login' : 'welcome'));

  async function chooseTeacher() {
    await roleItem.setValue('teacher');
    screen = 'login';
  }

  function openKnowledgeBases(session: LambSession) {
    knowledgeBases.ensureLoaded(session);
    view = { name: 'knowledge-bases' };
  }
</script>

<div class="flex min-h-screen flex-col font-sans">
  {#if auth.status === 'loading' || screen === null}
    <p class="m-auto text-sm text-subtle">{t('app.loading')}</p>
  {:else if auth.session}
    {@const session = auth.session}
    {#if view.name === 'knowledge-bases'}
      <KnowledgeBasesScreen
        {session}
        list={knowledgeBases}
        onback={() => (view = { name: 'home' })}
        onopen={(kb) => (view = { name: 'knowledge-base', kb })}
      />
    {:else if view.name === 'knowledge-base'}
      <KnowledgeBaseScreen
        {session}
        kb={view.kb}
        assistants={knowledgeBases.usage ? (knowledgeBases.usage.get(view.kb.id) ?? []) : null}
        onback={() => (view = { name: 'knowledge-bases' })}
      />
    {:else}
      <HomeScreen {session} onknowledgebases={() => openKnowledgeBases(session)} />
    {/if}
  {:else if screen === 'welcome'}
    <WelcomeScreen onstart={() => (screen = 'role')} />
  {:else if screen === 'role'}
    <RoleScreen onback={() => (screen = 'welcome')} onteacher={chooseTeacher} />
  {:else}
    <LoginScreen onback={() => (screen = 'role')} />
  {/if}
</div>
