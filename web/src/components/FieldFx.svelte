<script lang="ts">
  import type { FieldFxScene } from '../lib/director.svelte';
  import { FX, type Point } from '../lib/field-fx';

  let { scene }: { scene: FieldFxScene | null } = $props();
  let canvas = $state<HTMLCanvasElement>();

  function locate(selector: string): Point[] {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return rect ? [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, w: rect.width, h: rect.height }] : [];
  }

  $effect(() => {
    if (!scene || !canvas) return;
    const targets = scene.cells.flatMap((cell) => locate(`[data-cell="${cell}"]`));
    const [board] = locate('.board');
    const ctx = canvas.getContext('2d');
    if (!ctx || targets.length === 0) return;

    const { draw, totalMs } = FX[scene.kind];
    const width = innerWidth;
    const height = innerHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

    const startedAt = performance.now();
    const render = (now: number) => {
      const time = Math.max(0, now - startedAt);
      ctx.clearRect(0, 0, width, height);
      if (time > totalMs) return;
      ctx.save();
      draw({ ctx, time, targets, board, width, height });
      ctx.restore();
      frame = requestAnimationFrame(render);
    };
    let frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  });
</script>

{#if scene}<canvas bind:this={canvas}></canvas>{/if}

<style>
  canvas {
    position: fixed;
    inset: 0;
    z-index: 55;
    width: 100vw;
    height: 100dvh;
    pointer-events: none;
  }
</style>
