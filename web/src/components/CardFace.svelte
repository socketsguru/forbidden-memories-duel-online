<script lang="ts">
  import { computeStats, getCard } from '@shared/catalog';
  import type { Terrain } from '@shared/types';
  import CardEffect from './CardEffect.svelte';
  import CardView from './CardView.svelte';
  import StarIcon from './StarIcon.svelte';
  import TypeIcon from './TypeIcon.svelte';

  /** A card of my hand. As in the original, its text box says in big letters what matters to play it. */
  let { cardId, terrain }: { cardId: number; terrain: Terrain } = $props();

  const card = $derived(getCard(cardId));
  const stats = $derived(card.category === 'monster' ? computeStats(terrain, cardId) : null);
</script>

<div class="face">
  <CardView {cardId} size="large" />
  <div class="box" class:spell={!stats} class:trap={card.category === 'trap'}>
    {#if stats}
      <span class="kind"><TypeIcon type={card.type} /><span class="stars">{#each card.stars as star}<StarIcon {star} />{/each}</span></span>
      <span class="power" class:up={stats.delta > 0} class:down={stats.delta < 0}>
        <span><small>ATK</small>{stats.atk}</span><span><small>DEF</small>{stats.def}</span>
      </span>
    {:else}
      <p><CardEffect {cardId} /></p>
    {/if}
  </div>
</div>

<style>
  .face {
    position: relative;
    height: 100%;
    container-type: inline-size;
  }
  /* Right over the text box printed on the card */
  .box {
    position: absolute;
    inset: 74.6% 6.4% 4.6%;
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    padding: 0 2cqw;
    background: #f1e4cf;
    box-shadow: inset 0 0 0 0.5cqw #b98d5a;
    color: #22150b;
    pointer-events: none;
  }
  .spell {
    background: #dff0e8;
    box-shadow: inset 0 0 0 0.5cqw #4d9c86;
  }
  .trap {
    background: #f3dfee;
    box-shadow: inset 0 0 0 0.5cqw #a8558f;
  }
  .kind,
  .power {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .kind {
    font-size: 8.5cqw;
  }
  .stars {
    display: flex;
    gap: 1.6cqw;
    padding: 0.4cqw 2.4cqw;
    border-radius: 99px;
    background: #2a1c12;
    font-size: 0.8em;
  }
  .power {
    font-size: 11.6cqw;
    font-weight: 900;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  small {
    margin-right: 0.5cqw;
    font-size: 4.2cqw;
    letter-spacing: 0;
    opacity: 0.7;
  }
  /* In the fan of a phone only the left side of a card is always in sight: its numbers go there */
  @media ((orientation: landscape) and (max-height: 500px)), ((max-width: 640px) and (orientation: portrait)) {
    .box:not(.spell) {
      flex-direction: row-reverse;
      align-items: center;
      justify-content: space-between;
    }
    .kind {
      flex-direction: column;
      gap: 1cqw;
    }
    .power {
      flex-direction: column;
      align-items: flex-start;
      font-size: 13cqw;
      line-height: 0.95;
    }
  }
  .up {
    color: #0b7a3e;
  }
  .down {
    color: #c0142f;
  }
  p {
    margin: 0;
    font-size: 7.4cqw;
    font-weight: 700;
    line-height: 1.12;
    text-align: center;
  }
</style>
