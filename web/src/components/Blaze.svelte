<script lang="ts">
  import { BURN_MARGIN, canBlaze, paintBlaze } from '../lib/blaze';

  /** Burns the card it lies on from the bottom up, or bursts in the middle of its parent. */
  let { mode, ms, force = 1, delay = 0 }: { mode: 'burn' | 'blast'; ms: number; force?: number; delay?: number } = $props();

  const MAX_PIXEL_RATIO = 1.5;

  let canvas = $state<HTMLCanvasElement>();

  $effect(() => {
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !canBlaze()) return;
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);

    // The picture itself is painted here while it burns, so the real one steps aside
    const picture = mode === 'burn' ? canvas.parentElement?.querySelector<HTMLImageElement>('img.card') : null;
    const card = picture?.complete && picture.naturalWidth > 0 ? picture : undefined;
    const seed = Math.random() * 50;
    const startedAt = performance.now() + delay;

    let frame = requestAnimationFrame(function render(now) {
      frame = requestAnimationFrame(render);
      const time = now - startedAt;
      if (time < 0) return;
      const { width, height } = canvas!;
      ctx.clearRect(0, 0, width, height);
      if (card) card.style.visibility = 'hidden';
      const image = paintBlaze(width, height, { mode, progress: Math.min(1, time / ms), seconds: time / 1000, seed, force, card });
      if (image) ctx.drawImage(image, 0, 0);
      if (time > ms) cancelAnimationFrame(frame);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (card) card.style.visibility = '';
    };
  });
</script>

<canvas
  bind:this={canvas}
  class={mode}
  style="--x: {BURN_MARGIN.x * 100}%; --top: {BURN_MARGIN.top * 100}%; --bottom: {BURN_MARGIN.bottom * 100}%; --force: {force}"
  aria-hidden="true"
></canvas>

<style>
  canvas {
    position: absolute;
    z-index: 2;
    pointer-events: none;
  }
  .burn {
    left: calc(-1 * var(--x));
    top: calc(-1 * var(--top));
    width: calc(100% + 2 * var(--x));
    height: calc(100% + var(--top) + var(--bottom));
  }
  .blast {
    --size: calc(84vmin + var(--force) * 24vmin);
    left: 50%;
    top: 50%;
    width: var(--size);
    height: var(--size);
    transform: translate(-50%, -50%);
    mix-blend-mode: screen;
  }
</style>
