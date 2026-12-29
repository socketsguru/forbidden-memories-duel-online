<script lang="ts">
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';

  /** A number that climbs in plain sight, like the power of an equipped monster. */
  let { from, to, delay = 0 }: { from: number; to: number; delay?: number } = $props();

  const value = new Tween(from, { duration: 800, easing: cubicOut });
  $effect(() => {
    void value.set(to, { delay });
  });
</script>

{Math.round(value.current)}
