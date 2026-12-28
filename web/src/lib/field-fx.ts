/** Canvas drawings for spells and traps that strike the board. */

export type FxKind = 'lightning' | 'vortex' | 'fire' | 'heal' | 'wind' | 'swords' | 'beam' | 'curse' | 'blast';

export interface Point {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Frame {
  ctx: CanvasRenderingContext2D;
  /** Milliseconds since the effect started. */
  time: number;
  targets: Point[];
  board: Point;
  width: number;
  height: number;
}

/** `impactMs` is when the hit lands; the board reacts at that moment. */
export const FX: Record<FxKind, { impactMs: number; totalMs: number; draw: (frame: Frame) => void }> = {
  lightning: { impactMs: 750, totalMs: 1500, draw: drawLightning },
  vortex: { impactMs: 950, totalMs: 1700, draw: drawVortex },
  fire: { impactMs: 750, totalMs: 1400, draw: drawFire },
  heal: { impactMs: 350, totalMs: 1300, draw: drawHeal },
  wind: { impactMs: 600, totalMs: 1200, draw: drawWind },
  swords: { impactMs: 1000, totalMs: 1700, draw: drawSwords },
  beam: { impactMs: 600, totalMs: 1250, draw: drawBeam },
  curse: { impactMs: 550, totalMs: 1200, draw: drawCurse },
  blast: { impactMs: 180, totalMs: 850, draw: drawBlast },
};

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

function strokeBolt(ctx: CanvasRenderingContext2D, path: Path2D, scale: number): void {
  for (const [width, style] of [
    [20, 'rgba(90,130,255,.22)'],
    [9, 'rgba(150,190,255,.6)'],
    [3.2, '#fff'],
  ] as const) {
    ctx.lineWidth = width * scale;
    ctx.strokeStyle = style;
    ctx.stroke(path);
  }
}

function drawLightning({ ctx, time, targets, width, height }: Frame): void {
  ctx.fillStyle = `rgba(4,4,20,${0.62 * clamp01(time / 250) * clamp01((1500 - time) / 300)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  targets.forEach((target, i) => {
    const local = time - 480 - i * 110;
    if (local < 0 || local > 560) return;
    const fade = clamp01((560 - local) / 260);
    const rand = seeded(i * 31 + Math.floor(local / 60) + 1);
    const startX = target.x + (rand() - 0.5) * 220;
    const bolt = new Path2D();
    bolt.moveTo(startX, -20);
    const segments = 13;
    for (let s = 1; s <= segments; s++) {
      const k = s / segments;
      const wobble = s === segments ? 0 : (rand() - 0.5) * 76;
      const x = startX + (target.x - startX) * k + wobble;
      const y = target.y * k;
      bolt.lineTo(x, y);
      if (rand() > 0.68 && s < segments - 1) {
        const side = rand() > 0.5 ? 1 : -1;
        const branch = new Path2D();
        branch.moveTo(x, y);
        branch.lineTo(x + side * (24 + rand() * 40), y + 26 + rand() * 24);
        branch.lineTo(x + side * (50 + rand() * 60), y + 62 + rand() * 40);
        ctx.globalAlpha = fade * 0.7;
        strokeBolt(ctx, branch, 0.45);
      }
    }
    ctx.globalAlpha = fade;
    strokeBolt(ctx, bolt, 1);
    ctx.globalAlpha = 1;
    glow(ctx, target.x, target.y, target.h * (0.8 + local / 500), '130,170,255', fade);
  });
  const flash = clamp01(1 - Math.abs(time - 500) / 130);
  ctx.fillStyle = `rgba(225,235,255,${flash * 0.5})`;
  ctx.fillRect(0, 0, width, height);
}

function drawVortex({ ctx, time, targets, board, width, height }: Frame): void {
  const { x, y } = board;
  const size = clamp01(time / 500) * clamp01((1700 - time) / 350);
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
      const k = clamp01((time - 550 - rand() * 420) / 480);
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

function drawFire({ ctx, time, targets, height }: Frame): void {
  targets.forEach((target, i) => {
    const fromY = target.y < height / 2 ? height * 0.8 : height * 0.15;
    const rand = seeded(i + 11);
    for (let ball = 0; ball < 5; ball++) {
      const sway = (rand() - 0.5) * 300;
      const k = clamp01((time - ball * 70) / 520);
      const landX = target.x + (rand() - 0.5) * target.w * 0.6;
      if (k <= 0 || k >= 1) continue;
      for (let tail = 0; tail < 9; tail++) {
        const back = Math.max(0, k - tail * 0.028);
        const x = landX + sway * (1 - back);
        glow(ctx, x, fromY + (target.y - fromY) * back, 34 - tail * 3, '255,110,20', 0.75 - tail * 0.075);
      }
    }
    const boom = time - 520;
    if (boom <= 0) return;
    const fade = clamp01(1 - boom / 850);
    glow(ctx, target.x, target.y, 60 + boom * 0.22, '255,120,20', fade);
    for (let p = 0; p < 46; p++) {
      const angle = rand() * TAU;
      const speed = 0.08 + rand() * 0.26;
      const x = target.x + Math.cos(angle) * boom * speed;
      const y = target.y + Math.sin(angle) * boom * speed - boom * 0.09;
      ctx.fillStyle = `hsla(${12 + rand() * 38},100%,${55 + rand() * 20}%,${fade})`;
      ctx.beginPath();
      ctx.arc(x, y, (2 + rand() * 6) * fade, 0, TAU);
      ctx.fill();
    }
  });
}

function drawHeal({ ctx, time, targets }: Frame): void {
  const fade = clamp01(time / 200) * clamp01((1300 - time) / 400);
  targets.forEach((target, i) => {
    glow(ctx, target.x, target.y, target.w * 0.7, '90,255,170', fade * 0.45);
    const rand = seeded(i + 5);
    for (let p = 0; p < 40; p++) {
      const x = target.x + (rand() - 0.5) * target.w * 1.15;
      const rise = (time * (0.06 + rand() * 0.12) + rand() * 120) % 170;
      const size = 3 + rand() * 7;
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,236,150' : '130,255,190'},${fade * (1 - rise / 170)})`;
      const y = target.y + target.h / 2 + 24 - rise;
      ctx.fillRect(x - size / 6, y - size, size / 3, size * 2);
      ctx.fillRect(x - size, y - size / 6, size * 2, size / 3);
    }
  });
}

function drawWind({ ctx, time, targets, width }: Frame): void {
  const top = Math.min(...targets.map((t) => t.y - t.h));
  const span = Math.max(...targets.map((t) => t.y + t.h)) - top;
  const rand = seeded(8);
  ctx.lineCap = 'round';
  for (let p = 0; p < 90; p++) {
    const x = -200 + (time - rand() * 420) * (1.2 + rand() * 1.5) * (width / 1000);
    const y = top + rand() * span + Math.sin(x / 90 + p) * 14;
    const isFeather = p % 4 === 0;
    const alpha = clamp01((1200 - time) / 300) * (0.35 + rand() * 0.5);
    ctx.strokeStyle = isFeather ? `rgba(255,190,225,${alpha})` : `rgba(215,255,240,${alpha * 0.7})`;
    ctx.lineWidth = isFeather ? 7 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 24, y - 9, x - (isFeather ? 46 : 130), y + (isFeather ? 7 : 0));
    ctx.stroke();
  }
}

function drawSwords({ ctx, time, targets }: Frame): void {
  const fade = clamp01((1700 - time) / 350);
  targets.forEach((target, i) => {
    const k = clamp01((time - 100 - i * 130) / 300);
    if (k <= 0) return;
    const length = target.h * 1.25;
    const tip = target.y + target.h * 0.42;
    const y = tip - length - (1 - k * k) * (tip + 80);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(target.x, y);
    ctx.shadowColor = '#8fe3ff';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#f0fdff';
    const w = target.w * 0.1;
    ctx.beginPath();
    ctx.moveTo(-w, length * 0.26);
    ctx.lineTo(w, length * 0.26);
    ctx.lineTo(w * 0.8, length * 0.88);
    ctx.lineTo(0, length);
    ctx.lineTo(-w * 0.8, length * 0.88);
    ctx.fill();
    ctx.fillStyle = '#ffd96b';
    ctx.fillRect(-w * 3.4, length * 0.2, w * 6.8, length * 0.06);
    ctx.fillRect(-w * 0.6, 0, w * 1.2, length * 0.2);
    ctx.restore();
    if (k === 1) glow(ctx, target.x, tip, target.w * 0.7, '143,227,255', fade * 0.6);
  });
}

function drawBeam({ ctx, time, targets }: Frame): void {
  const fade = clamp01(time / 200) * clamp01((1250 - time) / 400);
  for (const target of targets) {
    const w = target.w * (0.25 + clamp01((time - 250) / 300) * 0.85);
    const gradient = ctx.createLinearGradient(target.x - w / 2, 0, target.x + w / 2, 0);
    gradient.addColorStop(0, 'rgba(255,214,110,0)');
    gradient.addColorStop(0.5, `rgba(255,250,225,${fade * 0.95})`);
    gradient.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(target.x - w / 2, 0, w, target.y + target.h / 2);
    glow(ctx, target.x, target.y + target.h * 0.4, target.w * 0.9, '255,205,90', fade * 0.8);
  }
}

function drawCurse({ ctx, time, targets }: Frame): void {
  const fade = clamp01(time / 150) * clamp01((1200 - time) / 400);
  for (const target of targets) {
    glow(ctx, target.x, target.y, target.w * 0.8, '150,30,210', fade * 0.4);
    for (let ring = 0; ring < 4; ring++) {
      const k = ((time + ring * 170) % 680) / 680;
      ctx.lineWidth = 5;
      ctx.strokeStyle = `rgba(205,80,255,${fade * k})`;
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, target.w * (1.3 - k), target.h * (0.95 - k * 0.75), time / 400, 0, TAU);
      ctx.stroke();
    }
  }
}

function drawBlast({ ctx, time, targets }: Frame): void {
  const fade = clamp01(1 - time / 850);
  targets.forEach((target, i) => {
    glow(ctx, target.x, target.y, target.h * (0.4 + time / 420), '255,70,160', fade);
    const rand = seeded(i + 21);
    for (let p = 0; p < 30; p++) {
      const angle = rand() * TAU;
      const distance = time * (0.12 + rand() * 0.32);
      ctx.strokeStyle = `rgba(255,${120 + rand() * 120},220,${fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(target.x + Math.cos(angle) * distance, target.y + Math.sin(angle) * distance);
      ctx.lineTo(target.x + Math.cos(angle) * (distance + 20), target.y + Math.sin(angle) * (distance + 20));
      ctx.stroke();
    }
  });
}
