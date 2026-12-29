/** Canvas drawings for spells and traps that strike the board. */

import { paintBlaze } from './blaze';

export type FxKind = 'lightning' | 'vortex' | 'fire' | 'heal' | 'wind' | 'curse' | 'burst';

export interface Point {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Frame {
  ctx: CanvasRenderingContext2D;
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
  vortex: { impactMs: 850, stepMs: 90, tailMs: 850, draw: drawVortex },
  fire: { impactMs: 640, stepMs: 0, tailMs: 1250, draw: drawFire },
  heal: { impactMs: 500, stepMs: 0, tailMs: 1000, draw: drawHeal },
  wind: { impactMs: 450, stepMs: 190, tailMs: 600, draw: drawWind },
  curse: { impactMs: 350, stepMs: 230, tailMs: 750, draw: drawCurse },
  burst: { impactMs: 120, stepMs: 190, tailMs: 900, draw: drawBurst },
};

export function hitTime(kind: FxKind, index: number): number {
  return FX[kind].impactMs + FX[kind].stepMs * index;
}

export function totalTime(kind: FxKind, targets: number): number {
  return hitTime(kind, targets - 1) + FX[kind].tailMs;
}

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

function drawVortex({ ctx, time, total, targets, sinceHit, board, width, height }: Frame): void {
  const { x, y } = board;
  const size = clamp01(time / 500) * clamp01((total - time) / 350);
  const radius = Math.min(board.w, board.h) * 0.3 * size;
  ctx.fillStyle = `rgba(3,0,10,${0.66 * size})`;
  ctx.fillRect(0, 0, width, height);
  for (let ring = 0; ring < 9; ring++) {
    ctx.lineWidth = 9 - ring * 0.7;
    ctx.strokeStyle = `hsla(${268 + ring * 7},92%,${74 - ring * 5}%,${size * (0.9 - ring * 0.085)})`;
    const start = time / (120 + ring * 26) + ring;
    ctx.beginPath();
    ctx.ellipse(x, y, radius * (1.05 + ring * 0.2), radius * (0.62 + ring * 0.12), 0.25, start, start + 4.1);
    ctx.stroke();
  }
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.6, 0.25, 0, TAU);
  ctx.fill();
  targets.forEach((target, i) => {
    const rand = seeded(i + 3);
    for (let p = 0; p < 26; p++) {
      const k = clamp01((sinceHit[i] + 120 - rand() * 300) / 480);
      const swirl = (1 - k) * k * 190 * (rand() - 0.3);
      const px = target.x + (rand() - 0.5) * target.w;
      const py = target.y + (rand() - 0.5) * target.h;
      if (k <= 0 || k >= 1) continue;
      ctx.fillStyle = `rgba(214,170,255,${1 - k * 0.6})`;
      ctx.beginPath();
      ctx.arc(px + (x - px) * k * k + swirl, py + (y - py) * k * k - swirl, 3.6 * (1 - k * 0.6), 0, TAU);
      ctx.fill();
    }
  });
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

/** A giant feather sweeps the whole row, zone by zone. */
function drawWind({ ctx, time, total, targets, sinceHit, width }: Frame): void {
  const first = targets[0];
  const last = targets[targets.length - 1];
  const direction = last.x < first.x ? -1 : 1;
  const fade = clamp01((total - time) / 300);
  const rand = seeded(8);
  ctx.lineCap = 'round';
  for (let p = 0; p < 60; p++) {
    const travelled = -200 + (time - rand() * 420) * (0.9 + rand() * 1.2) * (width / 1000);
    const x = direction > 0 ? travelled : width - travelled;
    const y = first.y + (rand() - 0.5) * first.h * 3 + Math.sin(travelled / 90 + p) * 14;
    ctx.strokeStyle = `rgba(215,255,240,${fade * (0.2 + rand() * 0.4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - direction * 130, y);
    ctx.stroke();
  }

  const sweep = sinceHit[0] / Math.max(1, sinceHit[0] - sinceHit[targets.length - 1]);
  const reach = targets.length > 1 ? last.x - first.x : 0;
  const x = first.x + (targets.length > 1 ? sweep * reach : sinceHit[0] * 0.6);
  const length = first.h * 3;
  ctx.save();
  ctx.globalAlpha = fade * clamp01(time / 200);
  ctx.translate(x, first.y + first.h * 0.3);
  ctx.rotate(direction * (0.5 + Math.sin(time / 130) * 0.22));
  const plume = ctx.createLinearGradient(-length * 0.16, 0, length * 0.16, 0);
  plume.addColorStop(0, '#2f7f8f');
  plume.addColorStop(0.5, '#d9fbff');
  plume.addColorStop(1, '#3f9fb0');
  ctx.fillStyle = plume;
  ctx.shadowColor = '#9ff3ff';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-length * 0.26, -length * 0.35, -length * 0.16, -length * 0.8, length * 0.04, -length);
  ctx.bezierCurveTo(length * 0.2, -length * 0.75, length * 0.2, -length * 0.3, 0, 0);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#1d5561';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, length * 0.14);
  ctx.quadraticCurveTo(-length * 0.03, -length * 0.5, length * 0.04, -length * 0.96);
  ctx.stroke();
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
