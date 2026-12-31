<script lang="ts">
  import type { FieldFxScene } from '../lib/director.svelte';
  import { FX, type Point, SWALLOW_MS, hitTime, totalTime } from '../lib/field-fx';

  let { scene }: { scene: FieldFxScene | null } = $props();
  let canvas = $state<HTMLCanvasElement>();

  function locate(selector: string): Point[] {
    const rect = document.querySelector(selector)?.getBoundingClientRect();
    return rect ? [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, w: rect.width, h: rect.height }] : [];
  }

  /** The cards are lifted off the table, stretched towards its far edge, and fall behind it. */
  function swallow(cells: string[]) {
    const board = document.querySelector<HTMLElement>('.board')!;
    cells.forEach((name, i) => {
      const cell = board.querySelector<HTMLElement>(`[data-cell="${name}"]`)!;
      const lane = cell.parentElement!;
      const x = board.offsetWidth / 2 - (lane.offsetLeft + cell.offsetLeft + cell.offsetWidth / 2);
      const y = -(lane.offsetTop + cell.offsetTop + cell.offsetHeight / 2);
      cell.querySelector('.field-card')?.animate(
        [
          { transform: 'translate3d(0, 0, 6px)' },
          { transform: `translate3d(${x * 0.06}px, ${y * 0.04}px, 70px) rotateX(18deg)`, offset: 0.3, easing: 'cubic-bezier(0.6, 0, 1, 0.6)' },
          { transform: `translate3d(${x * 0.8}px, ${y * 0.85}px, 60px) scale(0.4, 1.5)`, offset: 0.88 },
          { transform: `translate3d(${x}px, ${y}px, 0) scale(0.04, 0.7)`, opacity: 0 },
        ],
        { delay: hitTime('vortex', i), duration: SWALLOW_MS, fill: 'forwards' }
      );
    });
  }

  $effect(() => {
    if (!scene || !canvas) return;
    const targets = scene.cells.flatMap((cell) => {
      // A charging monster is hit where it stands, not in the zone it left
      const card = locate(`[data-cell="${cell}"] > .field-card`);
      return card.length > 0 ? card : locate(`[data-cell="${cell}"]`).map((point) => ({ ...point, empty: true }));
    });
    const [board] = locate('.board');
    const ctx = canvas.getContext('2d');
    if (!ctx || targets.length === 0) return;

    const { kind } = scene;
    const total = totalTime(kind, targets.length);
    if (kind === 'vortex') swallow(scene.cells);
    const width = innerWidth;
    const height = innerHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startedAt = performance.now();
    const render = (now: number) => {
      const time = Math.max(0, now - startedAt);
      ctx.clearRect(0, 0, width, height);
      if (time > total) return;
      ctx.save();
      const sinceHit = targets.map((_, i) => time - hitTime(kind, i));
      FX[kind].draw({ ctx, calm, force: scene.force, time, total, targets, sinceHit, board: locate('.board')[0] ?? board, width, height });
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
