<script lang="ts">
  import { untrack } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { prefersReducedMotion, Tween } from 'svelte/motion';

  /** A number that climbs in plain sight, like the power of an equipped monster. */
  let { from, to, delay = 0 }: { from: number; to: number; delay?: number } = $props();

  const value = new Tween(untrack(() => from), { duration: 800, easing: cubicOut });
  $effect(() => {
    void value.set(to, prefersReducedMotion.current ? { duration: 0 } : { delay });
  });
</script>

{Math.round(value.current)}
