<script lang="ts">
  import { computeStats, getCard, starBeatenBy } from '@shared/catalog';
  import type { Terrain } from '@shared/types';
  import { cardIcon, cardKind, describeEffect, starName, terrainsThatHelp } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import CardView from './CardView.svelte';
  import StarIcon from './StarIcon.svelte';

  /** A card seen big with its sheet beside it, laid out like in the original game. */
  let {
    cardId,
    terrain,
    hint = '',
    onActivate,
    onClose,
  }: {
    cardId: number;
    terrain: Terrain;
    hint?: string;
    /** Present when tapping the card itself activates it. */
    onActivate?: () => void;
    onClose: () => void;
  } = $props();

  const card = $derived(getCard(cardId));
  const stats = $derived(card.category === 'monster' ? computeStats(terrain, cardId) : null);
  const home = $derived(terrainsThatHelp(card.type));
</script>

<button
  class="sheet"
  onclick={(e) => ((e.target as Element).closest('.view-card') && onActivate ? onActivate() : onClose())}
  aria-label={t.duel.closeCard}
>
  <span class="view-card" class:live={onActivate}><CardView {cardId} size="large" /></span>
  <span class="facts">
    <span class="panel kind"><i>{cardIcon(cardId)}</i> {cardKind(cardId)}</span>
    {#if stats}
      <span class="panel">
        <small>{t.sheet.guardianStar}</small>
        {#each card.stars as star}
          <span class="star"><StarIcon {star} /> <b>{starName(star)}</b> <em>{t.actions.starBeats(starName(starBeatenBy(star)))}</em></span>
        {/each}
      </span>
      <span class="panel grow">
        <span class="power" class:up={stats.delta > 0} class:down={stats.delta < 0}>
          <span><small>ATK</small> {stats.atk}</span>
          <span><small>DEF</small> {stats.def}</span>
        </span>
        {#if home}<span>{t.sheet.strongerIn(home)}</span>{/if}
      </span>
    {:else}
      <span class="panel grow effect">{describeEffect(cardId)}</span>
    {/if}
    {#if hint}<span class="panel hint">{hint}</span>{/if}
  </span>
  <span class="panel name"><b>{String(cardId).padStart(3, '0')}</b> {card.name}</span>
</button>

<style>
  .sheet {
    position: fixed;
    inset: 0;
    z-index: 58;
    display: grid;
    grid-template: auto auto / auto minmax(0, 390px);
    place-content: center;
    gap: 12px;
    padding: 14px;
    border: 0;
    background: rgba(4, 3, 8, 0.9);
    color: var(--text);
    font-size: 17px;
    text-align: left;
    cursor: pointer;
    animation: appear 0.15s ease-out;
  }
  .view-card {
    --vh: min(70vh, 56vw);
    height: var(--vh);
    width: calc(var(--vh) * 0.686);
    animation: turn-over 0.35s cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  .live {
    border-radius: 5% / 3.5%;
    box-shadow: 0 0 0 4px var(--gold), 0 0 50px rgba(255, 200, 70, 0.7);
  }
  .facts {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  /* Stone frames around dark blue slates */
  .panel {
    display: flex;
    flex-direction: column;
    gap: 9px;
    padding: 13px 17px;
    border: 5px solid #6d6350;
    border-color: #8d8168 #5a513f #453d2f #776c55;
    border-radius: 5px;
    background: linear-gradient(160deg, #0b2234, #071520);
    box-shadow: inset 0 0 0 2px #1d1a14, 0 6px 16px rgba(0, 0, 0, 0.6);
  }
  .kind,
  .name {
    flex-direction: row;
    align-items: center;
    font-size: 22px;
    font-weight: 800;
  }
  .kind i {
    font-style: normal;
  }
  .grow {
    flex: 1;
  }
  .effect {
    font-size: 21px;
    line-height: 1.4;
  }
  .panel small {
    font-size: 13px;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: #9fc3dc;
  }
  .star {
    display: flex;
    align-items: center;
    gap: 10px;
    color: #ffe08a;
    font-size: 21px;
  }
  .star em {
    margin-left: auto;
    font-size: 14px;
    font-style: normal;
    color: #cfe0ec;
  }
  .power {
    display: flex;
    gap: 26px;
    font-size: 34px;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .up {
    color: var(--buff);
  }
  .down {
    color: var(--debuff);
  }
  .hint {
    border-color: #f1cf7c #a77a26 #8a621a #d9ab4a;
    color: #ffe08a;
    font-weight: 800;
  }
  .name {
    grid-column: 1 / -1;
  }
  .name b {
    color: #ffb86b;
  }
  @media (max-width: 640px) {
    .sheet {
      grid-template: auto auto auto / minmax(0, 1fr);
      gap: 8px;
      font-size: 15px;
    }
    .view-card {
      --vh: min(46vh, 118vw);
      justify-self: center;
    }
    .facts {
      gap: 8px;
    }
    .panel {
      gap: 5px;
      padding: 8px 12px;
      border-width: 4px;
    }
    .kind,
    .name {
      font-size: 18px;
    }
    .star,
    .effect {
      font-size: 17px;
    }
    .power {
      font-size: 26px;
    }
    .name {
      grid-row: 2;
    }
  }
  @keyframes appear {
    from { opacity: 0; }
  }
  @keyframes turn-over {
    from { transform: perspective(900px) rotateY(80deg) scale(0.8); }
  }
</style>
