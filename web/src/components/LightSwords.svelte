<script lang="ts">
  import { fade } from 'svelte/transition';
  import { t } from '../lib/i18n';

  /** Swords of Revealing Light: five swords in a ring around the sealed monsters until the last turn is over. */
  let { turns }: { turns: number } = $props();

  /** Where each sword stands, in % of the row; the far ones fall first. */
  const SWORDS = [
    { left: 50, bottom: 104 },
    { left: -3, bottom: 40 },
    { left: 103, bottom: 40 },
    { left: 17.2, bottom: -4 },
    { left: 82.8, bottom: -4 },
  ];
</script>

<div class="swords">
  {#if turns > 0}
    <b class="count" title={t.duel.turnsLeft(turns)}>{turns}</b>
    {#each SWORDS as { left, bottom }, i}
      <div class="spot" style="left: {left}%; bottom: {bottom}%; --delay: {i * 160}ms" out:fade={{ duration: 700 }}>
        <svg viewBox="0 0 60 200" aria-hidden="true">
          <defs>
            <linearGradient id="blade-{i}" x1="0" x2="1">
              <stop offset="0" stop-color="#8fe9ff" />
              <stop offset="0.48" stop-color="#ffffff" />
              <stop offset="0.52" stop-color="#d9f7ff" />
              <stop offset="1" stop-color="#7fd4ff" />
            </linearGradient>
          </defs>
          <path d="M23 52 H37 L36 176 L30 198 L24 176 Z" fill="url(#blade-{i})" />
          <path d="M6 44 Q30 56 54 44 L52 53 Q30 63 8 53 Z" fill="#e9fcff" />
          <rect x="26.5" y="14" width="7" height="34" rx="3" fill="#c4f2ff" />
          <circle cx="30" cy="10" r="7" fill="#ffffff" />
        </svg>
        <i></i>
      </div>
    {/each}
  {/if}
</div>

<style>
  .swords,
  .spot {
    position: absolute;
    pointer-events: none;
    transform-style: preserve-3d;
  }
  .swords {
    inset: 0;
  }
  .count {
    position: absolute;
    left: 103%;
    bottom: 2%;
    width: 1.7em;
    line-height: 1.7em;
    border-radius: 50%;
    background: #0d3344;
    box-shadow: 0 0 0 2px #8fe9ff, 0 0 14px #6fdcff;
    color: #e9fcff;
    font-size: 15px;
    text-align: center;
    transform: translate(-50%, 50%) translateZ(24px);
  }
  /* Leans back towards the camera, so it stands on the board instead of lying on it */
  .spot {
    height: calc(var(--ch) * 1.15);
    aspect-ratio: 0.3;
    transform-origin: 50% 100%;
    transform: translateX(-50%) translateZ(10px) rotateX(-48deg);
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    opacity: 0.9;
    filter: drop-shadow(0 0 10px #6fdcff) drop-shadow(0 0 22px rgba(111, 220, 255, 0.7));
    animation:
      plunge 0.42s var(--delay) cubic-bezier(0.6, 0, 0.9, 0.5) backwards,
      shimmer 2.6s calc(var(--delay) + 0.5s) ease-in-out infinite;
  }
  i {
    position: absolute;
    left: 50%;
    bottom: -12%;
    width: 260%;
    height: 24%;
    margin-left: -130%;
    border-radius: 50%;
    background: radial-gradient(ellipse, rgba(190, 242, 255, 0.85), transparent 68%);
    animation: land 0.6s calc(var(--delay) + 0.4s) ease-out backwards;
  }
  @keyframes plunge {
    from { transform: translateY(-110vh); }
  }
  @keyframes shimmer {
    50% { opacity: 0.68; }
  }
  @keyframes land {
    from { opacity: 0; transform: scale(0.1); }
    40% { opacity: 1; transform: scale(1.7); }
  }
</style>
