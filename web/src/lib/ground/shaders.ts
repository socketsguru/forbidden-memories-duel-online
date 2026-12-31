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

/** Photographs of real ground, repeated over the table. */
const PHOTO = `
/** \`picture\` is its color. In \`relief\`, red and green lean the light, and blue is the height. */
uniform sampler2D picture, relief;
/** How many cards long one photograph is. */
uniform float reach;
const mat2 ASIDE = mat2(0.8, 0.6, -0.6, 0.8);
vec2 aside(vec2 p) { return ASIDE * p / (reach * 1.31) + 0.37; }
/** A second copy, turned and larger, takes turns with the first: the eye finds no repetition. Paved ground has one only. */
float turns(vec2 p, int kind) {
  return kind == 0 || kind == 2 ? 0.0 : smoothstep(0.42, 0.58, noise(p * 0.85 + 3.0) + 0.25 * (noise(p * 5.0) - 0.5));
}
vec4 photo(sampler2D map, vec2 p, float turn) {
  return mix(texture(map, p / reach), texture(map, aside(p)), turn);
}`;

/** Light adds up as in the real world, and at the end it is developed like a film. */
const FILM = `
const float EXPOSURE = 0.5;
vec3 linear(vec3 c) { return c * c * (0.305 * c + 0.695); }
vec3 develop(vec3 c) {
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}`;

export const SCREEN_VERTEX = `${HEAD}
in vec2 corner;
out vec2 at;
void main() { at = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;

/** A short wave centred under the attacking card. The timer stops at 1. */
const WAKE = `
uniform vec2 wake;
float passing(vec2 p) {
  if (wake.y >= 1.0) return 0.0;
  float d = distance(p, vec2(wake.x, 0.0)) - max(0.0, wake.y - 0.18) * 2.65;
  float fade = smoothstep(0.1, 0.38, wake.y) * (1.0 - smoothstep(0.45, 1.0, wake.y));
  return fade * (1.0 - smoothstep(0.0, 0.38, abs(d)));
}`;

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
${PHOTO}
${WAKE}
float box(vec2 p, vec2 half_) {
  vec2 d = abs(p) - half_;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
/** How far the nearest card is. */
float clearance(vec2 p) {
  float column = clamp(round(p.x / rows.z), -2.0, 2.0) * rows.z;
  vec2 q = vec2(p.x - column, abs(p.y));
  return min(box(q - vec2(0, rows.x), vec2(0.36, 0.52)), box(q - vec2(0, rows.y), vec2(0.36, 0.52)));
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
    h = 0.0;
    // Three carved lozenges, like the ones in the middle of the original table
    float x = p.x - clamp(round(p.x / 1.3), -1.0, 1.0) * 1.3;
    float lozenge = abs(x) / 0.56 + abs(p.y) / 0.27;
    float carved = 1.0 - smoothstep(0.9, 1.0, lozenge);
    float ring = (1.0 - smoothstep(0.7, 0.74, lozenge)) * smoothstep(0.52, 0.56, lozenge);
    h = mix(h, 0.14 - 0.06 * ring + 0.07 * (1.0 - smoothstep(0.24, 0.34, lozenge)), carved);
    matter = carved;
  } else if (kind == 1) {
    h = amp * (0.025 + 0.31 * fbm(p * 1.5)) + 0.04 * fbm(p * 7.0);
    matter = fbm(p * 2.2 + 4.0);
  } else if (kind == 2) {
    float bed = fbm(p * 1.15 + vec2(3.1, 8.4));
    float mesa = smoothstep(0.47, 0.51, bed) * 0.5 + smoothstep(0.54, 0.58, bed) * 0.3 + smoothstep(0.62, 0.66, bed) * 0.2;
    float dune = 1.0 - abs(sin(p.y * 7.0 + p.x * 1.3 + 3.5 * fbm(p * 1.4)));
    h = amp * 0.54 * mesa + 0.06 * dune * (1.0 - mesa) + 0.025 * fbm(p * 8.0);
    matter = mesa * room;
  } else if (kind == 3) {
    float ridge = 1.0 - abs(2.0 * fbm(p * 1.25 + vec2(5.2, 1.3)) - 0.95);
    ridge *= ridge * ridge;
    float crags = 1.0 - abs(2.0 * fbm(p * 5.0) - 1.0);
    h = amp * (0.7 * ridge + 0.14 * crags * crags) + 0.035 * fbm(p * 6.0);
    matter = amp * ridge;
  } else if (kind == 4) {
    h = amp * (0.03 + 0.39 * smoothstep(0.3, 0.7, fbm(p * 1.0 + 2.0))) + 0.02 * fbm(p * 9.0);
    matter = fbm(p * 1.8);
  } else if (kind == 5) {
    vec2 q = p + 0.35 * vec2(fbm(p * 1.1 + seconds * 0.05), fbm(p * 1.1 + 9.0));
    float swell = wave(q, vec2(0.35, 0.94), 0.95, 1.5, 2.2);
    float cross_ = wave(q, vec2(-0.62, 0.78), 0.6, 1.9, 2.0);
    float chop = fbm(q * 4.5 + vec2(seconds * 0.32, -seconds * 0.24));
    h = mix(0.3, 1.0, amp) * (0.15 * swell + 0.07 * cross_ + 0.07 * chop);
    h += 0.065 * passing(p) * room;
    veil = smoothstep(0.62, 1.0, swell * 0.75 + chop * 0.45) * amp;
    matter = 1.0;
  } else {
    float rock = fbm(p * 1.7 + 6.0);
    float crack = 1.0 - smoothstep(0.0, 0.035, abs(fbm(p * 1.3 + 1.7) - 0.47));
    h = amp * 0.39 * smoothstep(0.35, 0.8, rock) + 0.03 * fbm(p * 7.0) - 0.08 * crack * room;
    matter = crack;
    veil = smoothstep(0.42, 0.8, fbm(p * 0.8 + vec2(seconds * 0.09, seconds * 0.03) + 0.7 * fbm(p * 1.7 - seconds * 0.06)));
  }
  // The stones and cracks of the photograph stand out for real
  float rough[7] = float[7](0.09, 0.05, 0.075, 0.13, 0.05, 0.0, 0.1);
  if (rough[kind] > 0.0) h += rough[kind] * photo(relief, p, turns(p, kind)).b * (kind == 0 ? 1.0 - matter : 1.0);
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
/** Towards the sun and towards the eye, in the space of the board. */
uniform vec3 sun, toEye;
/** The further what hides the sun is, the softer the edge of its shadow. */
float shadow(sampler2D heights, vec2 uv, vec2 size, float h) {
  float lit = 1.0;
  vec2 dir = sun.xy / size;
  for (int i = 1; i <= 16; i++) {
    float d = 0.012 + 0.0032 * float(i * i);
    float above = texture(heights, uv + dir * d).r - (h + sun.z * d);
    lit = min(lit, 1.0 - smoothstep(-0.12 * d, 0.012 + 0.12 * d, above));
  }
  return lit;
}
/** How much of the sky is seen from there: hollows and the foot of the rocks are darker. */
float openness(sampler2D heights, vec2 uv, vec2 size, float h) {
  float hidden = 0.0;
  for (int i = 0; i < 10; i++) {
    float angle = float(i) * 2.4, far = 0.05 + 0.03 * float(i);
    float above = texture(heights, uv + vec2(cos(angle), sin(angle)) * far / size).r - h;
    hidden += clamp(above / far, 0.0, 1.2);
  }
  return 1.0 - min(0.85, hidden * 0.17);
}
/** The things that stand on the ground throw their shadow away from the sun. */
float thrown(sampler2D shade, vec2 uv, vec2 size) {
  float dark = 0.0;
  for (int i = 0; i < 9; i++) {
    float d = 0.045 * float(i);
    dark = max(dark, texture(shade, uv + sun.xy / size * d).r * (1.0 - 1.9 * d));
  }
  return smoothstep(0.08, 0.6, dark);
}
/** The gleam of a surface that is somewhere between a mirror and chalk. */
float gleam(vec3 n, float rough) {
  vec3 mid = normalize(sun + toEye);
  float a = rough * rough;
  float a2 = a * a;
  float nh = max(dot(n, mid), 0.0), nl = max(dot(n, sun), 0.0), nv = max(dot(n, toEye), 0.05);
  float d = nh * nh * (a2 - 1.0) + 1.0;
  float k = a * 0.5;
  float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(mid, toEye), 0.0), 5.0);
  return a2 / (3.1416 * d * d) * fresnel * nl / (4.0 * mix(nl, 1.0, k) * mix(nv, 1.0, k));
}
/** Sun and sky of each terrain: noon in the desert, a cold summit, a night without a moon. */
const vec3 SUNS[7] = vec3[7](
  vec3(3.1, 2.6, 1.95), vec3(3.2, 2.9, 2.2), vec3(3.5, 2.75, 1.8), vec3(3.1, 2.95, 2.75), vec3(3.5, 3.1, 2.2), vec3(3.3, 3.1, 2.8), vec3(1.15, 0.85, 1.9)
);
const vec3 SKIES[7] = vec3[7](
  vec3(0.42, 0.44, 0.52), vec3(0.4, 0.5, 0.5), vec3(0.5, 0.5, 0.56), vec3(0.46, 0.56, 0.74), vec3(0.45, 0.56, 0.66), vec3(0.42, 0.62, 0.86), vec3(0.3, 0.2, 0.52)
);`;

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
uniform sampler2D heights, shade;
uniform vec2 size;
uniform int kind;
uniform vec3 accent;
uniform float seconds, thickness;
${NOISE}
${PHOTO}
${FILM}
${LIGHT}
${GROWTH}
${WAKE}
void main() {
  vec2 p = (uv - 0.5) * size;
  if (wall > 0) {
    // The cut of the slab shows the layers of the earth
    vec2 along = vec2(wall < 3 ? p.x : p.y, depth * (thickness + height));
    float strata = noise(vec2(along.x * 1.5, along.y * 26.0 + noise(vec2(along.x * 2.0, 3.0)) * 3.0));
    vec3 stone = kind == 5 ? vec3(0.02, 0.12, 0.2) : texture(picture, along / reach * 1.4).rgb;
    vec3 earth = stone * mix(vec3(0.55, 0.45, 0.36), vec3(1.0, 0.86, 0.7), strata);
    vec3 out_ = wall == 1 ? vec3(0, 1, 0) : wall == 2 ? vec3(0, -1, 0) : wall == 3 ? vec3(-1, 0, 0) : vec3(1, 0, 0);
    earth *= SKIES[kind] * 0.9 + SUNS[kind] * max(dot(sun, out_), 0.0) * 0.7;
    result = vec4(develop(earth * mix(0.75, 0.15, depth)), 1);
    return;
  }

  vec4 here = texture(heights, uv);
  float h = here.r, matter = here.g, veil = here.b, room = here.a;
  vec2 texel = vec2(1.2) / vec2(textureSize(heights, 0));
  vec2 slope = vec2(
    texture(heights, uv + vec2(texel.x, 0)).r - texture(heights, uv - vec2(texel.x, 0)).r,
    texture(heights, uv + vec2(0, texel.y)).r - texture(heights, uv - vec2(0, texel.y)).r
  ) / (2.0 * texel * size);
  float steep = 1.0 - 1.0 / sqrt(1.0 + dot(slope, slope));

  float turn = turns(p, kind);
  vec3 color = photo(picture, p, turn).rgb;
  vec2 first = texture(relief, p / reach).rg * 2.0 - 1.0;
  vec2 second = texture(relief, aside(p)).rg * 2.0 - 1.0;
  // Its green points up in the photograph, and the board counts downwards
  vec2 lean = mix(first * vec2(1, -1), (second * vec2(1, -1)) * ASIDE, turn);
  float grit = photo(relief, p, turn).b;
  float grain = fbm(p * 14.0);
  float rough = 0.85;
  vec3 glow = vec3(0);
  float pulse = passing(p) * room;
  float sunlight = 1.0;

  if (kind == 0) {
    color *= vec3(1.55, 1.27, 0.96) * (0.8 + 0.4 * noise(p * 1.3));
    vec3 gold = vec3(0.42, 0.23, 0.06) * (0.5 + 0.75 * grain);
    color = mix(color, gold, matter * 0.9);
    glow = gold * matter * pulse * 1.4;
    lean *= 1.0 - 0.75 * matter;
    rough = mix(0.62, 0.38, matter);
  } else if (kind == 1) {
    color *= mix(vec3(0.62, 0.7, 0.45), vec3(1.0, 1.02, 0.75), matter);
    // Moving gaps in the canopy throw pools of light between the trunks.
    vec2 leaves = p * 4.0 + vec2(seconds * 0.16, sin(seconds * 0.7 + p.y) * 0.15);
    sunlight = 0.78 + 0.38 * smoothstep(0.42, 0.72, noise(leaves) + 0.21 * grain);
  } else if (kind == 2) {
    float band = 0.5 + 0.5 * sin(h * 80.0 + grain * 3.0);
    vec3 cliff = color * mix(vec3(0.42, 0.27, 0.2), vec3(0.85, 0.58, 0.42), band);
    color = mix(color * vec3(0.8, 0.72, 0.62), cliff, smoothstep(0.06, 0.2, h - 0.05));
    // Sand drifts low across the hollows rather than over the mesas.
    vec2 wind = vec2(p.x * 1.7 - seconds * 0.4, p.y * 11.0 + p.x + 1.8 * h);
    float dust = smoothstep(0.58, 0.94, noise(wind) + grain * 0.14);
    glow = vec3(0.26, 0.14, 0.06) * (dust + pulse) * (1.0 - matter) * room;
  } else if (kind == 3) {
    float grey = dot(color, vec3(0.3, 0.5, 0.2));
    color = mix(color, vec3(grey) * vec3(1.0, 0.96, 0.95), 0.6) * 1.05;
    color = mix(color * vec3(0.7, 0.72, 0.52), color, smoothstep(0.08, 0.22, h));
    // Snow rests on the flat heights, and in the cracks of the rock before anywhere else
    float snow = smoothstep(0.3, 0.4, h + 0.16 * (grain - 0.5) - 0.12 * (grit - 0.5)) * (1.0 - smoothstep(0.22, 0.5, steep));
    float cloud = noise(p * 0.83 + vec2(-0.11, 0.04) * seconds);
    sunlight = 1.0 - 0.28 * smoothstep(0.35, 0.8, cloud);
    glow = vec3(0.27, 0.33, 0.42) * (pulse * snow + 0.23 * cloud * room * (1.0 - snow));
    color = mix(color, vec3(0.8, 0.84, 0.92), snow);
    lean *= 1.0 - 0.7 * snow;
    rough = mix(0.8, 0.5, snow);
  } else if (kind == 4) {
    color *= mix(vec3(0.6, 1.15, 0.9), vec3(0.95, 1.4, 1.0), matter);
    sunlight = 0.95 + 0.09 * sin(seconds * 1.6 + p.x * 1.7 + p.y * 0.9);
  } else if (kind == 5) {
    // Small ripples the net of heights is too coarse to hold
    vec2 q = p * 9.0 + vec2(seconds * 0.5, -seconds * 0.35);
    vec2 fine = q * 2.3 + vec2(-seconds * 0.6, seconds * 0.4);
    float level = noise(q) + 0.5 * noise(fine);
    slope += 0.5 * vec2(noise(q + vec2(0.3, 0)) + 0.5 * noise(fine + vec2(0.69, 0)) - level, noise(q + vec2(0, 0.3)) + 0.5 * noise(fine + vec2(0, 0.69)) - level);
    lean = vec2(0);
    // The sand of the bottom, seen through the water, which takes the red away first
    vec3 bed = photo(picture, p + slope * 0.12, turns(p, 1)).rgb * 1.6;
    float deep = 0.32 + 0.55 * smoothstep(0.35, 0.65, noise(p * 0.7 + 5.0)) + h * 1.4;
    // Flecks of refracted light contract where waves cross in the shallows.
    float rays = abs(noise(q * 0.57 + slope * 0.42) - 0.5);
    bed *= 1.0 + (1.0 - smoothstep(0.0, 0.085, rays)) * 0.44 * room;
    veil += 0.38 * pulse;
    color = bed * exp(-deep * vec3(4.6, 1.35, 0.95)) + vec3(0.0, 0.035, 0.06) + vec3(0.0, 0.16, 0.15) * smoothstep(0.1, 0.3, h);
    rough = 0.16;
  } else {
    color = (color * vec3(2.6, 1.9, 3.4) + 0.012) * (0.7 + 0.6 * grain);
    float ember = matter * (0.7 + 0.3 * sin(seconds * 1.7 + p.x * 2.0) + 0.35 * pulse);
    glow = vec3(0.9, 0.16, 2.2) * ember * ember * 2.4;
    rough = 0.42;
  }

  vec3 normal = normalize(vec3(-slope * 0.9 + lean * (kind == 0 ? 0.8 : 1.0), 1.0));
  float lit = sunlight * shadow(heights, uv, size, h) * (1.0 - 0.85 * thrown(shade, uv, size));
  float open_ = openness(heights, uv, size, h) * (1.0 - 0.45 * texture(shade, uv).r);
  vec3 sky = SKIES[kind] * mix(0.55, 1.0, normal.z) * open_;
  vec3 seen = color * (sky + SUNS[kind] * max(dot(normal, sun), 0.0) * lit);
  // Light that bounces off the ground nearby warms the shadows
  seen += color * color * SUNS[kind] * 0.18 * open_ * (1.0 - lit);
  seen += SUNS[kind] * gleam(normal, rough) * lit;
  if (kind == 5) {
    float mirror = 0.03 + 0.97 * pow(1.0 - max(dot(normal, toEye), 0.0), 5.0);
    seen = mix(seen, vec3(0.5, 0.68, 0.9), mirror);
    float foam = smoothstep(0.35, 0.8, veil * 0.8 + fbm(p * 9.0 + seconds * 0.1) - 0.25) * smoothstep(0.12, 0.55, veil);
    seen = mix(seen, vec3(0.95, 1.0, 1.02) * (0.45 + 0.6 * max(dot(normal, sun), 0.0) * lit), foam * 0.85);
  }
  seen += glow;
  if (kind == 6) seen = mix(seen, vec3(0.13, 0.06, 0.28), veil * 0.55 * (0.35 + 0.65 * room));

  result = vec4(mix(accent * 0.1, develop(seen * EXPOSURE), grown(p, size)), 1);
}`;

export const PROP_VERTEX = `${HEAD}
in vec3 corner, normal, paint;
/** Where each one stands, its size and how much it is turned. */
in vec4 place;
in vec3 tint;
uniform sampler2D heights;
uniform vec2 size;
uniform float unit, seconds, sway;
out vec3 color, facing, local, spot;
${CAMERA}
${GROWTH}
${WAKE}
void main() {
  float s = sin(place.w), c = cos(place.w);
  mat2 turn = mat2(c, s, -s, c);
  vec2 foot = place.xy;
  float rise = grown(foot, size);
  vec3 p = vec3(turn * corner.xy, corner.z) * place.z * rise;
  float gust = sin(seconds * 1.6 + foot.x * 1.7 + foot.y * 0.9) + 0.4 * sin(seconds * 3.7 + foot.x * 5.0);
  vec2 breeze = vec2(0.9, 0.35) * gust;
  if (sway > 0.0) breeze += 2.6 * passing(foot) * normalize(foot - vec2(wake.x, 0.0) + vec2(0.001));
  p.xy += breeze * sway * corner.z * corner.z * place.z;
  float ground = texture(heights, foot / size + 0.5).r * rise;
  vec2 side = turn * normal.xy;
  facing = vec3(side, normal.z - 2.0 * corner.z * sway * dot(side, breeze));
  color = paint * tint;
  local = corner;
  spot = vec3(foot, ground) + p;
  gl_Position = project((vec3(foot, ground - 0.01) + p) * unit);
}`;

export const PROP_FRAGMENT = `${HEAD}
in vec3 color, facing, local, spot;
out vec4 result;
uniform float glow;
uniform int kind;
/** What it is made of: 0 painted, 1 the rock of the photograph, 2 leaves. */
uniform int matter;
${NOISE}
${PHOTO}
${FILM}
${LIGHT}
/** The photograph is projected from three sides, so it never stretches. */
vec4 around(sampler2D map, vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
  return texture(map, p.yz) * w.x + texture(map, p.xz) * w.y + texture(map, p.xy) * w.z;
}
void main() {
  vec3 n = normalize(facing);
  float up = local.z;
  vec3 paint = linear(color);
  float dark = mix(0.4, 1.0, clamp(up * 1.8, 0.0, 1.0));
  if (matter == 1) {
    vec3 at = spot * 1.6 / reach;
    vec3 stone = around(picture, at, n).rgb;
    float light = dot(stone, vec3(0.3, 0.5, 0.2));
    vec4 bump = around(relief, at, n);
    // The color belongs to the thing, and the grain to the photograph
    paint *= mix(vec3(light), stone, 0.35) / max(dot(textureLod(picture, vec2(0.5), 9.0).rgb, vec3(0.3, 0.5, 0.2)), 0.01);
    n = normalize(n + 0.75 * vec3(bump.x * 2.0 - 1.0, 1.0 - bump.y * 2.0, 0.0));
    dark *= 0.55 + 0.65 * bump.b;
  } else if (matter == 2) {
    // Leaves: a mass full of holes, each clump with its own light
    float leaf = noise(local.xy * 34.0 + local.z * vec2(41.0, 29.0));
    if (leaf < 0.3 && glow == 0.0) discard;
    n = normalize(n + 1.1 * vec3(leaf - 0.5, noise(local.yx * 31.0 + local.z * 37.0) - 0.5, 0.25));
    dark *= 0.45 + 0.8 * leaf;
  } else {
    dark *= 0.75 + 0.45 * noise(local.xy * 23.0 + local.z * vec2(31.0, 17.0));
  }
  float light = max(dot(n, sun), 0.0);
  // Thin leaves also let the light through
  if (matter == 2) light = mix(light, 1.0, 0.1);
  vec3 seen = paint * dark * (SKIES[kind] * mix(0.55, 1.0, n.z * 0.5 + 0.5) + SUNS[kind] * light);
  if (glow > 0.0) seen += SUNS[kind] * gleam(n, 0.2) + paint * glow * (0.5 + 2.2 * up * up);
  result = vec4(develop(seen * EXPOSURE), 1);
}`;
