<script lang="ts">
  import type { Terrain } from '@shared/types';
  import { type Camera, GroundRenderer } from '../lib/ground/renderer';
  import type { Layout } from '../lib/ground/props';
  import { TERRAIN_PICTURES } from '../lib/media';

  /** The 3D table under the cards. It follows the CSS transform of `board`, so both move as one. */
  let { board, terrain, turned, still = false, dim = false }: { board: HTMLElement; terrain: Terrain; turned: boolean; still?: boolean; dim?: boolean } = $props();

  const RISE_MS = 1300;
  const MAX_PIXELS = 2_600_000;
  const MAX_PIXELS_ALIVE = 1_300_000;
  /** Water, mist and wind never stay still. */
  const ALIVE: Terrain[] = ['umi', 'yami', 'sogen', 'forest'];
  /** Enough for wind and water, and half the work for a phone. */
  const ALIVE_FRAME_MS = 30;

  let canvas = $state<HTMLCanvasElement>();
  let failed = $state(false);

  function measure(): { layout: Layout; unit: number } {
    const lanes = [...board.querySelectorAll<HTMLElement>('.lane')];
    const rowOf = (lane: HTMLElement) => Math.abs(lane.offsetTop + lane.offsetHeight / 2 - board.offsetHeight / 2);
    const [first, second] = lanes[1].querySelectorAll<HTMLElement>('.slot');
    const unit = first.offsetHeight;
    return {
      unit,
      layout: {
        width: board.offsetWidth / unit,
        height: board.offsetHeight / unit,
        spellsRow: rowOf(lanes[0]) / unit,
        monstersRow: rowOf(lanes[1]) / unit,
        column: Math.abs(second.offsetLeft - first.offsetLeft) / unit,
      },
    };
  }

  function readCamera(transform: string): Camera {
    const room = canvas!.parentElement!;
    const { perspective, perspectiveOrigin } = getComputedStyle(room);
    const [eyeX, eyeY] = perspectiveOrigin.split(' ').map(parseFloat);
    const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight } = canvas!;
    const matrix = new DOMMatrix(transform);
    return {
      // Its two halves are the same table seen from the other side
      transform: turned ? matrix.rotate(0, 0, 180) : matrix,
      centre: [board.offsetLeft + board.offsetWidth / 2 - left, board.offsetTop + board.offsetHeight / 2 - top],
      eye: [eyeX - left, eyeY - top],
      view: [offsetWidth, offsetHeight],
      perspective: parseFloat(perspective),
    };
  }

  function accentColor(): [number, number, number] {
    const hex = getComputedStyle(document.body).getPropertyValue('--accent').trim();
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  }

  $effect(() => {
    if (!canvas) return;
    let renderer: GroundRenderer;
    try {
      renderer = new GroundRenderer(canvas);
    } catch (err) {
      console.warn('No 3D ground on this device:', err);
      failed = true;
      board.style.background = `url("${TERRAIN_PICTURES[terrain]}") center / cover`;
      return;
    }

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let unit = 1;
    let built = '';
    let risen: Terrain | null = null;
    let riseStart = 0;
    let seconds = 0;
    let last = performance.now();
    let drawn = '';
    let drawnAt = 0;
    let stale = true;

    const observer = new ResizeObserver(() => (built = ''));
    observer.observe(board);
    observer.observe(canvas);

    function frame(now: number) {
      request = requestAnimationFrame(frame);
      const elapsed = now - last;
      last = now;
      if (!canvas || board.offsetWidth === 0) return;
      if (built !== terrain) {
        const { layout, unit: size } = measure();
        unit = size;
        const box = canvas.offsetWidth * canvas.offsetHeight;
        const scale = Math.min(devicePixelRatio, 2, Math.sqrt((ALIVE.includes(terrain) ? MAX_PIXELS_ALIVE : MAX_PIXELS) / box));
        canvas.width = Math.round(canvas.offsetWidth * scale);
        canvas.height = Math.round(canvas.offsetHeight * scale);
        renderer.build(terrain, layout, () => (stale = true));
        built = terrain;
        stale = true;
        if (risen !== terrain) riseStart = risen === null || calm ? -Infinity : now;
        risen = terrain;
      }

      const growth = Math.min(1, (now - riseStart) / RISE_MS);
      const alive = !still && !calm && ALIVE.includes(terrain);
      if (alive) seconds += Math.min(elapsed, 100) / 1000;
      const transform = getComputedStyle(board).transform;
      const pose = `${transform} ${turned}`;
      const moved = pose !== drawn || growth < 1 || stale;
      if (!moved && !(alive && now - drawnAt >= ALIVE_FRAME_MS)) return;
      // The frame that ends the rise must still be drawn
      stale = growth < 1;
      drawn = pose;
      drawnAt = now;
      renderer.draw({ camera: readCamera(transform), unit, seconds, growth: 1 - (1 - growth) ** 3, accent: accentColor() });
    }
    let request = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      renderer.dispose();
    };
  });
</script>

{#if !failed}<canvas bind:this={canvas} class:dim aria-hidden="true"></canvas>{/if}

<style>
  canvas {
    position: absolute;
    left: 0;
    top: -12%;
    width: 100%;
    height: 118%;
    pointer-events: none;
    transition: filter 0.25s;
  }
  .dim {
    filter: brightness(0.4);
  }
</style>
