<script lang="ts">
  import type { FieldFxScene } from '../lib/director.svelte';
  import { FX, type Point, hitTime, totalTime } from '../lib/field-fx';

  let { scene }: { scene: FieldFxScene | null } = $props();
  let canvas = $state<HTMLCanvasElement>();

  function locate(selector: string): Point[] {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return rect ? [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, w: rect.width, h: rect.height }] : [];
  }

  /** The cards themselves spin into the hole, one after another. */
  function swallow(cells: string[], targets: Point[], hole: Point) {
    cells.forEach((cell, i) => {
      const { x, y } = targets[i];
      document.querySelector(`[data-cell="${cell}"] .field-card`)?.animate(
        { transform: `translate(${hole.x - x}px, ${hole.y - y}px) translateZ(60px) rotate(540deg) scale(0)` },
        { delay: hitTime('vortex', i), duration: 520, easing: 'ease-in', fill: 'forwards' }
      );
    });
  }

  $effect(() => {
    if (!scene || !canvas) return;
    const targets = scene.cells.flatMap((cell) => {
      // A charging monster is hit where it stands, not in the zone it left
      const card = locate(`[data-cell="${cell}"] > .field-card`);
      return card.length > 0 ? card : locate(`[data-cell="${cell}"]`);
    });
    const [board] = locate('.board');
    const ctx = canvas.getContext('2d');
    if (!ctx || targets.length === 0) return;

    const { kind } = scene;
    const total = totalTime(kind, targets.length);
    if (kind === 'vortex') swallow(scene.cells, targets, board);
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
      if (time > total) return;
      ctx.save();
      const sinceHit = targets.map((_, i) => time - hitTime(kind, i));
      FX[kind].draw({ ctx, force: scene.force, time, total, targets, sinceHit, board, width, height });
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
