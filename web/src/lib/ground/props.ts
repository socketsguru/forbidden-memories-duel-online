import type { Terrain } from '@shared/types';

/** Things that stand on the ground. Shapes are 1 unit tall or less and are repeated many times. */

type Vec = [number, number, number];

/** Nine numbers per corner: position, normal and color. */
class Shape {
  readonly corners: number[] = [];

  /** `inside` is any point within the shape: it tells which way the face looks. A round shape hides its edges. */
  face(a: Vec, b: Vec, c: Vec, color: Vec, inside: Vec, round = false): this {
    const u = b.map((n, i) => n - a[i]);
    const v = c.map((n, i) => n - a[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const outwards = normal.reduce((sum, n, i) => sum + n * ((a[i] + b[i] + c[i]) / 3 - inside[i]), 0);
    const length = Math.hypot(...normal) * (outwards < 0 ? -1 : 1) || 1;
    for (const corner of [a, b, c]) {
      const out = round ? corner.map((n, i) => n - inside[i]) : normal.map((n) => n / length);
      this.corners.push(...corner, ...out, ...color);
    }
    return this;
  }

  /** A ring of faces between two circles; a radius of 0 closes it in a point. */
  drum(sides: number, [low, lowRadius]: [number, number], [high, highRadius]: [number, number], color: Vec, twist = 0): this {
    const at = (i: number, z: number, radius: number, turn: number): Vec => {
      const angle = ((i + turn) / sides) * Math.PI * 2;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, z];
    };
    const inside: Vec = [0, 0, (low + high) / 2];
    for (let i = 0; i < sides; i++) {
      const [a, b] = [at(i, low, lowRadius, 0), at(i + 1, low, lowRadius, 0)];
      const [c, d] = [at(i, high, highRadius, twist), at(i + 1, high, highRadius, twist)];
      if (lowRadius > 0) this.face(a, b, c, color, inside);
      if (highRadius > 0) this.face(b, d, c, color, inside);
    }
    return this;
  }

  /** A dented ball. */
  boulder([x, y, z]: Vec, radius: number, color: Vec, dent: number, flat = 1, round = false): this {
    const RINGS = 5;
    const SIDES = 8;
    const at = (ring: number, side: number): Vec => {
      const lat = (ring / RINGS) * Math.PI;
      const lon = ((side % SIDES) / SIDES) * Math.PI * 2;
      const pole = ring === 0 || ring === RINGS;
      const r = radius * (1 + (pole ? 0 : dent * Math.sin(ring * 7.3 + (side % SIDES) * 4.1)));
      return [x + r * Math.sin(lat) * Math.cos(lon), y + r * Math.sin(lat) * Math.sin(lon), z + r * Math.cos(lat) * flat];
    };
    for (let ring = 0; ring < RINGS; ring++) {
      for (let side = 0; side < SIDES; side++) {
        const [a, b, c, d] = [at(ring, side), at(ring, side + 1), at(ring + 1, side), at(ring + 1, side + 1)];
        if (ring > 0) this.face(a, b, c, color, [x, y, z], round);
        if (ring < RINGS - 1) this.face(b, d, c, color, [x, y, z], round);
      }
    }
    return this;
  }
}

const BARK: Vec = [0.3, 0.19, 0.11];

const SHAPES = {
  pine: new Shape()
    .drum(6, [0, 0.06], [0.24, 0.05], BARK)
    .drum(8, [0.16, 0.34], [0.52, 0.06], [0.09, 0.25, 0.1])
    .drum(8, [0.4, 0.27], [0.76, 0.04], [0.12, 0.31, 0.12], 0.5)
    .drum(8, [0.64, 0.18], [1, 0], [0.17, 0.39, 0.14]),
  oak: new Shape()
    .drum(6, [0, 0.07], [0.4, 0.05], BARK)
    .boulder([0, 0, 0.62], 0.33, [0.2, 0.4, 0.1], 0.09, 1, true)
    .boulder([0.2, 0.1, 0.5], 0.21, [0.16, 0.34, 0.09], 0.1, 1, true)
    .boulder([-0.18, -0.12, 0.52], 0.22, [0.25, 0.46, 0.13], 0.1, 1, true),
  rock: new Shape().boulder([0, 0, 0.22], 0.5, [1, 1, 1], 0.16, 0.75),
  crystal: new Shape()
    .drum(6, [0, 0.13], [0.72, 0.17], [0.62, 0.3, 1])
    .drum(6, [0.72, 0.17], [1, 0], [0.86, 0.62, 1]),
  column: new Shape()
    .drum(4, [0, 0.36], [0.14, 0.33], [1, 1, 1])
    .drum(10, [0.14, 0.24], [0.9, 0.2], [0.92, 0.9, 0.86])
    .drum(10, [0.9, 0.2], [0.91, 0], [0.8, 0.78, 0.74]),
  cactus: new Shape()
    .drum(7, [0, 0.09], [0.88, 0.1], [0.24, 0.42, 0.18])
    .drum(7, [0.88, 0.1], [1, 0], [0.34, 0.54, 0.22])
    .boulder([0.2, 0, 0.55], 0.1, [0.28, 0.47, 0.2], 0, 2, true)
    .boulder([-0.18, 0, 0.42], 0.09, [0.28, 0.47, 0.2], 0, 1.8, true),
  blade: new Shape()
    // It takes the light of the ground it grows on, or half of the meadow would look black
    .face([-0.07, 0, 0], [0.07, 0, 0], [0.03, 0.08, 0.6], [0.3, 0.46, 0.1], [0, 0, -2], true)
    .face([0.03, 0.08, 0.6], [-0.07, 0, 0], [0.08, 0.24, 1], [0.56, 0.7, 0.2], [0, 0, -2], true),
  flower: new Shape()
    .drum(3, [0, 0.03], [0.8, 0.02], [0.35, 0.5, 0.14])
    .drum(6, [0.8, 0.24], [1, 0.06], [1, 1, 1]),
};

export type ShapeName = keyof typeof SHAPES;

export function shapeCorners(name: ShapeName): Float32Array {
  return new Float32Array(SHAPES[name].corners);
}

interface Grove {
  shape: ShapeName;
  /** How many are tried; only those that find room stay. */
  tries: number;
  size: [number, number];
  /** Room each one needs up to the nearest card. */
  room: number;
  /** Also grows in the narrow strips between cards. */
  everywhere?: boolean;
  /** Keeps to both sides of the table and leaves the battle zone free. */
  sidesOnly?: boolean;
  tints: Vec[];
  /** How far the wind bends it. */
  sway?: number;
  glow?: number;
  /** How dark the ground around it gets. */
  shade?: number;
}

const GREENS: Vec[] = [[1, 1, 1], [0.8, 0.95, 0.75], [1.2, 1.1, 0.8]];

export const GROVES: Record<Terrain, Grove[]> = {
  normal: [
    { shape: 'column', tries: 400, size: [0.3, 0.5], room: 0.2, sidesOnly: true, tints: [[0.72, 0.62, 0.45], [0.6, 0.52, 0.4]], shade: 0.8 },
    { shape: 'rock', tries: 260, size: [0.05, 0.12], room: 0.07, sidesOnly: true, tints: [[0.5, 0.44, 0.35], [0.38, 0.33, 0.27]], shade: 0.5 },
  ],
  forest: [
    { shape: 'pine', tries: 520, size: [0.34, 0.62], room: 0.17, tints: GREENS, sway: 0.012, shade: 0.75 },
    { shape: 'oak', tries: 260, size: [0.3, 0.46], room: 0.17, tints: GREENS, sway: 0.014, shade: 0.75 },
    { shape: 'rock', tries: 160, size: [0.05, 0.12], room: 0.06, tints: [[0.36, 0.4, 0.33]], shade: 0.4 },
    { shape: 'blade', tries: 3200, size: [0.05, 0.11], room: 0.02, everywhere: true, tints: [[0.6, 0.72, 0.6], [0.5, 0.62, 0.5]], sway: 0.1 },
  ],
  wasteland: [
    { shape: 'cactus', tries: 90, size: [0.22, 0.4], room: 0.13, tints: [[1, 1, 1], [1.1, 0.95, 0.8]], shade: 0.6 },
    { shape: 'rock', tries: 420, size: [0.05, 0.2], room: 0.09, tints: [[0.72, 0.4, 0.22], [0.58, 0.3, 0.17]], shade: 0.6 },
  ],
  mountain: [
    { shape: 'rock', tries: 520, size: [0.05, 0.19], room: 0.09, tints: [[0.45, 0.42, 0.4], [0.32, 0.3, 0.31]], shade: 0.5 },
    { shape: 'pine', tries: 200, size: [0.14, 0.27], room: 0.1, tints: [[0.8, 0.9, 0.95], [0.65, 0.8, 0.8]], sway: 0.01, shade: 0.6 },
  ],
  sogen: [
    { shape: 'blade', tries: 15000, size: [0.08, 0.21], room: 0.02, everywhere: true, tints: [[0.85, 0.95, 0.8], [1, 1, 0.9], [1.2, 1.05, 0.7]], sway: 0.24 },
    { shape: 'flower', tries: 700, size: [0.12, 0.22], room: 0.05, tints: [[1.1, 1.05, 0.9], [1.2, 0.8, 0.15], [1, 0.4, 0.5]], sway: 0.16 },
    { shape: 'oak', tries: 46, size: [0.34, 0.52], room: 0.2, sidesOnly: true, tints: GREENS, sway: 0.014, shade: 0.75 },
  ],
  umi: [{ shape: 'rock', tries: 46, size: [0.22, 0.52], room: 0.2, tints: [[0.28, 0.33, 0.36], [0.2, 0.25, 0.3]], shade: 0.35 }],
  yami: [
    { shape: 'crystal', tries: 230, size: [0.18, 0.58], room: 0.13, tints: [[1, 1, 1], [0.75, 0.85, 1.1], [1.25, 0.75, 0.95]], glow: 0.55, shade: 0.4 },
    { shape: 'rock', tries: 300, size: [0.06, 0.2], room: 0.08, tints: [[0.2, 0.15, 0.3], [0.14, 0.1, 0.22]], shade: 0.5 },
  ],
};

/** Where the cards lie, measured in cards from the centre of the board. */
export interface Layout {
  width: number;
  height: number;
  monstersRow: number;
  spellsRow: number;
  column: number;
}

function clearance(x: number, y: number, { monstersRow, spellsRow, column }: Layout): number {
  const nearest = Math.max(-2, Math.min(2, Math.round(x / column))) * column;
  const box = (row: number, halfWidth: number, halfHeight: number) => {
    const dx = Math.abs(x - nearest) - halfWidth;
    const dy = Math.abs(Math.abs(y) - row) - halfHeight;
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
  };
  return Math.min(box(monstersRow, 0.36, 0.52), box(spellsRow, 0.36, 0.52));
}

/** Seven numbers per thing: place, size, turn and tint. The same terrain always looks the same. */
export function plant(grove: Grove, layout: Layout, seed: number): Float32Array {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rim = layout.column * 2 + 0.42;
  const standing: { x: number; y: number; reach: number }[] = [];
  const out: number[] = [];
  for (let i = 0; i < grove.tries; i++) {
    const x = (random() - 0.5) * (layout.width - 0.12);
    const y = (random() - 0.5) * (layout.height - 0.12);
    const chance = random();
    const size = grove.size[0] + (grove.size[1] - grove.size[0]) * chance * chance;
    const turn = random() * Math.PI * 2;
    const tint = grove.tints[Math.floor(random() * grove.tints.length)];
    const inMiddle = Math.abs(y) < layout.monstersRow - 0.55;
    const onSides = Math.abs(x) > rim;
    if (clearance(x, y, layout) < grove.room) continue;
    if (!grove.everywhere && !onSides && (grove.sidesOnly || !inMiddle)) continue;
    if (grove.shade) {
      const reach = size * 0.32;
      if (standing.some((other) => Math.hypot(other.x - x, other.y - y) < other.reach + reach)) continue;
      standing.push({ x, y, reach });
    }
    out.push(x, y, size, turn, ...tint);
  }
  return new Float32Array(out);
}
