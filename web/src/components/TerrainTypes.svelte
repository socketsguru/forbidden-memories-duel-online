<script lang="ts">
  import { FIELD_RULES } from '@shared/catalog';
  import type { Terrain } from '@shared/types';
  import { describeTerrain } from '../lib/game-data';
  import TypeIcon from './TypeIcon.svelte';

  /** Whom a terrain helps and whom it punishes, in symbols alone. */
  let { terrain, stacked = false }: { terrain: Terrain; stacked?: boolean } = $props();

  const rule = $derived(FIELD_RULES[terrain]);
</script>

<span class="types" class:stacked role="img" aria-label={describeTerrain(terrain)}>
  <span class="helps"><i>▲</i>{#each rule.plus as type}<TypeIcon {type} />{/each}</span>
  {#if rule.minus.length > 0}
    <span class="hurts"><i>▼</i>{#each rule.minus as type}<TypeIcon {type} />{/each}</span>
  {/if}
</span>

<style>
  .types {
    display: inline-flex;
    gap: 0.7em;
  }
  .types > span {
    display: inline-flex;
    align-items: center;
    gap: 0.28em;
  }
  @media (min-width: 641px), (orientation: landscape) {
    .stacked,
    .stacked > span {
      flex-direction: column;
    }
  }
  .helps {
    color: var(--buff);
  }
  .hurts {
    color: var(--debuff);
  }
  i {
    font-size: 0.7em;
    font-style: normal;
    line-height: 1;
  }
</style>
