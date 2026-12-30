<script lang="ts">
  import { FIELD_SPELL_TO_TERRAIN } from '@shared/catalog';
  import { describeEffect } from '../lib/game-data';
  import TerrainTypes from './TerrainTypes.svelte';

  /** What a non-monster card does: terrains speak in symbols, the rest in one short line. */
  let { cardId }: { cardId: number } = $props();

  const terrain = $derived(FIELD_SPELL_TO_TERRAIN[cardId]);
</script>

{#if terrain}<TerrainTypes {terrain} />{:else}{describeEffect(cardId)}{/if}
