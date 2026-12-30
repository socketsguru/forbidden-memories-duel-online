<script lang="ts">
  import { starName } from '../lib/game-data';
  import { STAR_ICONS } from '../lib/media';

  let { star }: { star: string } = $props();
</script>

<img src={STAR_ICONS[star]} alt={starName(star)} draggable="false" />

<style>
  img {
    display: inline-block;
    width: 1.25em;
    height: 1.25em;
    vertical-align: -0.28em;
  }
</style>
