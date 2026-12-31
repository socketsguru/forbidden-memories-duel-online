/** Canvas drawings for spells and traps that strike the board. */

import { paintBlaze } from './blaze';

export type FxKind = 'lightning' | 'vortex' | 'fire' | 'heal' | 'wind' | 'curse' | 'burst';

export interface Point {
  x: number;
  y: number;
  w: number;
  h: number;
  empty?: boolean;
}

interface Frame {
  ctx: CanvasRenderingContext2D;
  calm: boolean;
  /** From 1, a spark, to 4, a catastrophe. */
  force: number;
  /** Milliseconds since the effect started. */
  time: number;
  /** Milliseconds from start to end. */
  total: number;
  targets: Point[];
  /** Milliseconds since each target was hit; negative before that. */
  sinceHit: number[];
  board: Point;
  width: number;
  height: number;
}

interface FxTiming {
  /** When the first target is hit; the board reacts at that moment. */
  impactMs: number;
  /** The original strikes its targets one after another. */
  stepMs: number;
  /** What remains to be seen after the last hit. */
  tailMs: number;
}

export const FX: Record<FxKind, FxTiming & { draw: (frame: Frame) => void }> = {
  lightning: { impactMs: 320, stepMs: 230, tailMs: 950, draw: drawLightning },
  vortex: { impactMs: 1150, stepMs: 110, tailMs: 1500, draw: drawVortex },
  fire: { impactMs: 640, stepMs: 0, tailMs: 1250, draw: drawFire },
  heal: { impactMs: 500, stepMs: 0, tailMs: 1000, draw: drawHeal },
  wind: { impactMs: 370, stepMs: 210, tailMs: 720, draw: drawWind },
  curse: { impactMs: 350, stepMs: 230, tailMs: 750, draw: drawCurse },
  burst: { impactMs: 120, stepMs: 190, tailMs: 900, draw: drawBurst },
};

export function hitTime(kind: FxKind, index: number): number {
  return FX[kind].impactMs + FX[kind].stepMs * index;
}

export function totalTime(kind: FxKind, targets: number): number {
  return hitTime(kind, targets - 1) + FX[kind].tailMs;
}

/** How long a card takes to fall into the black hole. */
export const SWALLOW_MS = 620;

const TAU = Math.PI * 2;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Same seed, same numbers: shapes stay still between frames unless the seed changes. */
function seeded(seed: number): () => number {
  let state = (seed * 7919 + 17) % 2147483647;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha: number): void {
  if (radius <= 0 || alpha <= 0) return;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
  gradient.addColorStop(0.3, `rgba(${color},${alpha * 0.8})`);
  gradient.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

const PUFF_SIZE = 192;

/** Stamps a ball of real fire, or a plain glow where the graphics card cannot paint one. */
function puff({ ctx, time }: Frame, x: number, y: number, radius: number, alpha: number, turn: number): void {
  if (radius <= 0 || alpha <= 0) return;
  const flame = paintBlaze(PUFF_SIZE, PUFF_SIZE, { mode: 'ball', progress: 0, seconds: time / 1000, seed: 0 });
  if (!flame) return glow(ctx, x, y, radius, '255,130,25', alpha);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(flame, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

/** A ball of fire that swells, climbs and darkens. */
function explosion(frame: Frame, target: Point, since: number, seed: number): void {
  if (since < 0 || since > 900) return;
  const { ctx } = frame;
  const size = Math.max(target.w, target.h) * 1.35;
  const fade = clamp01((900 - since) / 520);
  const rand = seeded(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, target.x, target.y, size * (0.4 + since / 420), '255,190,70', 0.7 * clamp01(1 - since / 190));
  for (let i = 0; i < 16; i++) {
    const angle = rand() * TAU;
    const reach = size * (0.12 + rand() * 0.55) * clamp01(since / 260);
    const x = target.x + Math.cos(angle) * reach;
    const y = target.y + Math.sin(angle) * reach * 0.55 - since * (0.03 + rand() * 0.09);
    puff(frame, x, y, size * (0.26 + rand() * 0.3) * (0.5 + clamp01(since / 300) * 0.6), fade * 0.8, rand() * TAU + since / 900);
  }
  for (let ember = 0; ember < 26; ember++) {
    const angle = rand() * TAU;
    const speed = size * (0.0012 + rand() * 0.0028);
    ctx.fillStyle = `hsla(${18 + rand() * 34},100%,${62 + rand() * 25}%,${fade})`;
    ctx.beginPath();
    ctx.arc(
      target.x + Math.cos(angle) * since * speed,
      target.y + Math.sin(angle) * since * speed * 0.7 - since * 0.08 + since * since * 0.00018,
      (1.5 + rand() * 3.5) * fade,
      0,
      TAU
    );
    ctx.fill();
  }
  ctx.restore();
}

function strokeBolt(ctx: CanvasRenderingContext2D, path: Path2D, scale: number): void {
  for (const [width, style] of [
    [30, 'rgba(255,214,90,.2)'],
    [13, 'rgba(255,236,150,.6)'],
    [5, '#fff'],
  ] as const) {
    ctx.lineWidth = width * scale;
    ctx.strokeStyle = style;
    ctx.stroke(path);
  }
}

/** One bolt per zone, left to right, and each one blows its zone up. */
function drawLightning(frame: Frame): void {
  const { ctx, time, total, targets, sinceHit, width, height } = frame;
  ctx.fillStyle = `rgba(2,2,12,${0.66 * clamp01(time / 220) * clamp01((total - time) / 350)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  targets.forEach((target, i) => {
    const since = sinceHit[i];
    explosion(frame, target, since, i + 1);
    if (since < -70 || since > 430) return;
    const fade = clamp01((430 - since) / 180);
    const rand = seeded(i * 31 + Math.floor((since + 70) / 55) + 1);
    const startX = target.x + (rand() - 0.5) * 160;
    const bolt = new Path2D();
    bolt.moveTo(startX, -20);
    const segments = 11;
    for (let s = 1; s <= segments; s++) {
      const k = s / segments;
      const x = startX + (target.x - startX) * k + (s === segments ? 0 : (rand() - 0.5) * 80);
      const y = target.y * k;
      bolt.lineTo(x, y);
      if (rand() < 0.65 || s > segments - 2) continue;
      const side = rand() > 0.5 ? 1 : -1;
      const branch = new Path2D();
      branch.moveTo(x, y);
      branch.lineTo(x + side * (24 + rand() * 40), y + 26 + rand() * 24);
      branch.lineTo(x + side * (50 + rand() * 60), y + 62 + rand() * 40);
      ctx.globalAlpha = fade * 0.7;
      strokeBolt(ctx, branch, 0.5);
    }
    ctx.globalAlpha = fade;
    strokeBolt(ctx, bolt, 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(255,248,220,${clamp01(1 - Math.abs(since) / 90) * 0.3})`;
    ctx.fillRect(0, 0, width, height);
  });
}

function drawBurst(frame: Frame): void {
  frame.targets.forEach((target, i) => explosion(frame, target, frame.sinceHit[i], i + 21));
}

/** Where the black hole stands: at the far edge of the table, half hidden behind it. */
export function holePlace(board: Point): Point {
  const horizon = board.y - board.h / 2;
  // The arch of light must fit in the sky over the table
  const reach = Math.min(board.w * 0.46, Math.max(board.w * 0.34, horizon * 1.95));
  return { x: board.x, y: horizon - reach * 0.06, w: reach * 2, h: reach * 2 };
}

/** It rises like a black sun behind the rival's side, and everything on the table falls into it. */
function drawVortex({ ctx, time, total, targets, sinceHit, board, width, height }: Frame): void {
  const place = holePlace(board);
  const horizon = board.y - board.h / 2;
  const risen = 1 - (1 - clamp01(time / 900)) ** 3;
  const gone = clamp01((total - time) / 420);
  // It swallows itself at the end: a last blink, and nothing
  const size = place.w * risen * gone ** 2 * (1 + 0.05 * Math.sin(time / 90));
  const y = place.y + (1 - risen) * place.h * 0.4;

  const dark = ctx.createRadialGradient(place.x, y, 0, place.x, y, Math.hypot(width, height) * 0.8);
  dark.addColorStop(0, `rgba(14,8,4,${0.35 * risen * gone})`);
  dark.addColorStop(1, `rgba(1,1,2,${0.88 * risen * gone})`);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, width, height);

  // Threads of light torn from the table
  const rand = seeded(5);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 130; i++) {
    const fromX = board.x + (rand() - 0.5) * board.w * 1.15;
    const fromY = horizon + rand() * board.h;
    const k = ((time / (700 + rand() * 700) + rand()) % 1) ** 2;
    const bend = (rand() - 0.5) * board.w * 0.5;
    const at = (n: number) => [
      fromX + (place.x - fromX) * n + bend * n * (1 - n),
      fromY + (y - fromY) * n,
    ] as const;
    const alpha = Math.sin(Math.PI * k) * 0.55 * clamp01((time - 250) / 500) * gone;
    ctx.strokeStyle = `rgba(255,${214 - k * 70},${160 - k * 90},${alpha})`;
    ctx.lineWidth = 0.6 + 2 * (1 - k);
    ctx.beginPath();
    ctx.moveTo(...at(Math.max(0, k - 0.05 - 0.1 * k)));
    ctx.lineTo(...at(k));
    ctx.stroke();
  }
  // Each card gives a flash as it crosses the edge
  targets.forEach((_, i) => {
    const since = sinceHit[i] - SWALLOW_MS;
    if (since > -60 && since < 260) glow(ctx, place.x, horizon, place.w * 0.2, '255,190,110', (1 - Math.abs(since) / 260) * 0.7 * gone);
  });
  ctx.restore();

  const pixels = Math.round(Math.min(760, place.w * Math.min(devicePixelRatio, 1.5)));
  const picture = paintBlaze(pixels, pixels, { mode: 'hole', progress: 0, seconds: time / 1000, seed: 0 });
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, horizon + 4);
  ctx.clip();
  if (picture) ctx.drawImage(picture, place.x - size / 2, y - size / 2, size, size);
  else {
    glow(ctx, place.x, y, size * 0.4, '255,170,90', 0.9);
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(place.x, y, size * 0.13, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

const FIREBALL_GAP_MS = 75;
const FIREBALL_FLIGHT_MS = 560;

/** Fireballs by force: how many, and how big each one is. */
const FIREBALLS = [[0, 0], [1, 0.45], [2, 0.7], [4, 1], [7, 1.3]] as const;

/** Fireballs cross the whole table, from the caster's edge to the other player's side. */
function drawFire(frame: Frame): void {
  const { ctx, force, time, targets, sinceHit, board, width, height } = frame;
  const [balls, scale] = FIREBALLS[force];
  const landing = (ball: number) => (ball - (balls - 1) / 2) * Math.min(0.19, 0.8 / balls);
  const [target] = targets;
  const [since] = sinceHit;
  const fromY = board.y + (board.y - target.y) * 2.4;
  const goesAway = target.y < board.y;
  const unit = board.h * 0.2 * scale;
  const heat = since < 0 ? clamp01(time / 500) * 0.2 : 0.42 * clamp01(1 - since / 900);
  ctx.fillStyle = `rgba(150,20,0,${heat * Math.min(1.5, force * 0.38)})`;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let ball = 0; ball < balls; ball++) {
    const rand = seeded(ball + 11);
    const delay = ball * FIREBALL_GAP_MS;
    const landX = target.x + landing(ball) * target.w;
    const startX = board.x + (rand() - 0.5) * target.w * 0.5;
    for (let tail = 0; tail < 12; tail++) {
      const k = clamp01((time - delay - tail * 17) / FIREBALL_FLIGHT_MS);
      if (k <= 0 || k >= 1) continue;
      const size = unit * (goesAway ? 1.5 - k : 0.5 + k) * (1 - tail * 0.06);
      const lift = Math.sin(k * Math.PI) * unit * 1.1;
      const x = startX + (landX - startX) * k;
      const y = fromY + (target.y - fromY) * k - lift;
      if (tail === 0) glow(ctx, x, y, size * 1.5, '255,170,60', 0.4);
      puff(frame, x, y, size * 1.15, 0.9 - tail * 0.07, tail * 0.7 + ball);
    }
  }
  ctx.restore();
  for (let ball = 0; ball < balls; ball++) {
    const zone = { x: target.x + landing(ball) * target.w, y: target.y, w: unit * 1.4, h: unit * 1.4 };
    explosion(frame, zone, time - ball * FIREBALL_GAP_MS - FIREBALL_FLIGHT_MS, ball + 41);
  }
}

/** From a few drops of light to a pillar that floods the whole side. */
function drawHeal({ ctx, force, time, total, targets, board, width, height }: Frame): void {
  const fade = clamp01(time / 200) * clamp01((total - time) / 500);
  ctx.fillStyle = `rgba(215,255,225,${0.13 * force * clamp01(1 - Math.abs(time - 500) / 380)})`;
  ctx.fillRect(0, 0, width, height);
  for (const target of targets) {
    const rand = seeded(5);
    const climb = board.h * (0.3 + force * 0.16);
    const spread = target.w * (0.2 + force * 0.24);
    if (force >= 3) {
      const beam = spread * 0.5 * clamp01(time / 450) * fade;
      const light = ctx.createLinearGradient(target.x - beam, 0, target.x + beam, 0);
      light.addColorStop(0, 'rgba(120,255,190,0)');
      light.addColorStop(0.5, `rgba(255,255,225,${0.3 * (force - 2)})`);
      light.addColorStop(1, 'rgba(120,255,190,0)');
      ctx.fillStyle = light;
      ctx.fillRect(target.x - beam, 0, beam * 2, height);
    }
    for (let ring = 0; ring < force; ring++) {
      const k = clamp01((time - 250 - ring * 160) / 800);
      if (k <= 0 || k >= 1) continue;
      ctx.strokeStyle = `rgba(200,255,205,${(1 - k) * 0.9})`;
      ctx.lineWidth = 2 + force * 2 * (1 - k);
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, spread * k * 0.75, spread * k * 0.24, 0, 0, TAU);
      ctx.stroke();
    }
    for (let p = 0; p < 12 + force * force * 13; p++) {
      const x = target.x + (rand() - 0.5) * spread;
      const rise = (time * (0.16 + rand() * 0.3) + rand() * climb) % climb;
      const size = (2 + rand() * 5) * (0.6 + force * 0.32);
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,240,170' : '150,255,200'},${fade * (1 - rise / climb)})`;
      const y = target.y + target.h / 2 - rise;
      ctx.fillRect(x - size / 6, y - size, size / 3, size * 2);
      ctx.fillRect(x - size, y - size / 6, size * 2, size / 3);
    }
  }
}

// Local coordinates run from the handle (0) to the tip (1). The vane bends as it touches the cards.
function feather(ctx: CanvasRenderingContext2D, bend: number): void {
  const shaft = (n: number) => [0.14 * Math.sin(n * 3.4) - bend * n * n, -n] as const;
  const rand = seeded(4);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const silk = ctx.createLinearGradient(0, -0.1, 0, -1);
    silk.addColorStop(0, '#838ad1');
    silk.addColorStop(0.32, side < 0 ? '#87c4e4' : '#c8e4ff');
    silk.addColorStop(0.75, side < 0 ? '#defff8' : '#fffce4');
    silk.addColorStop(1, '#a4eeff');
    let split = 0;
    for (let i = 0; i < 96; i++) {
      const t = i / 96;
      const n = 0.13 + 0.87 * t;
      const [x, y] = shaft(n);
      if (rand() < 0.055) split = 0.45;
      split *= 0.77;
      const width = (side < 0 ? 0.2 : 0.15) * Math.sin(Math.PI * t) ** 0.65 * (1 - split);
      const lift = Math.min(width * (0.62 + 0.6 * t), (1 - n) * 0.86);
      const [edge] = shaft(n + lift);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + side * width * 0.67, y - lift * 0.05, edge + side * width, y - lift);
      ctx.strokeStyle = silk;
      ctx.lineWidth = 0.015;
      ctx.stroke();
      ctx.strokeStyle = i % 3 ? 'rgba(23,64,126,0.2)' : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 0.003;
      ctx.stroke();
    }
  }
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.moveTo(...shaft(i / 24));
    ctx.lineTo(...shaft((i + 1) / 24));
    ctx.strokeStyle = i < 4 ? '#ffcf64' : '#fffef4';
    ctx.lineWidth = 0.024 * (1 - i / 25);
    ctx.stroke();
  }
}

/** The broad part of the feather makes contact on the same clock that kicks each card off the table. */
function drawWind({ ctx, time, total, targets, sinceHit, calm }: Frame): void {
  const first = targets[0];
  const last = targets[targets.length - 1];
  const direction = last.x < first.x ? -1 : 1;
  const across = sinceHit[0] / FX.wind.stepMs;
  const pitch = targets.length > 1 ? (last.x - first.x) / (targets.length - 1) : first.w * 1.6;
  const progress = clamp01(across / Math.max(1, targets.length - 1));
  const lift = clamp01(Math.max(-sinceHit[0], sinceHit[targets.length - 1]) / 350);
  const length = Math.max(first.w, first.h) * 2.35;
  const fade = clamp01(time / 200) * clamp01((total - time - 200) / 340);

  targets.forEach((target, i) => {
    const k = sinceHit[i] / 600;
    if (k < 0 || k > 1 || target.empty) return;
    glow(ctx, target.x, target.y, target.w * 1.2, '117,232,255', (1 - k) ** 3);
    if (calm) return;
    const rand = seeded(i + 3);
    for (let j = 0; j < 22; j++) {
      const x = target.x + direction * target.w * ((rand() - 0.5) + k * (1 + rand() * 2));
      const y = target.y + target.h * (rand() - 0.5 - k * (0.3 + rand()) + 0.5 * k * k);
      ctx.fillStyle = j % 3 ? `rgba(200,252,255,${1 - k})` : `rgba(255,216,129,${1 - k})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 0.012 * length, 0.004 * length, j + k * 4, 0, TAU);
      ctx.fill();
    }
  });

  if (fade <= 0) return;
  const x = calm ? (first.x + last.x) / 2 : first.x + pitch * across;
  const y = first.y + (last.y - first.y) * progress;
  const press = calm ? 0 : 1 - lift * lift;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y - length * (1 - press) * 0.12);
  ctx.scale(direction * length, length);
  ctx.rotate(calm ? -0.35 : -0.78 + 0.45 * progress + 0.32 * lift);
  ctx.translate(-0.02, 0.68);
  ctx.shadowColor = 'rgba(0,12,35,0.5)';
  ctx.shadowOffsetY = length * 0.045;
  ctx.shadowBlur = length * 0.03;
  // One soft shadow for the whole plume, independent of the number of barbs.
  ctx.fillStyle = '#9ec2dc';
  ctx.beginPath();
  ctx.ellipse(0.045, -0.54, 0.1, 0.32, 0.13, 0, TAU);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  feather(ctx, 0.14 * press);
  ctx.restore();
}

/** A magic circle closes over each monster in turn. */
function drawCurse({ ctx, targets, sinceHit }: Frame): void {
  targets.forEach((target, i) => {
    const since = sinceHit[i];
    if (since < -300 || since > 750) return;
    const fade = clamp01((since + 300) / 200) * clamp01((750 - since) / 300);
    const radius = target.h * (since < 0 ? 0.62 - since / 420 : 0.62);
    glow(ctx, target.x, target.y, radius * 1.5, '110,220,235', fade * (since > 0 ? 0.5 : 0.2));
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.rotate(since / 260);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#c9fbff';
    ctx.shadowColor = '#41d6e8';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    for (const scale of [1, 0.8, 0.36]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * scale, 0, TAU);
      ctx.stroke();
    }
    // Two crossed triangles between the inner rings
    for (const turn of [0, Math.PI]) {
      ctx.beginPath();
      for (let corner = 0; corner < 3; corner++) {
        const angle = turn + (corner * TAU) / 3;
        ctx.lineTo(Math.cos(angle) * radius * 0.8, Math.sin(angle) * radius * 0.8);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  });
}
