<script lang="ts">
  import type { DeckSummary } from '@shared/types';
  import { t } from '../lib/i18n';
  import { isBeaten, rivals } from '../lib/rivals.svelte';
  import CardView from './CardView.svelte';

  let { decks }: { decks: DeckSummary[] } = $props();

  const beaten = $derived(decks.filter((deck) => isBeaten(deck.id)).length);
</script>

<section class="rivals" aria-label={t.rivals.title}>
  <strong>{t.rivals.title} <b>{beaten}/{decks.length}</b></strong>
  <div>
    {#each decks as deck (deck.id)}
      {@const met = rivals[deck.id] !== undefined}
      <span
        class="rival"
        class:met
        class:beaten={isBeaten(deck.id)}
        title={met ? `${deck.rivalName} · ${t.rivals.record(rivals[deck.id].wins, rivals[deck.id].duels)}` : t.rivals.unknown}
      >
        {#if met}<CardView cardId={deck.coverCardId} />{:else}?{/if}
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
    width: 42px;
    height: 42px;
    overflow: hidden;
    border: 2px solid rgba(255, 255, 255, 0.16);
    border-radius: 50%;
    background: #0d0a13;
    color: rgba(255, 255, 255, 0.3);
    font-weight: 900;
  }
  /* Just the illustration of the card */
  .rival :global(.card) {
    position: absolute;
    left: -15.5%;
    top: -35%;
    width: 131%;
    height: auto;
    aspect-ratio: 0.686;
  }
  .met:not(.beaten) {
    border-color: #fb7185;
  }
  .met:not(.beaten) :global(.card) {
    filter: grayscale(1) brightness(0.6);
  }
  .beaten {
    border-color: var(--gold);
    box-shadow: 0 0 12px rgba(255, 200, 70, 0.5);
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
      width: 34px;
      height: 34px;
    }
  }
</style>
