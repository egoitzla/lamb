<script lang="ts">
  import { knowledgeBaseSubtitle, knowledgeBaseTitle } from '../../knowledge-bases/filter';
  import { hrefTo, paths } from '../../navigation/paths';
  import type { LambKnowledgeBase } from '../../types';
  import KnowledgeBaseMeta from './KnowledgeBaseMeta.svelte';

  /**
   * One knowledge base of the list: its name and, under it, its description. On the old
   * KB server the name is a machine one, so they swap places.
   */
  let { kb, usageCount }: { kb: LambKnowledgeBase; usageCount: number | null } = $props();

  const title = $derived(knowledgeBaseTitle(kb));
  const subtitle = $derived(knowledgeBaseSubtitle(kb));
</script>

<a
  class="group flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left transition-colors hover:border-line-strong hover:bg-surface-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
  href={hrefTo(paths.knowledgeBase(kb.id))}
>
  <span class="flex min-w-0 grow flex-col gap-1.5">
    <span class="line-clamp-2 text-[15px] leading-snug font-semibold text-fg" {title}>{title}</span>
    {#if subtitle}
      <span
        class={['truncate text-subtle', kb.legacy ? 'font-mono text-xs' : 'text-[13px]']}
        title={subtitle}
      >
        {subtitle}
      </span>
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
