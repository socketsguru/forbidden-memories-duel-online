import type { Terrain } from '@shared/types';

/** The order gives every terrain its number inside the shaders. */
export const TERRAINS: Terrain[] = ['normal', 'forest', 'wasteland', 'mountain', 'sogen', 'umi', 'yami'];

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const NOISE = `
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
}`;

export const SCREEN_VERTEX = `${HEAD}
in vec2 corner;
out vec2 at;
void main() { at = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;

/**
 * Draws the height of the ground seen from above. Lengths are measured in cards: 1 is the height of a card.
 * It writes the height, what the ground is made of, and the mist or foam over it.
 */
export const HEIGHT_FRAGMENT = `${HEAD}
in vec2 at;
out vec4 result;
uniform int kind;
uniform vec2 size;
/** Distance from the centre to the row of monsters, to the row of spells, and between two columns. */
uniform vec3 rows;
uniform float seconds;
${NOISE}
float box(vec2 p, vec2 half_) {
  vec2 d = abs(p) - half_;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
/** How far the nearest card is. */
float clearance(vec2 p) {
  float column = clamp(round(p.x / rows.z), -2.0, 2.0) * rows.z;
  vec2 q = vec2(p.x - column, abs(p.y));
  return min(box(q - vec2(0, rows.x), vec2(0.36, 0.52)), box(q - vec2(0, rows.y), vec2(0.23, 0.33)));
}
float wave(vec2 p, vec2 dir, float len, float speed, float sharp) {
  return pow(0.5 + 0.5 * sin(dot(p, dir) * 6.2832 / len + seconds * speed), sharp);
}

void main() {
  vec2 p = (at - 0.5) * size;
  float free = clearance(p);
  float room = smoothstep(0.02, 0.26, free);
  float rim = rows.z * 2.0 + 0.36;
  /** The battle zone in the middle and both sides of the table have room for big shapes. */
  float open_ = max(1.0 - smoothstep(rows.x - 0.66, rows.x - 0.5, abs(p.y)), smoothstep(rim, rim + 0.3, abs(p.x)));
  float amp = room * mix(0.2, 1.0, open_);
  float h = 0.0, matter = 0.0, veil = 0.0;

  if (kind == 0) {
    vec2 brick = p * vec2(1.7, 2.3);
    brick.x += 0.5 * mod(floor(brick.y), 2.0);
    vec2 cell = floor(brick), f = fract(brick);
    vec2 edge = min(f, 1.0 - f) / vec2(1.7, 2.3);
    float bevel = smoothstep(0.0, 0.05, min(edge.x, edge.y) + 0.02 * (fbm(p * 9.0) - 0.5));
    h = bevel * (0.03 + 0.07 * hash(cell) * amp);
    // Three carved lozenges, like the ones in the middle of the original table
    float x = p.x - clamp(round(p.x / 1.3), -1.0, 1.0) * 1.3;
    float lozenge = abs(x) / 0.62 + abs(p.y) / 0.36;
    float carved = smoothstep(1.0, 0.9, lozenge);
    float ring = smoothstep(0.74, 0.7, lozenge) * smoothstep(0.52, 0.56, lozenge);
    h = mix(h, 0.13 - 0.045 * ring + 0.05 * smoothstep(0.34, 0.24, lozenge), carved);
    matter = carved;
    h -= 0.02 * fbm(p * 6.0);
  } else if (kind == 1) {
    h = amp * (0.02 + 0.2 * fbm(p * 1.5)) + 0.03 * fbm(p * 7.0);
    matter = fbm(p * 2.2 + 4.0);
  } else if (kind == 2) {
    float bed = fbm(p * 1.15 + vec2(3.1, 8.4));
    float mesa = smoothstep(0.47, 0.51, bed) * 0.5 + smoothstep(0.54, 0.58, bed) * 0.3 + smoothstep(0.62, 0.66, bed) * 0.2;
    float dune = 1.0 - abs(sin(p.y * 7.0 + p.x * 1.3 + 3.5 * fbm(p * 1.4)));
    h = amp * 0.46 * mesa + 0.035 * dune * (1.0 - mesa) + 0.02 * fbm(p * 8.0);
    matter = mesa * room;
  } else if (kind == 3) {
    float ridge = 1.0 - abs(2.0 * fbm(p * 1.25 + vec2(5.2, 1.3)) - 0.95);
    ridge *= ridge * ridge;
    h = amp * (0.62 * ridge + 0.1 * fbm(p * 5.0)) + 0.03 * fbm(p * 6.0);
    matter = amp * ridge;
  } else if (kind == 4) {
    h = amp * (0.03 + 0.36 * smoothstep(0.3, 0.7, fbm(p * 1.0 + 2.0))) + 0.015 * fbm(p * 9.0);
    matter = fbm(p * 1.8);
  } else if (kind == 5) {
    vec2 q = p + 0.35 * vec2(fbm(p * 1.1 + seconds * 0.05), fbm(p * 1.1 + 9.0));
    float swell = wave(q, vec2(0.35, 0.94), 0.95, 1.5, 2.2);
    float cross_ = wave(q, vec2(-0.62, 0.78), 0.6, 1.9, 2.0);
    float chop = fbm(q * 4.5 + vec2(seconds * 0.32, -seconds * 0.24));
    h = mix(0.3, 1.0, amp) * (0.15 * swell + 0.07 * cross_ + 0.07 * chop);
    veil = smoothstep(0.62, 1.0, swell * 0.75 + chop * 0.45) * amp;
    matter = 1.0;
  } else {
    float rock = fbm(p * 1.7 + 6.0);
    float crack = smoothstep(0.035, 0.0, abs(fbm(p * 1.3 + 1.7) - 0.47));
    h = amp * 0.3 * smoothstep(0.35, 0.8, rock) + 0.03 * fbm(p * 7.0) - 0.05 * crack * room;
    matter = crack;
    veil = smoothstep(0.42, 0.8, fbm(p * 0.8 + vec2(seconds * 0.09, seconds * 0.03) + 0.7 * fbm(p * 1.7 - seconds * 0.06)));
  }
  result = vec4(max(h, 0.0), matter, veil, room);
}`;

/** The same camera as the CSS board: its own transform, seen from \`perspective\`. */
const CAMERA = `
uniform mat4 board;
uniform vec2 centre, eye, view;
uniform float perspective;
vec4 project(vec3 p) {
  vec3 world = (board * vec4(p, 1.0)).xyz;
  float w = 1.0 - world.z / perspective;
  vec2 screen = eye + (centre + world.xy - eye) / w;
  vec2 ndc = screen / view * 2.0 - 1.0;
  return vec4(ndc.x * w, -ndc.y * w, -world.z / 4000.0 * w, w);
}`;

const GROWTH = `
uniform float growth;
/** A new terrain rises from the centre of the table outwards. */
float grown(vec2 p, vec2 size) {
  float reach = length(size) * 0.5 + 0.8;
  return smoothstep(0.0, 0.8, growth * reach - length(p));
}`;

const LIGHT = `
/** Towards the sun, in the space of the board. */
uniform vec3 sun;
float shadow(sampler2D heights, vec2 uv, vec2 size, float h) {
  float lit = 1.0;
  vec2 dir = sun.xy / size;
  float rise = sun.z;
  for (int i = 1; i <= 11; i++) {
    float d = float(i) * 0.06;
    float above = texture(heights, uv + dir * d).r - (h + rise * d);
    lit = min(lit, 1.0 - smoothstep(-0.01, 0.05, above));
  }
  return lit;
}`;

export const GROUND_VERTEX = `${HEAD}
/** Place on the board from 0 to 1, how deep it goes, and which wall of the slab it belongs to. */
in vec4 spot;
uniform sampler2D heights;
uniform vec2 size;
uniform float unit, thickness;
out vec2 uv;
out float height, depth;
flat out int wall;
${CAMERA}
${GROWTH}
void main() {
  uv = spot.xy;
  vec2 p = (uv - 0.5) * size;
  height = texture(heights, uv).r * grown(p, size);
  depth = spot.z;
  wall = int(spot.w);
  gl_Position = project(vec3(p, mix(height, -thickness, depth)) * unit);
}`;

export const GROUND_FRAGMENT = `${HEAD}
in vec2 uv;
in float height, depth;
flat in int wall;
out vec4 result;
uniform sampler2D heights, picture, shade;
uniform vec2 size;
uniform int kind;
uniform vec3 accent;
uniform float seconds, thickness;
${NOISE}
${LIGHT}
${GROWTH}
void main() {
  vec2 p = (uv - 0.5) * size;
  if (wall > 0) {
    // The cut of the slab shows the layers of the earth
    float along = wall < 3 ? p.x : p.y;
    float down = depth * (thickness + height);
    float strata = noise(vec2(along * 1.5, down * 26.0 + noise(vec2(along * 2.0, 3.0)) * 3.0));
    vec3 earth = mix(vec3(0.16, 0.11, 0.08), vec3(0.42, 0.31, 0.21), strata) * mix(vec3(1), accent * 1.5, 0.45);
    float facing = max(dot(sun, wall == 1 ? vec3(0, 1, 0) : wall == 2 ? vec3(0, -1, 0) : wall == 3 ? vec3(-1, 0, 0) : vec3(1, 0, 0)), 0.0);
    earth *= (0.55 + 0.7 * facing) * mix(1.15, 0.3, depth);
    result = vec4(earth + accent * 0.35 * smoothstep(0.03, 0.0, down), 1);
    return;
  }

  vec4 here = texture(heights, uv);
  vec2 texel = vec2(1.5) / vec2(textureSize(heights, 0));
  vec2 slope = vec2(
    texture(heights, uv + vec2(texel.x, 0)).r - texture(heights, uv - vec2(texel.x, 0)).r,
    texture(heights, uv + vec2(0, texel.y)).r - texture(heights, uv - vec2(0, texel.y)).r
  ) / (2.0 * texel * size);
  if (kind == 5) {
    // Small ripples the net of heights is too coarse to hold
    vec2 q = p * 12.0 + vec2(seconds * 0.5, -seconds * 0.35);
    float level = noise(q) + 0.5 * noise(q * 2.1);
    slope += 0.32 * vec2(noise(q + vec2(0.3, 0)) + 0.5 * noise(q * 2.1 + vec2(0.63, 0)) - level, noise(q + vec2(0, 0.3)) + 0.5 * noise(q * 2.1 + vec2(0, 0.63)) - level);
  }
  vec3 normal = normalize(vec3(-slope, 1.0));
  float h = here.r, matter = here.g, veil = here.b, room = here.a;
  vec3 paint = texture(picture, uv).rgb;
  float grain = fbm(p * 14.0);
  float steep = 1.0 - normal.z;
  vec3 color = paint * 1.7;
  float shine = 0.0;
  vec3 glow = vec3(0);

  if (kind == 0) {
    color = mix(color * 1.15, vec3(0.86, 0.6, 0.22) * (0.6 + 0.5 * grain), matter * 0.75);
    shine = 0.35 * matter;
  } else if (kind == 1) {
    color = mix(vec3(0.1, 0.2, 0.05), vec3(0.24, 0.36, 0.09), matter) * (0.6 + 0.9 * grain);
    color = mix(color, vec3(0.27, 0.17, 0.09), smoothstep(0.56, 0.7, fbm(p * 1.9 + 11.0)) * 0.8);
    color = mix(color, paint * 1.5, 0.3);
  } else if (kind == 2) {
    float band = 0.5 + 0.5 * sin(h * 95.0 + grain * 4.0);
    vec3 cliff = mix(vec3(0.4, 0.16, 0.08), vec3(0.72, 0.38, 0.19), band);
    color = mix(vec3(0.62, 0.42, 0.23) * (0.7 + 0.5 * grain), cliff, smoothstep(0.12, 0.4, steep) * smoothstep(0.06, 0.16, h));
    color = mix(color, paint * 1.3, 0.25);
  } else if (kind == 3) {
    vec3 stone = mix(vec3(0.2, 0.19, 0.2), vec3(0.5, 0.45, 0.42), grain) * 1.1;
    vec3 moss = mix(vec3(0.17, 0.21, 0.1), vec3(0.33, 0.33, 0.18), grain);
    color = mix(moss, stone, smoothstep(0.05, 0.16, h + steep * 0.12));
    float snow = smoothstep(0.24, 0.32, h + 0.12 * (grain - 0.5)) * smoothstep(0.62, 0.36, steep);
    color = mix(color, vec3(0.94, 0.97, 1.05), snow);
    color = mix(color, paint * 1.6, 0.18 * (1.0 - snow));
  } else if (kind == 4) {
    color = mix(vec3(0.13, 0.27, 0.05), vec3(0.34, 0.43, 0.1), matter) * (0.62 + 0.75 * grain);
    color = mix(color, paint * 1.2, 0.2);
  } else if (kind == 5) {
    color = mix(vec3(0.0, 0.07, 0.19), vec3(0.03, 0.42, 0.6), smoothstep(0.02, 0.26, h + 0.3 * steep));
    color = mix(color, vec3(0.66, 0.78, 0.84), smoothstep(0.3, 0.75, veil * 0.75 + fbm(p * 9.0 + seconds * 0.1) - 0.22) * smoothstep(0.12, 0.5, veil));
    shine = 0.4;
  } else {
    color = mix(vec3(0.09, 0.06, 0.15), vec3(0.25, 0.18, 0.36), grain);
    glow = vec3(0.72, 0.22, 1.0) * matter * (0.75 + 0.35 * sin(seconds * 1.7 + p.x * 2.0));
    shine = 0.25;
  }

  float lit = shadow(heights, uv, size, h);
  float sunlight = max(dot(normal, sun), 0.0) * lit;
  vec3 sky = mix(vec3(0.3, 0.32, 0.42), vec3(0.52, 0.56, 0.66), normal.z);
  color *= sky + vec3(1.18, 1.08, 0.92) * sunlight;
  color *= 1.0 - 0.72 * texture(shade, uv).r;
  vec3 halfway = normalize(sun + vec3(0, 0, 1));
  color += shine * vec3(1.0, 0.97, 0.88) * pow(max(dot(normal, halfway), 0.0), kind == 5 ? 160.0 : 60.0) * (0.35 + 0.65 * lit);
  color += glow;
  if (kind == 6) color = mix(color, vec3(0.42, 0.25, 0.66), veil * 0.62 * (0.35 + 0.65 * room));

  color = mix(accent * 0.1, color, grown(p, size));
  result = vec4(color, 1);
}`;

export const PROP_VERTEX = `${HEAD}
in vec3 corner, normal, paint;
/** Where each one stands, its size and how much it is turned. */
in vec4 place;
in vec3 tint;
uniform sampler2D heights;
uniform vec2 size;
uniform float unit, seconds, sway;
out vec3 color, facing, local;
${CAMERA}
${GROWTH}
void main() {
  float s = sin(place.w), c = cos(place.w);
  mat2 turn = mat2(c, s, -s, c);
  vec2 foot = place.xy;
  float rise = grown(foot, size);
  vec3 p = vec3(turn * corner.xy, corner.z) * place.z * rise;
  float gust = sin(seconds * 1.6 + foot.x * 1.7 + foot.y * 0.9) + 0.4 * sin(seconds * 3.7 + foot.x * 5.0);
  p.xy += vec2(0.9, 0.35) * gust * sway * corner.z * corner.z * place.z;
  float ground = texture(heights, foot / size + 0.5).r * rise;
  facing = vec3(turn * normal.xy, normal.z);
  color = paint * tint;
  local = corner;
  gl_Position = project((vec3(foot, ground - 0.01) + p) * unit);
}`;

export const PROP_FRAGMENT = `${HEAD}
in vec3 color, facing, local;
out vec4 result;
uniform vec3 sun;
uniform float glow;
${NOISE}
void main() {
  float up = local.z;
  vec3 n = normalize(facing);
  float light = max(dot(n, sun), 0.0);
  vec3 sky = mix(vec3(0.26, 0.28, 0.36), vec3(0.5, 0.55, 0.62), n.z * 0.5 + 0.5);
  vec3 lit = color * (sky + vec3(1.25, 1.14, 0.95) * light) * mix(0.45, 1.05, clamp(up * 1.6, 0.0, 1.0));
  // Leaves, bark and cracks
  lit *= 0.62 + 0.8 * noise(local.xy * 23.0 + local.z * vec2(31.0, 17.0));
  result = vec4(lit + color * glow * (0.35 + 0.65 * up), 1);
}`;
