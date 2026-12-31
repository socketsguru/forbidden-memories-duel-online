<script lang="ts">
  import { computeStats, getCard } from '@shared/catalog';
  import type { SanitizedMonsterSlot, Terrain } from '@shared/types';
  import CardEffect from './CardEffect.svelte';
  import StarIcon from './StarIcon.svelte';
  import TypeIcon from './TypeIcon.svelte';

  /** One line with everything the original showed under the hand: name, power, type and guardian stars. */
  let { cardId, terrain, monster }: { cardId: number; terrain: Terrain; monster: SanitizedMonsterSlot | null } = $props();

  const card = $derived(getCard(cardId));
  const stats = $derived(card.category === 'monster' ? computeStats(terrain, cardId, monster?.equipBonus, monster?.debuffPenalty) : null);
</script>

{#if stats}
  {card.name} · ⚔ {stats.atk} 🛡 {stats.def} <TypeIcon type={card.type} />
  {#each card.stars as star}<StarIcon {star} />{' '}{/each}
{:else}
  {card.name}: <CardEffect {cardId} />
{/if}
