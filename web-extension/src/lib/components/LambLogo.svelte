<script lang="ts">
  import iconOnDark from '@/assets/lamb-icon-on-dark.png';
  import iconOnLight from '@/assets/lamb-icon-on-light.png';
  import { theme } from '../theme.svelte';

  /** `class` sets the size, e.g. `size-8`. */
  let { class: className = 'size-8', alt = 'LAMB' }: { class?: string; alt?: string } = $props();
</script>

<img class={className} src={theme.current === 'dark' ? iconOnDark : iconOnLight} {alt} />
