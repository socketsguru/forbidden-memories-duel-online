<script lang="ts">
  import { EXODIA_IDS } from '@shared/catalog';
  import type { ExodiaPhase } from '../lib/director.svelte';
  import { paintBlaze } from '../lib/blaze';
  import { t } from '../lib/i18n';
  import CardView from './CardView.svelte';

  /** The rarest victory of the game: the five pieces meet, the seal opens and Exodia ends the duel. */
  let { phase, pieces }: { phase: ExodiaPhase; pieces: number } = $props();

  /** Where each piece goes, in card widths from the center. They arrive in this order, and the head comes last. */
  const BODY = [
    { x: -0.62, y: 0.98, tilt: 0 }, // Right leg
    { x: 0.62, y: 0.98, tilt: 0 }, // Left leg
    { x: -1.3, y: -0.42, tilt: -7 }, // Right arm
    { x: 1.3, y: -0.42, tilt: 7 }, // Left arm
    { x: 0, y: -0.82, tilt: 0 }, // Head
  ];
  const TITAN_PIXELS = 900;
  const WAKE_MS = 2300;
  const GATHER_MS = 900;

  let canvas = $state<HTMLCanvasElement>();
  let head = $state<HTMLElement>();
  const awake = $derived(phase === 'rise' || phase === 'blast');
  let blastAt = 0;

  $effect(() => {
    if (phase === 'blast') blastAt = performance.now();
  });

  $effect(() => {
    const ctx = canvas?.getContext('2d');
    if (!awake || !canvas || !ctx) return;
    const side = Math.round(Math.min(TITAN_PIXELS, canvas.clientWidth * Math.min(devicePixelRatio, 1.5)));
    canvas.width = canvas.height = side;
    const card = head?.querySelector('img') ?? undefined;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function render(now) {
      frame = requestAnimationFrame(render);
      if (!card?.complete || !card.naturalWidth) return;
      const time = Math.max(0, now - startedAt);
      const force = blastAt ? Math.min(1, Math.max(0, now - blastAt) / GATHER_MS) ** 2 : 0;
      const image = paintBlaze(side, side, { mode: 'titan', progress: Math.min(1, time / WAKE_MS), seconds: time / 1000, seed: 0, force, card });
      ctx.clearRect(0, 0, side, side);
      if (image) ctx.drawImage(image, 0, 0);
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="exodia {phase}" class:awake>
  <svg class="seal" viewBox="-110 -110 220 220" aria-hidden="true">
    <circle r="100" class="line" pathLength="100" />
    <circle r="92" class="line" pathLength="100" />
    <circle class="runes" r="96" />
    <path d="M0 -92 79.7 46 -79.7 46Z" class="line" pathLength="100" />
    <path d="M0 92 79.7 -46 -79.7 -46Z" class="line" pathLength="100" />
    <circle r="46" class="line" pathLength="100" />
  </svg>

  {#each EXODIA_IDS as id, i (id)}
    {@const { x, y, tilt } = BODY[i]}
    <div class="piece" class:here={i < pieces} style="--x: {x}; --y: {y}; --tilt: {tilt}deg">
      {#if i === EXODIA_IDS.length - 1}
        <div bind:this={head}><CardView cardId={id} size="large" /></div>
      {:else}
        <CardView cardId={id} size="large" />
      {/if}
    </div>
  {/each}

  {#if awake}
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
    <strong>{t.scene.exodia}</strong>
  {/if}
  {#if phase === 'blast' || phase === 'gone'}<div class="white"></div>{/if}
</div>

<style>
  .exodia {
    --w: min(23vw, 21vh);
    position: fixed;
    inset: 0;
    overflow: hidden;
    background: radial-gradient(circle, #1c0d05, #050203 70%);
    animation: night 0.5s ease-out;
  }
  .exodia.gone {
    background: none;
  }
  .gone > :not(.white) {
    display: none;
  }
  .piece,
  .seal,
  canvas {
    position: absolute;
    left: 50%;
    top: 50%;
  }
  .piece {
    width: var(--w);
    height: calc(var(--w) / 0.686);
    margin: calc(var(--w) / -1.372) 0 0 calc(var(--w) / -2);
    opacity: 0;
    transform: translate(calc(var(--x) * 420%), calc(var(--y) * 300%)) scale(2.6) rotate(calc(var(--tilt) * 9));
  }
  .piece.here {
    opacity: 1;
    transform: translate(calc(var(--x) * var(--w)), calc(var(--y) * var(--w))) rotate(var(--tilt));
    transition: transform 0.38s cubic-bezier(0.5, 0, 0.9, 0.6), opacity 0.15s;
    animation: strike 0.7s 0.36s ease-out both;
  }
  .seal-open .piece {
    filter: drop-shadow(0 0 calc(var(--w) * 0.16) #ffb52e) brightness(1.25);
    transition: filter 0.9s;
    animation: tremble 0.09s linear infinite alternate;
  }
  /* The five of them melt into one light */
  .awake .piece {
    opacity: 0;
    filter: brightness(5) blur(3px);
    transform: translate(0, 0) scale(0.25);
    transition: transform 0.55s cubic-bezier(0.6, 0, 1, 0.5), opacity 0.2s 0.38s, filter 0.4s;
    animation: none;
  }

  .seal {
    width: calc(var(--w) * 4.3);
    height: calc(var(--w) * 4.3);
    margin: calc(var(--w) * -2.15) 0 0 calc(var(--w) * -2.15);
    overflow: visible;
    fill: none;
    stroke: #ffc34d;
    stroke-width: 1.5;
    opacity: 0;
    filter: drop-shadow(0 0 5px #ff8a00) drop-shadow(0 0 16px #ff5a00);
  }
  .seal-open .seal,
  .awake .seal {
    opacity: 1;
    animation: spin 14s linear infinite;
  }
  .seal .line {
    stroke-dasharray: 100;
    stroke-dashoffset: 100;
  }
  .seal-open .seal .line,
  .awake .seal .line {
    stroke-dashoffset: 0;
    transition: stroke-dashoffset 1.3s ease-in-out;
  }
  .runes {
    stroke-width: 5;
    stroke-dasharray: 1.5 4 6 3 2.5 5;
    opacity: 0.75;
  }
  .awake .seal {
    scale: 1.35;
    opacity: 0.4;
    transition: scale 2.4s ease-out, opacity 1.2s;
  }

  canvas {
    --side: min(112vh, 150vw);
    width: var(--side);
    height: var(--side);
    margin: calc(var(--side) / -2) 0 0 calc(var(--side) / -2);
  }
  .blast canvas {
    animation: tremble 0.07s linear infinite alternate;
  }
  strong {
    position: absolute;
    left: 0;
    right: 0;
    bottom: max(5vh, env(safe-area-inset-bottom));
    color: #ffe7a8;
    font-size: min(17vw, 15vh);
    font-weight: 900;
    line-height: 1;
    text-align: center;
    text-shadow: 0 0 12px #ff9d1e, 0 0 50px #ff5a00, 0 5px 0 #6b2500;
    animation: title 1.1s 1.15s cubic-bezier(0.1, 0.8, 0.2, 1) both;
  }
  .white {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 54%, #fff 40%, #ffeebb);
    animation: whiten 1.3s 0.35s cubic-bezier(0.7, 0, 1, 0.6) both;
  }
  .gone .white {
    animation: clear 0.8s ease-out both;
  }

  @keyframes night {
    from { opacity: 0; }
  }
  /* Each piece falls with all its weight */
  @keyframes strike {
    0% { filter: brightness(3.4) drop-shadow(0 0 calc(var(--w) * 0.4) #ffb52e); }
    100% { filter: brightness(1) drop-shadow(0 0 calc(var(--w) * 0.08) #ff8a00); }
  }
  @keyframes tremble {
    from { translate: -2px 1px; }
    to { translate: 2px -1px; }
  }
  @keyframes spin {
    to { rotate: 360deg; }
  }
  @keyframes title {
    from { opacity: 0; letter-spacing: 0.9em; filter: blur(12px); }
    to { opacity: 1; letter-spacing: 0.12em; }
  }
  @keyframes whiten {
    from { clip-path: circle(0 at 50% 54%); }
    to { clip-path: circle(120% at 50% 54%); }
  }
  @keyframes clear {
    to { opacity: 0; }
  }
</style>
