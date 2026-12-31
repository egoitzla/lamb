<script lang="ts">
  import type { ClassValue } from 'svelte/elements';

  /** `class` sets the size and the background, e.g. `size-9 bg-avatar-bg`. */
  let { class: className }: { class: ClassValue } = $props();
</script>

<span
  class={['flex shrink-0 items-center justify-center rounded-lg text-link', className]}
  aria-hidden="true"
>
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <rect x="4" y="8" width="16" height="11" rx="3" />
    <path d="M12 4v4" />
    <circle cx="9" cy="13.5" r="1" />
    <circle cx="15" cy="13.5" r="1" />
  </svg>
</span>
