<script lang="ts">
  import type { DeckSummary } from '@shared/types';
  import { t } from '../lib/i18n';
  import { RIVAL_LADDER } from '@shared/decks';
  import { isBeaten, rivals } from '../lib/rivals.svelte';
  import Portrait from './Portrait.svelte';

  let { decks }: { decks: DeckSummary[] } = $props();

  const ladder = $derived([...decks].sort((a, b) => RIVAL_LADDER.indexOf(a.id) - RIVAL_LADDER.indexOf(b.id)));
  const next = $derived(ladder.find((deck) => !isBeaten(deck.id)));
  const beaten = $derived(decks.filter((deck) => isBeaten(deck.id)).length);
</script>

<section class="rivals" aria-label={t.rivals.title}>
  <strong>{t.rivals.title} <b>{beaten}/{decks.length}</b></strong>
  <div>
    {#each ladder as deck (deck.id)}
      {@const met = rivals[deck.id] !== undefined}
      <span
        class="rival"
        class:met
        class:beaten={isBeaten(deck.id)}
        class:next={deck === next}
        title={met ? `${deck.rivalName} (${t.decks[deck.id]}) · ${t.rivals.record(rivals[deck.id].wins, rivals[deck.id].duels)}` : t.rivals.unknown}
      >
        {#if met}<Portrait who={deck.id} still />{:else}?{/if}
      </span>
    {/each}
  </div>
</section>

<style>
  .rivals {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .rivals > strong {
    flex-shrink: 0;
    font-size: 14px;
    color: var(--muted);
  }
  .rivals b {
    color: var(--gold);
  }
  .rivals > div {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }
  .rival {
    position: relative;
    display: grid;
    place-items: center;
    width: 50px;
    height: 50px;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.16);
    border-radius: 50%;
    background: #0d0a13;
    color: rgba(255, 255, 255, 0.3);
    font-weight: 900;
  }
  /* Close enough to know who it is */
  .rival :global(.portrait) {
    transform: scale(1.32) translateY(2%);
  }
  /* Red for who still has to fall; green, and crossed out, for who already did */
  .met {
    border-color: #f43f5e;
  }
  /* The one waiting for me now */
  .next {
    border-color: var(--gold);
    box-shadow: 0 0 14px rgba(228, 181, 82, 0.6);
  }
  .beaten {
    border-color: #34d399;
  }
  .beaten :global(.portrait) {
    filter: grayscale(0.6) brightness(0.72);
  }
  .beaten::before,
  .beaten::after {
    content: '';
    position: absolute;
    z-index: 1;
    width: 112%;
    height: 2.5px;
    opacity: 0.85;
    border-radius: 2px;
    background: #34d399;
    box-shadow: 0 0 5px #000;
    transform: rotate(45deg);
  }
  .beaten::after {
    transform: rotate(-45deg);
  }
  @media (max-width: 760px) {
    .rivals {
      flex-direction: column;
      align-items: flex-start;
      gap: 6px;
    }
    .rivals > div {
      gap: 5px;
    }
    .rival {
      width: 40px;
      height: 40px;
    }
  }
</style>
