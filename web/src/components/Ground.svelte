<script lang="ts">
  import type { AttackEvent, Terrain } from '@shared/types';
  import { type Camera, GroundRenderer } from '../lib/ground/renderer';
  import type { Layout } from '../lib/ground/props';
  import { TERRAIN_PICTURES } from '../lib/media';

  /** The 3D table under the cards. It follows the CSS transform of `board`, so both move as one. */
  let { board, terrain, turned, charge, still = false, dim = false }: {
    board: HTMLElement;
    terrain: Terrain;
    turned: boolean;
    charge: AttackEvent | null;
    still?: boolean;
    dim?: boolean;
  } = $props();

  const RISE_MS = 1300;
  const MAX_PIXELS = 2_600_000;
  const MAX_PIXELS_ALIVE = 1_300_000;
  /** High ridges and sand only need a slow change of light. The temple rests between attacks. */
  const FRAME_MS: Record<Terrain, number> = {
    normal: Infinity, forest: 42, wasteland: 83, mountain: 83, sogen: 42, umi: 33, yami: 42,
  };

  let canvas = $state<HTMLCanvasElement>();
  let failed = $state(false);

  $effect(() => {
    if (failed) board.style.background = `url("${TERRAIN_PICTURES[terrain]}") center / cover`;
  });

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
      return;
    }

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let unit = 1;
    let column = 1;
    let lastCharge: AttackEvent | null = null;
    let chargeStart = -Infinity;
    let built = '';
    let risen: Terrain | null = null;
    let riseStart = 0;
    let seconds = 0;
    let last = performance.now();
    let drawn = '';
    let drawnAt = 0;
    let stale = true;
    let reacting = false;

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
        column = layout.column;
        const box = canvas.offsetWidth * canvas.offsetHeight;
        const scale = Math.min(devicePixelRatio, 2, Math.sqrt((terrain === 'normal' ? MAX_PIXELS : MAX_PIXELS_ALIVE) / box));
        canvas.width = Math.round(canvas.offsetWidth * scale);
        canvas.height = Math.round(canvas.offsetHeight * scale);
        renderer.build(terrain, layout, () => (stale = true));
        built = terrain;
        stale = true;
        if (risen !== terrain) riseStart = risen === null || motion.matches ? -Infinity : now;
        risen = terrain;
      }

      const growth = Math.min(1, (now - riseStart) / RISE_MS);
      if (charge !== lastCharge) {
        lastCharge = charge;
        chargeStart = charge && !motion.matches ? now : -Infinity;
        stale = true;
      }
      // Follow the charging card to its resting point, 60% of the way to its target.
      const target = charge && charge.targetSlot !== 'direct' ? charge.targetSlot : 2;
      const center = ((charge?.attackerSlot ?? 2) * 0.4 + target * 0.6 - 2) * column;
      const age = motion.matches ? 1 : Math.min(1, (now - chargeStart) / 900);
      const alive = !still && !motion.matches && terrain !== 'normal';
      if (alive) seconds += Math.min(elapsed, 100) / 1000;
      const transform = getComputedStyle(board).transform;
      const pose = `${transform} ${turned}`;
      const moved = pose !== drawn || growth < 1 || stale;
      const interval = reacting ? 33 : FRAME_MS[terrain];
      if (!moved && !((alive || reacting) && now - drawnAt >= interval)) return;
      // Draw the last frame of each reaction even on a resting board.
      stale = growth < 1;
      reacting = age < 1;
      drawn = pose;
      drawnAt = now;
      renderer.draw({ camera: readCamera(transform), unit, seconds, wake: [center, age], growth: 1 - (1 - growth) ** 3, accent: accentColor() });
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
