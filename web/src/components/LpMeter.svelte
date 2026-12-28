<script lang="ts">
  import { STARTING_LP } from '@shared/catalog';
  import type { SanitizedPlayerView } from '@shared/types';
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import type { LpHit } from '../lib/director.svelte';
  import { t } from '../lib/i18n';

  let {
    player,
    mine,
    active,
    connected,
    hit,
    cell,
  }: {
    player: SanitizedPlayerView;
    mine: boolean;
    active: boolean;
    connected: boolean;
    hit: LpHit | null;
    /** Lets board effects find this meter on screen. */
    cell: string;
  } = $props();

  const lp = Tween.of(() => player.lp, { duration: 700, easing: cubicOut });
</script>

<div data-cell={cell} class="meter" class:mine class:active class:hurt={hit !== null && hit.delta < 0}>
  <div class="top">
    <span class="name">{player.name}</span>
    {#if !connected}<span class="tag off">{t.duel.disconnected}</span>{/if}
    {#if player.remainingTurnsNoAttack > 0}
      <span class="tag" title={t.duel.cannotAttack}>🔒 {player.remainingTurnsNoAttack}</span>
    {/if}
    <span class="deck" title={t.duel.deckCount}>🂠 {player.deckCount}</span>
  </div>
  <div class="row">
    <div class="bar"><div class="fill" style="width: {(lp.current / STARTING_LP) * 100}%"></div></div>
    <strong>{Math.round(lp.current)}</strong>
  </div>
  {#if hit}
    {#key hit.id}
      <span class="float" class:heal={hit.delta > 0}>{hit.delta > 0 ? '+' : '−'}{Math.abs(hit.delta)}</span>
    {/key}
  {/if}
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
  .deck {
    color: var(--muted);
    font-weight: 600;
  }
  .tag {
    flex-shrink: 0;
    padding: 0 6px;
    border-radius: 6px;
    background: rgba(250, 204, 21, 0.22);
    font-size: 11px;
  }
  .tag.off {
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
  .float {
    position: absolute;
    right: 8px;
    top: 0;
    z-index: 70;
    font-size: 34px;
    font-weight: 900;
    color: #ff5d73;
    text-shadow: 0 2px 0 #000, 0 0 18px #000;
    pointer-events: none;
    animation: float 0.85s ease-out both;
  }
  .float.heal {
    color: #4ade80;
  }
  @keyframes float {
    0% { opacity: 0; transform: translateY(16px) scale(0.6); }
    25% { opacity: 1; transform: translateY(0) scale(1.25); }
    70% { opacity: 1; transform: translateY(-4px) scale(1); }
    100% { opacity: 0; transform: translateY(-16px); }
  }
</style>
