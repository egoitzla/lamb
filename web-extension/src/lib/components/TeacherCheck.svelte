<script lang="ts">
  import { onMount } from 'svelte';
  import type { MessageKey } from '../i18n/en';
  import { t } from '../i18n/index.svelte';
  import {
    checkActiveTab,
    watchActivePage,
    type TeacherVerdict,
    type UnknownReason,
  } from '../teacher';

  /** Shown when the check cannot tell. */
  const UNKNOWN_MESSAGES: Record<UnknownReason, MessageKey> = {
    'not-a-course': 'teacher.notACourse',
    'page-unreadable': 'teacher.pageUnreadable',
    'edit-mode-off': 'teacher.editModeOff',
    'no-edit-switch': 'teacher.noEditSwitch',
    'check-failed': 'teacher.checkFailed',
    'no-strategy': 'teacher.checkFailed',
  };

  let verdict = $state.raw<TeacherVerdict | null>(null);
  let lastCheck = 0;

  async function check() {
    const id = ++lastCheck;
    const result = await checkActiveTab();
    // The page changed again while checking: a newer check has the answer.
    if (id !== lastCheck) return;
    verdict = result;
    console.log('[LAMB] Teacher check:', result);
  }

  onMount(() => {
    check();
    return watchActivePage(check);
  });
</script>

<!-- The design's pill: green when the user is a teacher, grey otherwise. -->
<p
  class={[
    'flex items-center gap-2 rounded-2xl px-3.5 py-2 text-left text-sm font-medium',
    verdict?.status === 'teacher'
      ? 'bg-success-bg text-success-fg'
      : 'bg-neutral-bg text-neutral-fg',
  ]}
  role="status"
>
  {#if verdict?.status === 'teacher'}
    <svg
      class="shrink-0"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  {:else if verdict}
    <svg
      class="shrink-0"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 7.5v.5" />
    </svg>
  {/if}
  <span>
    {#if verdict === null}
      {t('teacher.checking')}
    {:else if verdict.status === 'teacher'}
      {t('teacher.yes')}
    {:else if verdict.status === 'not-teacher'}
      {t('teacher.no')}
    {:else}
      {t(UNKNOWN_MESSAGES[verdict.reason])}
    {/if}
  </span>
</p>
