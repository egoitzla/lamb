<script lang="ts">
  import { auth } from '../auth.svelte';
  import type { LambSession } from '../types';

  let { session }: { session: LambSession } = $props();
</script>

<div class="flex flex-col gap-3">
  <div>
    <p class="font-semibold text-fg">{session.user.name}</p>
    <p class="text-sm text-muted">{session.user.email}</p>
  </div>

  <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
    <dt class="text-subtle">Server</dt>
    <dd class="truncate text-fg">{session.serverUrl}</dd>
    <dt class="text-subtle">Type</dt>
    <dd class="text-fg">{session.user.user_type}</dd>
    {#if session.user.organization_role}
      <dt class="text-subtle">Org role</dt>
      <dd class="text-fg">{session.user.organization_role}</dd>
    {/if}
  </dl>

  <div class="flex gap-2">
    <a
      class="flex-1 rounded-md border border-line-strong px-3 py-2 text-center text-sm font-medium text-fg-soft hover:bg-surface-hover"
      href={session.serverUrl}
      target="_blank"
      rel="noreferrer"
    >
      Open LAMB
    </a>
    <button
      class="flex-1 rounded-md bg-fg px-3 py-2 text-sm font-semibold text-page hover:bg-fg-soft"
      type="button"
      onclick={() => auth.logout()}
    >
      Log out
    </button>
  </div>
</div>
