<script lang="ts">
  import type { DeckSummary, PlayerView } from '@shared/types';
  import { t } from '../lib/i18n';
  import { isBeaten } from '../lib/rivals.svelte';
  import Portrait from './Portrait.svelte';

  let {
    view,
    decks,
    onRematch,
    onLeave,
    onNextRival,
  }: {
    view: PlayerView;
    decks: DeckSummary[];
    onRematch: () => void;
    onLeave: () => void;
    onNextRival: () => void;
  } = $props();

  const oppSeat = $derived<0 | 1>(view.yourSeat === 0 ? 1 : 0);
  const rival = $derived(view.players[oppSeat].name);
  const won = $derived(view.winnerSeat === view.yourSeat);
  const rivalLeft = $derived(!view.connected[oppSeat]);
  const waiting = $derived(view.rematchVotes[view.yourSeat]);

  const vsMachine = $derived(view.mode === 'ai');
  /** A rematch is asked for by whoever lost; the winner can only accept it. */
  const rivalAsks = $derived(view.rematchVotes[oppSeat] && !waiting);
  const canRematch = $derived(!won || view.rematchVotes[oppSeat]);
  const beaten = $derived(decks.filter((deck) => isBeaten(deck.id)).length);

  const reason = $derived(view.winReason ? (won ? t.end.won : t.end.lost)[view.winReason](rival) : '');
</script>

<div class="modal">
  <div class="modal-card end" class:won>
    <div class="face"><Portrait who={vsMachine ? view.players[oppSeat].deckId : 'human'} mood={won ? 'beaten' : 'happy'} /></div>
    <h2>{won ? t.end.victory : t.end.defeat}</h2>
    <p>{reason}</p>
    {#if vsMachine && won}
      <p class="note"><b>{beaten === decks.length ? t.rivals.allBeaten : t.rivals.progress(beaten, decks.length)}</b></p>
      <button class="btn btn-gold" onclick={onNextRival}>{t.end.nextRival}</button>
    {/if}
    {#if rivalLeft}
      <p class="note">{t.end.rivalLeft(rival)}</p>
    {:else if canRematch}
      {#if rivalAsks}<p class="note">{t.end.rivalWantsRematch(rival)}</p>{/if}
      <button class="btn btn-gold" disabled={waiting} onclick={onRematch}>
        {waiting ? t.end.waitingRival(rival) : rivalAsks ? t.end.acceptRematch : t.end.rematch}
      </button>
    {/if}
    <button class="btn" onclick={onLeave}>{t.end.backHome}</button>
  </div>
</div>

<style>
  .end {
    animation: rise 0.5s cubic-bezier(0.2, 1.3, 0.4, 1) both;
  }
  .face {
    width: 112px;
    height: 112px;
    margin: -76px auto 0;
    overflow: hidden;
    border: 4px solid #fb7185;
    border-radius: 50%;
    background: #0d0a13;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.7);
  }
  .won .face {
    border-color: var(--gold);
  }
  h2 {
    font-size: 46px;
    color: #fb7185;
  }
  .won {
    border-color: var(--gold);
    box-shadow: 0 0 90px rgba(255, 200, 70, 0.4);
  }
  .won h2 {
    color: var(--gold);
  }
  .note {
    color: #fde68a;
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(60px) scale(0.8); }
  }
</style>
