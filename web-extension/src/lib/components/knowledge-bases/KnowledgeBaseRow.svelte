<script lang="ts">
  import { knowledgeBaseTitle } from '../../knowledge-bases/filter';
  import { hrefTo, paths } from '../../navigation/paths';
  import type { LambKnowledgeBase } from '../../types';
  import KnowledgeBaseMeta from './KnowledgeBaseMeta.svelte';

  /**
   * One knowledge base of the list. Its title is the description, which the teacher
   * wrote; the machine name LAMB stores goes under it, smaller.
   */
  let { kb, usageCount }: { kb: LambKnowledgeBase; usageCount: number | null } = $props();

  const title = $derived(knowledgeBaseTitle(kb));
  /** The name only adds something when the title is the description. */
  const showName = $derived(Boolean(kb.description?.trim()));
</script>

<a
  class="group flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left transition-colors hover:border-line-strong hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
  href={hrefTo(paths.knowledgeBase(kb.id))}
>
  <span class="flex min-w-0 grow flex-col gap-1.5">
    <span class="line-clamp-2 text-[15px] leading-snug font-semibold text-fg" {title}>{title}</span>
    {#if showName}
      <span class="truncate font-mono text-xs text-subtle" title={kb.name}>{kb.name}</span>
    {/if}
    <KnowledgeBaseMeta {kb} {usageCount} />
  </span>
  <svg
    class="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
</a>
