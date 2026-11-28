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

<div
  class={[
    'rounded-md p-3 text-sm',
    verdict?.status === 'teacher'
      ? 'bg-success-bg text-success-fg'
      : 'border border-line bg-surface text-fg-soft',
  ]}
  role="status"
>
  {#if verdict === null}
    {t('teacher.checking')}
  {:else if verdict.status === 'teacher'}
    {t('teacher.yes')}
  {:else if verdict.status === 'not-teacher'}
    {t('teacher.no')}
  {:else}
    {t(UNKNOWN_MESSAGES[verdict.reason])}
  {/if}
</div>
