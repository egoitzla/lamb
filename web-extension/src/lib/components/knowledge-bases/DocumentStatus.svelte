<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { LambDocumentStatus } from '../../types';

  /** How far a document is, with an icon so it is not told by the color alone. */
  let { status }: { status: LambDocumentStatus } = $props();

  type Look = { icon: 'spinner' | 'clock' | 'check' | 'alert'; color: string };
  const LOOKS: Record<LambDocumentStatus, Look> = {
    importing: { icon: 'spinner', color: 'text-warning-fg' },
    pending: { icon: 'clock', color: 'text-warning-fg' },
    processing: { icon: 'spinner', color: 'text-warning-fg' },
    ready: { icon: 'check', color: 'text-success-fg' },
    failed: { icon: 'alert', color: 'text-danger-fg' },
    withdrawn: { icon: 'alert', color: 'text-danger-fg' },
  };
  const look = $derived(LOOKS[status]);
</script>

<span class={['flex items-center gap-1 font-medium', look.color]}>
  <svg
    class={['shrink-0', look.icon === 'spinner' && 'motion-safe:animate-spin']}
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if look.icon === 'spinner'}
      <path d="M21 12a9 9 0 1 1-6.2-8.6" />
    {:else if look.icon === 'clock'}
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    {:else if look.icon === 'check'}
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    {:else}
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5M12 16.5v.01" />
    {/if}
  </svg>
  {t(`kb.status.${status}`)}
</span>
