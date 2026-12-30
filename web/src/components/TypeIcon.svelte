<script lang="ts">
  import { typeName } from '../lib/game-data';
  import { TYPE_ICONS } from '../lib/media';

  let { type }: { type: string } = $props();
</script>

<img src={TYPE_ICONS[type]} alt={typeName(type)} draggable="false" />

<style>
  img {
    display: inline-block;
    width: 1.25em;
    height: 1.25em;
    vertical-align: -0.28em;
    filter: drop-shadow(0 0.04em 0.06em rgba(0, 0, 0, 0.9));
  }
</style>
