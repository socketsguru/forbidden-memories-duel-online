<script lang="ts">
  import { computeStats, getCard } from '@shared/catalog';
  import type { Terrain } from '@shared/types';
  import CardEffect from './CardEffect.svelte';
  import StarIcon from './StarIcon.svelte';
  import TypeIcon from './TypeIcon.svelte';

  /** One line with everything the original showed under the hand: name, power, type and guardian stars. */
  let { cardId, terrain }: { cardId: number; terrain: Terrain } = $props();

  const card = $derived(getCard(cardId));
  const stats = $derived(card.category === 'monster' ? computeStats(terrain, cardId) : null);
</script>

{#if stats}
  {card.name} · ⚔ {stats.atk} 🛡 {stats.def} <TypeIcon type={card.type} />
  {#each card.stars as star}<StarIcon {star} />{' '}{/each}
{:else}
  {card.name}: <CardEffect {cardId} />
{/if}
