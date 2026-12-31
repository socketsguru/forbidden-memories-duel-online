/** Fire and light painted pixel by pixel on the graphics card: a card that burns, a blow that bursts, a ball of fire, a black hole, Exodia waking up. */

export type BlazeMode = 'burn' | 'blast' | 'ball' | 'hole' | 'titan';

interface BlazeFrame {
  mode: BlazeMode;
  /** From 0 to 1, how far the effect has gone. */
  progress: number;
  seconds: number;
  /** So two fires are never the same. */
  seed: number;
  /** From 1 to 4; for the titan, from 0 to 1, how much power it has gathered. */
  force?: number;
  /** The picture that burns. */
  card?: HTMLImageElement;
}

/** The canvas is bigger than the card, so the flames have room: these are fractions of the card on each side. */
export const BURN_MARGIN = { x: 0.35, top: 0.5, bottom: 0.14 };
const MODES: BlazeMode[] = ['burn', 'blast', 'ball', 'hole', 'titan'];

const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() { at = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform int mode;
uniform float progress, seconds, seed, force, hasCard;
uniform sampler2D card;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += size * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.7;
    size *= 0.5;
  }
  return sum;
}
/** What glowing gas looks like as it gets hotter. */
vec3 blackbody(float heat) {
  vec3 color = mix(vec3(0.0), vec3(0.55, 0.04, 0.0), smoothstep(0.0, 0.25, heat));
  color = mix(color, vec3(1.0, 0.34, 0.03), smoothstep(0.2, 0.5, heat));
  color = mix(color, vec3(1.0, 0.77, 0.25), smoothstep(0.45, 0.75, heat));
  return mix(color, vec3(1.0, 0.98, 0.86), smoothstep(0.72, 1.0, heat));
}

vec4 burn() {
  vec2 margin = vec2(${BURN_MARGIN.x}, ${BURN_MARGIN.bottom});
  // The card goes from 0 to 1 in both directions
  vec2 p = at * vec2(1.0 + 2.0 * margin.x, 1.0 + margin.y + ${BURN_MARGIN.top}) - margin;
  float front = -0.16 + 1.5 * pow(progress, 1.15);
  vec2 drift = vec2(p.x * 2.6 + seed, p.y * 2.7);

  // The paper: it chars, glows along a ragged edge and is gone
  float ragged = (fbm(p * vec2(5.0, 7.0) + seed) - 0.5) * 0.34 + (noise(p * 38.0 + seed) - 0.5) * 0.035;
  float left = p.y - front + 0.1 + ragged;
  vec4 paper = vec4(0.0);
  if (hasCard > 0.5 && p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0 && left > 0.0) {
    vec2 rim = max(abs(p - 0.5) - vec2(0.455, 0.469), 0.0) / vec2(0.045, 0.031);
    float inside = 1.0 - smoothstep(0.9, 1.05, length(rim));
    vec3 print = texture2D(card, vec2(p.x, 1.0 - p.y)).rgb;
    print = mix(vec3(0.035, 0.02, 0.015), print, smoothstep(0.012, 0.17, left));
    print *= 1.0 + 0.7 * vec3(1.0, 0.5, 0.15) * (1.0 - smoothstep(0.05, 0.6, left)) * smoothstep(0.0, 0.1, progress);
    print += vec3(1.0, 0.42, 0.06) * (1.0 - smoothstep(0.0, 0.028, left)) * 1.6;
    paper = vec4(print, 1.0) * inside;
  }

  // The flames: gas that rises in tongues, folding over itself
  float rise = seconds * 2.1;
  vec2 warp = vec2(fbm(drift * 1.3 + vec2(0.0, -rise * 0.8)), fbm(drift * 1.3 + vec2(5.2, -rise * 0.9)));
  float body = fbm(drift * vec2(1.25, 0.95) + warp * 1.25 + vec2(0.0, -rise));
  float tongues = fbm(vec2(p.x * 5.5 + seed * 2.0, p.y * 1.5 - rise * 1.35) + warp * 0.7);
  float above = p.y - front;
  float reach = 0.18 + 0.62 * tongues;
  float top = 1.0 - smoothstep(-0.12, reach, above);
  float base = smoothstep(-0.95, -0.12, above + (body - 0.5) * 0.8);
  float sides = smoothstep(-0.2, 0.09, p.x + (body - 0.5) * 0.28) * (1.0 - smoothstep(0.91, 1.2, p.x + (body - 0.5) * 0.28));
  float life = smoothstep(0.0, 0.07, progress) * (1.0 - smoothstep(0.78, 1.0, progress));
  float ground = smoothstep(-margin.y, 0.03, p.y + (tongues - 0.5) * 0.2);
  float shape = top * base * sides * life * ground;
  // Fine threads inside the flame, so it never looks like a flat stain
  float threads = fbm(vec2(p.x * 9.0 + seed, p.y * 4.2 - rise * 2.0) + warp * 2.2);
  float gas = smoothstep(0.2, 0.78, body * 0.62 + threads * 0.42);
  float heat = clamp(shape * (0.24 + 0.98 * gas) - (1.0 - shape) * 0.2, 0.0, 1.0);
  vec3 fire = blackbody(heat);
  float cover = smoothstep(0.05, 0.42, heat);

  // Smoke where it has already burnt
  float smoke = smoothstep(0.42, 0.85, fbm(drift * 1.1 + warp + vec2(0.0, -rise * 0.55))) * sides * life
    * smoothstep(0.1, 0.7, -above) * 0.4;

  // Embers fly off and die on their way up
  vec3 embers = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    vec2 grid = vec2(p.x * (9.0 + layer * 4.0) + sin(p.y * 7.0 + layer * 2.0 + seconds * 2.0) * 0.4, p.y * (6.0 + layer * 2.0) - seconds * (4.5 + layer * 1.6));
    vec2 cell = floor(grid), spot = fract(grid) - 0.5;
    float luck = hash(cell + seed + layer * 17.0);
    float dot_ = 1.0 - smoothstep(0.02, 0.13, length(spot - (vec2(hash(cell + 3.1), hash(cell + 9.7)) - 0.5) * 0.6));
    embers += vec3(1.0, 0.55, 0.14) * dot_ * step(0.86, luck) * smoothstep(-0.5, 0.1, above) * (1.0 - smoothstep(0.35, 0.95, above)) * life * sides;
  }

  vec4 color = paper;
  color = mix(color, vec4(vec3(0.1, 0.085, 0.08), 1.0), smoke);
  color = vec4(color.rgb * (1.0 - cover * 0.75) + fire, max(color.a, cover));
  color.rgb += embers;
  return vec4(color.rgb, clamp(max(color.a, max(embers.r, 0.0)), 0.0, 1.0));
}

/** White light that breaks into rays and dies out in red, like the direct attacks of the original. */
vec4 blast() {
  vec2 p = at * 2.0 - 1.0;
  float far = length(p), angle = atan(p.y, p.x);
  float grown = 1.0 - pow(1.0 - progress, 3.0);
  float rays = pow(noise(vec2(angle * 9.0 + seed, seed)) * 0.6 + noise(vec2(angle * 27.0, seed + 3.0)) * 0.4, 2.2);
  float core = exp(-far * (3.2 + progress * 16.0) / (0.45 + force * 0.16));
  float beams = rays * exp(-far * (1.5 + progress * 4.5)) * (1.0 + force * 0.4) * smoothstep(0.0, 0.05, grown - far * 0.6);
  float ring = exp(-pow((far - grown * 0.95) * (15.0 - force * 2.0), 2.0)) * (1.0 - progress);
  float haze = fbm(p * 3.0 * (1.0 - progress * 0.4) + seed) * exp(-far * 2.6) * smoothstep(0.1, 0.45, progress);
  float power = (core * 2.4 + beams * 2.6 + ring * 0.8 + haze * 1.5) * (1.0 - smoothstep(0.55, 1.0, progress)) * (1.0 - smoothstep(0.7, 1.0, far));
  vec3 color = mix(vec3(1.0, 0.94, 0.9), vec3(1.0, 0.16, 0.05), smoothstep(0.1, 0.6, progress)) * power;
  color += vec3(1.0) * smoothstep(1.0, 2.2, power);
  color = min(color, 1.0);
  return vec4(color, max(color.r, max(color.g, color.b)));
}

/** A ball of fire alone, to be stamped as many times as an explosion needs. */
vec4 ball() {
  vec2 p = at * 2.0 - 1.0;
  vec2 turn = vec2(fbm(p * 1.7 + seconds * 0.9), fbm(p * 1.7 + 4.0 - seconds * 0.8));
  float body = fbm(p * 2.3 + turn * 2.2 + vec2(0.0, -seconds * 1.3));
  float edge = 1.0 - smoothstep(0.2, 0.95, length(p) + (body - 0.5) * 0.95);
  float threads = fbm(p * 5.0 + turn * 3.0 - seconds);
  float heat = clamp(edge * (0.12 + smoothstep(0.2, 0.8, body * 0.6 + threads * 0.45) * 0.95), 0.0, 1.0);
  return vec4(blackbody(heat), smoothstep(0.05, 0.4, heat));
}

/** Gas in orbit, faster the closer it is. Two rings take turns, so the swirl never winds up into lines. */
float gas(float far, float angle) {
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    float turn = fract(seconds * 0.22 + float(i) * 0.5);
    float a = angle + (turn + 3.0) * 1.1 / (far + 0.12);
    vec2 q = vec2(cos(a), sin(a)) * far;
    float streaks = fbm(vec2(far * 30.0, 2.0) + q * 2.2 + float(i) * 9.0);
    sum += (0.3 + 0.7 * smoothstep(0.3, 0.7, streaks)) * (1.0 - abs(2.0 * turn - 1.0));
  }
  return sum;
}

/**
 * A black hole as in Interstellar: every pixel follows its own ray of light, which the hole bends.
 * That alone raises the far side of the disk over the shadow. One unit is the radius of the hole.
 */
vec4 hole() {
  const float INNER = 2.4, OUTER = 8.6, CAMERA = 22.0, NEAR = 12.0;
  vec2 p = (at * 2.0 - 1.0) * 10.0;
  // The camera looks at the disk almost from its edge, and a little leaned
  p = mat2(0.996, 0.087, -0.087, 0.996) * p;
  vec3 eye = vec3(0.0, 0.105, -0.9945), up = vec3(0.0, 0.9945, 0.105);
  vec3 ray = normalize(-eye * CAMERA + vec3(p.x, 0.0, 0.0) + up * p.y);
  // Far from the hole light goes straight: that part is skipped
  vec3 spot = eye * CAMERA + ray * (CAMERA - NEAR);
  vec3 spin = cross(spot, ray);
  float bend = -1.5 * dot(spin, spin);

  vec3 light = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < 110; i++) {
    float far = length(spot);
    if (far < 1.02) { cover = 1.0; break; }
    if (cover > 0.98 || (far > NEAR && dot(spot, ray) > 0.0)) break;
    float stride = clamp(far * 0.11, 0.06, 0.9);
    ray += spot * (bend / pow(far, 5.0)) * stride;
    vec3 next = spot + ray * stride;
    if (spot.y * next.y < 0.0) {
      vec3 hit = mix(spot, next, spot.y / (spot.y - next.y));
      float reach = length(hit.xz);
      if (reach > INNER && reach < OUTER) {
        float outward = (reach - INNER) / (OUTER - INNER);
        float body = smoothstep(0.0, 0.05, outward) * pow(1.0 - outward, 1.5) * gas(reach / OUTER, atan(hit.z, hit.x));
        // The side that comes towards us shines more
        float power = body * (1.0 - 0.28 * hit.x / reach) * mix(4.4, 1.5, sqrt(outward));
        vec3 warm = mix(vec3(1.0, 0.86, 0.66), vec3(1.0, 0.42, 0.12), smoothstep(0.0, 0.85, outward));
        light += (1.0 - cover) * warm * power;
        cover += (1.0 - cover) * min(0.92, body * 1.5);
      }
    }
    spot = next;
  }
  float far = length(p);
  float haze = 0.34 * exp(-max(0.0, far - 2.6) * 0.62) * (1.0 - cover);
  vec3 color = 1.0 - exp(-(light + vec3(1.0, 0.62, 0.32) * haze) * 1.25);
  float edge = 1.0 - smoothstep(8.6, 9.9, far);
  return vec4(color, clamp(max(cover, haze), 0.0, 1.0)) * edge;
}

/** The face printed on the card steps out of the dark: first the eyes, then the gold, lit by the fire around it. */
vec4 titan() {
  vec2 p = at * 2.0 - 1.0;
  float shown = smoothstep(0.22, 0.85, progress);
  float far = length(p * vec2(1.0, 0.94));
  float rise = seconds * 1.5;
  vec2 warp = vec2(fbm(p * 2.0 + vec2(0.0, -rise * 0.7)), fbm(p * 2.0 + vec2(5.2, -rise * 0.8)));
  float ragged = fbm(p * 2.6 + warp * 1.4 + vec2(0.0, -rise));

  // The picture of the card fills a square of it; it comes closer as it wakes up
  vec2 q = p * (1.2 - 0.16 * smoothstep(0.0, 1.0, progress));
  vec2 spot = vec2(0.501 + q.x * 0.382, 0.4435 - q.y * 0.2616);
  vec3 print = texture2D(card, spot).rgb;
  // The sky behind it is blue, and everything else is not
  float solid = smoothstep(-0.34, -0.1, print.r - print.b);
  float shade = dot(print, vec3(0.3, 0.59, 0.11));
  float mask = (1.0 - smoothstep(0.56, 0.9, far + (ragged - 0.5) * 0.55)) * solid * (1.0 - smoothstep(0.93, 0.98, max(abs(q.x), abs(q.y))));
  float lit = smoothstep(0.0, 0.35, shown * 1.45 - (1.0 - shade) * 0.55 - ragged * 0.4);
  float flicker = 0.86 + 0.28 * noise(vec2(seconds * 7.0, 3.0));
  // Fire from below, and the power gathered in front of its mouth
  vec2 mouth = q - vec2(0.015, -0.08);
  float glare = force * exp(-length(mouth) * 2.6);
  vec3 face = pow(print, vec3(1.35)) * (0.5 + 0.75 * smoothstep(0.7, -0.9, q.y)) * flicker * vec3(1.18, 0.98, 0.8);
  face *= 1.0 + glare * 2.2;

  float heat = (1.0 - smoothstep(0.5, 1.0, far + (ragged - 0.5) * 0.75)) * (0.25 + ragged * 0.95) * smoothstep(0.1, 0.5, progress);
  vec3 fire = blackbody(clamp(heat, 0.0, 1.0)) * (1.0 - mask * lit);
  vec3 color = mix(fire * 0.85, face, mask * lit);

  // The eyes open before anything else can be seen
  float open = smoothstep(0.04, 0.2, progress);
  for (int i = 0; i < 2; i++) {
    vec2 eye = q - vec2(i == 0 ? -0.088 : 0.108, 0.092);
    eye.y -= abs(q.x - 0.01) * 0.25 - 0.024;
    float glow = exp(-length(eye * vec2(1.0, 2.6)) * 34.0) * 1.8 + exp(-length(eye * vec2(0.55, 1.5)) * 13.0) * 0.55;
    color += vec3(1.0, 0.16, 0.1) * glow * open * (1.0 + force) + vec3(1.0, 0.8, 0.7) * smoothstep(0.9, 1.7, glow) * open;
  }

  float ball = force * (exp(-pow(length(mouth) / (0.05 + 0.22 * force), 2.0)) * 1.6 + exp(-length(mouth) * 4.5) * 0.8);
  float rays = pow(noise(vec2(atan(mouth.y, mouth.x) * 8.0, seconds * 3.0)), 3.0) * exp(-length(mouth) * 1.8) * force * 1.6;
  color += vec3(1.0, 0.86, 0.5) * (ball + rays);
  color = min(color, 1.0) * (1.0 - smoothstep(0.86, 1.0, max(far, max(abs(p.x), abs(p.y)))));
  return vec4(color, clamp(max(mask * lit, max(color.r, color.g)), 0.0, 1.0));
}

void main() {
  gl_FragColor = mode == 0 ? burn() : mode == 1 ? blast() : mode == 2 ? ball() : mode == 3 ? hole() : titan();
}`;

const UNIFORMS = ['mode', 'progress', 'seconds', 'seed', 'force', 'hasCard'] as const;

interface Painter {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  uniforms: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  /** The picture already sent to the graphics card. */
  loaded: HTMLImageElement | null;
}

let painter: Painter | null | undefined;

/** One painter for every fire on the screen; null where WebGL is not available. */
function getPainter(): Painter | null {
  if (painter !== undefined) return painter;
  painter = null;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('No fire on this device:', gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'corner'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  canvas.addEventListener('webglcontextlost', () => (painter = undefined));
  const uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Painter['uniforms'];
  painter = { canvas, gl, uniforms, loaded: null };
  return painter;
}

export function canBlaze(): boolean {
  return getPainter() !== null;
}

/** Paints one frame and returns it as an image of that size; it is only good until the next call. */
export function paintBlaze(width: number, height: number, { mode, progress, seconds, seed, force = 1, card }: BlazeFrame): HTMLCanvasElement | null {
  const tool = getPainter();
  if (!tool) return null;
  const { canvas, gl, uniforms } = tool;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
  if (card && tool.loaded !== card) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, card);
    tool.loaded = card;
  }
  gl.uniform1i(uniforms.mode, MODES.indexOf(mode));
  gl.uniform1f(uniforms.progress, progress);
  gl.uniform1f(uniforms.seconds, seconds);
  gl.uniform1f(uniforms.seed, seed);
  gl.uniform1f(uniforms.force, force);
  gl.uniform1f(uniforms.hasCard, card ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return canvas;
}
