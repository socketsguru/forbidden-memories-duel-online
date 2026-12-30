<script lang="ts">
  import { STARTING_LP } from '@shared/catalog';
  import type { SanitizedPlayerView } from '@shared/types';
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { t } from '../lib/i18n';
  import { CARD_BACK } from '../lib/media';
  import Portrait, { type Mood } from './Portrait.svelte';

  let {
    player,
    mine,
    active,
    connected,
    hurt,
    portrait,
    mood,
  }: {
    player: SanitizedPlayerView;
    mine: boolean;
    active: boolean;
    connected: boolean;
    hurt: boolean;
    /** Whose face goes beside the name; the player's own is not shown. */
    portrait?: string;
    mood?: Mood;
  } = $props();

  const lp = Tween.of(() => player.lp, { duration: 700, easing: cubicOut });
</script>

<div class="meter" class:mine class:active class:hurt class:faced={portrait}>
  {#if portrait}<div class="face"><Portrait who={portrait} {mood} /></div>{/if}
  <div class="top">
    <span class="name">{player.name}</span>
    {#if !connected}<span class="off">{t.duel.disconnected}</span>{/if}
    <span class="deck" title={t.duel.deckCount}><img src={CARD_BACK} alt="" /> {player.deckCount}</span>
  </div>
  <div class="row">
    <div class="bar"><div class="fill" style="width: {(lp.current / STARTING_LP) * 100}%"></div></div>
    <strong>{Math.round(lp.current)}</strong>
  </div>
</div>

<style>
  .meter {
    --tone: #fb7185;
    position: relative;
    min-width: 0;
    padding: 6px 12px 7px;
    border-radius: 12px;
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    background: var(--panel);
    transition: border-color 0.3s, box-shadow 0.3s;
  }
  .meter.mine {
    --tone: var(--gold);
  }
  .meter.active {
    border-color: var(--tone);
    box-shadow: 0 0 18px color-mix(in srgb, var(--tone) 40%, transparent);
  }
  .meter.hurt {
    background: rgba(160, 20, 40, 0.75);
  }
  .meter.faced {
    margin-left: 34px;
    padding-left: 46px;
  }
  .face {
    position: absolute;
    left: -34px;
    top: 50%;
    width: 72px;
    height: 72px;
    margin-top: -36px;
    overflow: hidden;
    border: 2.5px solid var(--tone);
    border-radius: 50%;
    background: #0d0a13;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6);
  }
  .active .face {
    box-shadow: 0 0 20px var(--tone);
  }
  .top {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    font-weight: 700;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .deck img {
    height: 15px;
    vertical-align: -2px;
  }
  .deck {
    color: var(--muted);
    font-weight: 600;
  }
  .off {
    flex-shrink: 0;
    padding: 0 6px;
    border-radius: 6px;
    font-size: 11px;
    background: rgba(248, 113, 113, 0.3);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .bar {
    flex: 1;
    height: 9px;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.1);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    border-radius: 99px;
    background: var(--tone);
  }
  strong {
    min-width: 2.6em;
    font-size: 21px;
    font-weight: 900;
    line-height: 1.1;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
</style>
