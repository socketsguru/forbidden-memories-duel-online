import type { Terrain } from '@shared/types';
import { TERRAIN_PICTURES, TERRAIN_RELIEFS } from '../media';
import { GROVES, type Layout, type ShapeName, plant, shapeCorners } from './props';
import { GROUND_FRAGMENT, GROUND_VERTEX, HEIGHT_FRAGMENT, PROP_FRAGMENT, PROP_VERTEX, SCREEN_VERTEX, TERRAINS } from './shaders';

/** The table with its terrain in real 3D, painted behind the cards with the same camera the page gives them. */

const HEIGHTS_WIDTH = 720;
/** Water and mist are drawn again in every frame, and they have no fine detail. */
const MOVING_HEIGHTS_WIDTH = 400;
const MOVING: Terrain[] = ['umi', 'yami'];
const SHADE_WIDTH = 200;
const COLUMNS = 220;
/** Depth of the slab, in cards. */
const THICKNESS = 0.42;
/** Towards the light as the player sees it: from the upper left. It stays there while the table turns. */
const SUN = [-0.58, -0.46, 0.6];
/** How many cards long the photograph of each terrain is. */
const REACH: Record<Terrain, number> = { normal: 3.1, forest: 2.4, wasteland: 3, mountain: 2.8, sogen: 3.4, umi: 2.6, yami: 3 };
const MATTERS = ['paint', 'rock', 'leaves'];

/** Everything about where the board is on the screen, in pixels of the canvas box. */
export interface Camera {
  transform: DOMMatrix;
  centre: [number, number];
  eye: [number, number];
  view: [number, number];
  perspective: number;
}

export interface GroundFrame {
  camera: Camera;
  /** Pixels per card. */
  unit: number;
  seconds: number;
  /** Horizontal centre of the attack and time through the short response. */
  wake: [number, number];
  /** From 0 to 1, how much of the new terrain has risen. */
  growth: number;
  accent: [number, number, number];
}

class Program {
  private readonly places = new Map<string, WebGLUniformLocation | null>();
  readonly handle: WebGLProgram;

  constructor(private readonly gl: WebGL2RenderingContext, vertex: string, fragment: string) {
    this.handle = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(this.handle, shader);
    }
    gl.linkProgram(this.handle);
    if (!gl.getProgramParameter(this.handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.handle) ?? 'link');
  }

  use(floats: Record<string, number | number[] | Float32Array>, ints: Record<string, number> = {}): void {
    const { gl } = this;
    gl.useProgram(this.handle);
    for (const [name, value] of Object.entries(ints)) gl.uniform1i(this.find(name), value);
    for (const [name, value] of Object.entries(floats)) {
      const list = typeof value === 'number' ? [value] : value;
      const send = { 1: gl.uniform1fv, 2: gl.uniform2fv, 3: gl.uniform3fv }[list.length];
      if (send) send.call(gl, this.find(name), list);
      else gl.uniformMatrix4fv(this.find(name), false, list);
    }
  }

  private find(name: string): WebGLUniformLocation | null {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.handle, name));
    return this.places.get(name)!;
  }
}

interface Crowd {
  vao: WebGLVertexArrayObject;
  corners: number;
  count: number;
  sway: number;
  glow: number;
  matter: number;
}

export class GroundRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly heightProgram: Program;
  private readonly groundProgram: Program;
  private readonly propProgram: Program;
  private readonly screen: WebGLVertexArrayObject;
  private readonly heights: WebGLTexture;
  private readonly shade: WebGLTexture;
  private readonly picture: WebGLTexture;
  private readonly relief: WebGLTexture;
  private readonly heightsTarget: WebGLFramebuffer;
  private heightsSize: [number, number] = [0, 0];
  private slab: { vao: WebGLVertexArrayObject; count: number; buffers: WebGLBuffer[] } | null = null;
  private crowds: Crowd[] = [];
  private crowdBuffers: WebGLBuffer[] = [];
  private layout: Layout | null = null;
  private terrain: Terrain = 'normal';

  /** Throws where the graphics card cannot do it. */
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
      throw new Error('No WebGL 2');
    }
    this.gl = gl;
    this.heightProgram = new Program(gl, SCREEN_VERTEX, HEIGHT_FRAGMENT);
    this.groundProgram = new Program(gl, GROUND_VERTEX, GROUND_FRAGMENT);
    this.propProgram = new Program(gl, PROP_VERTEX, PROP_FRAGMENT);

    this.screen = gl.createVertexArray();
    gl.bindVertexArray(this.screen);
    this.upload(new Float32Array([-1, -1, 3, -1, -1, 3]));
    this.attribute(this.heightProgram, 'corner', 2, 0, 0);

    this.heights = this.texture();
    this.shade = this.texture();
    this.picture = this.texture();
    this.relief = this.texture();
    this.heightsTarget = gl.createFramebuffer();
  }

  /** Raises another terrain, or the same one over a board of another shape. `onPicture` tells when its photographs arrive. */
  build(terrain: Terrain, layout: Layout, onPicture: () => void): void {
    const { gl } = this;
    this.terrain = terrain;
    this.layout = layout;
    this.buildSlab(layout);
    this.buildCrowds(terrain, layout);
    this.loadPhoto(TERRAIN_PICTURES[terrain], 1, this.picture, gl.SRGB8_ALPHA8, onPicture);
    this.loadPhoto(TERRAIN_RELIEFS[terrain], 3, this.relief, gl.RGBA8, () => {
      this.drawHeights(0);
      onPicture();
    });
    this.drawHeights(0);
  }

  draw({ camera, unit, seconds, wake, growth, accent }: GroundFrame): void {
    const { gl, canvas, slab, layout } = this;
    if (!slab || !layout) return;
    if (MOVING.includes(this.terrain)) this.drawHeights(seconds, wake);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    for (const [slot, texture] of [this.heights, this.picture, this.shade, this.relief].entries()) {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    }

    const board = camera.transform.toFloat32Array();
    // The light belongs to the room, not to the table: it is turned into the space of the board
    const sun = [0, 4, 8].map((column) => SUN.reduce((sum, n, row) => sum + n * board[column + row], 0));
    const strength = Math.hypot(...sun) || 1;
    const eye = [2, 6, 10].map((n) => board[n]);
    const nearness = Math.hypot(...eye) || 1;
    const shared = {
      board,
      centre: camera.centre,
      eye: camera.eye,
      view: camera.view,
      perspective: camera.perspective,
      size: [layout.width, layout.height],
      sun: sun.map((n) => n / strength),
      toEye: eye.map((n) => n / nearness),
      reach: REACH[this.terrain],
      unit,
      seconds,
      wake,
      growth,
    };
    const kind = TERRAINS.indexOf(this.terrain);
    const maps = { heights: 0, picture: 1, shade: 2, relief: 3, kind };
    this.groundProgram.use({ ...shared, thickness: THICKNESS, accent }, maps);
    gl.bindVertexArray(slab.vao);
    gl.drawElements(gl.TRIANGLES, slab.count, gl.UNSIGNED_INT, 0);

    for (const { vao, corners, count, sway, glow, matter } of this.crowds) {
      this.propProgram.use({ ...shared, sway, glow }, { ...maps, matter });
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, corners, count);
    }
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private drawHeights(seconds: number, wake: [number, number] = [0, 1]): void {
    const { gl } = this;
    const { width, height, monstersRow, spellsRow, column } = this.layout!;
    const across = MOVING.includes(this.terrain) ? MOVING_HEIGHTS_WIDTH : HEIGHTS_WIDTH;
    const size: [number, number] = [across, Math.round((across * height) / width)];
    gl.activeTexture(gl.TEXTURE0);
    if (size.some((n, i) => n !== this.heightsSize[i])) {
      this.heightsSize = size;
      gl.bindTexture(gl.TEXTURE_2D, this.heights);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ...size, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.heightsTarget);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.heights, 0);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.relief);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.heightsTarget);
    gl.viewport(0, 0, ...size);
    gl.disable(gl.DEPTH_TEST);
    this.heightProgram.use(
      { size: [width, height], rows: [monstersRow, spellsRow, column], seconds, wake, reach: REACH[this.terrain] },
      { relief: 3, kind: TERRAINS.indexOf(this.terrain) }
    );
    gl.bindVertexArray(this.screen);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** A fine net for the top, and a strip around it for the four walls. */
  private buildSlab({ width, height }: Layout): void {
    const { gl } = this;
    if (this.slab) gl.deleteVertexArray(this.slab.vao);
    this.slab?.buffers.forEach((buffer) => gl.deleteBuffer(buffer));
    const across = COLUMNS;
    const down = Math.round((COLUMNS * height) / width);
    const spots: number[] = [];
    const order: number[] = [];
    const quads = (first: number, wide: number, long: number) => {
      for (let j = 0; j < long; j++) {
        for (let i = 0; i < wide; i++) {
          const a = first + j * (wide + 1) + i;
          order.push(a, a + 1, a + wide + 1, a + 1, a + wide + 2, a + wide + 1);
        }
      }
    };
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) spots.push(i / across, j / down, 0, 0);
    quads(0, across, down);
    const walls: [number, (n: number) => [number, number]][] = [
      [across, (n) => [n, 1]],
      [across, (n) => [n, 0]],
      [down, (n) => [0, n]],
      [down, (n) => [1, n]],
    ];
    for (const [wall, [steps, at]] of walls.entries()) {
      const first = spots.length / 4;
      for (const depth of [0, 1]) for (let i = 0; i <= steps; i++) spots.push(...at(i / steps), depth, wall + 1);
      quads(first, steps, 1);
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const corners = this.upload(new Float32Array(spots));
    this.attribute(this.groundProgram, 'spot', 4, 0, 0);
    const indices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(order), gl.STATIC_DRAW);
    this.slab = { vao, count: order.length, buffers: [corners, indices] };
  }

  private buildCrowds(terrain: Terrain, layout: Layout): void {
    const { gl } = this;
    this.crowds.forEach(({ vao }) => gl.deleteVertexArray(vao));
    this.crowdBuffers.forEach((buffer) => gl.deleteBuffer(buffer));
    this.crowdBuffers = [];
    const shade = new Float32Array(SHADE_WIDTH * Math.round((SHADE_WIDTH * layout.height) / layout.width));

    this.crowds = GROVES[terrain].map((grove, i) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const corners = shapeCorners(grove.shape as ShapeName);
      this.crowdBuffers.push(this.upload(corners));
      this.attribute(this.propProgram, 'corner', 3, 36, 0);
      this.attribute(this.propProgram, 'normal', 3, 36, 12);
      this.attribute(this.propProgram, 'paint', 3, 36, 24);
      const places = plant(grove, layout, 101 + i * 977);
      this.crowdBuffers.push(this.upload(places));
      this.attribute(this.propProgram, 'place', 4, 28, 0, 1);
      this.attribute(this.propProgram, 'tint', 3, 28, 16, 1);
      if (grove.shade) this.darken(shade, places, layout, grove.shade);
      return { vao, corners: corners.length / 9, count: places.length / 7, sway: grove.sway ?? 0, glow: grove.glow ?? 0, matter: MATTERS.indexOf(grove.matter ?? 'paint') };
    });

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.shade);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const bytes = Uint8Array.from(shade, (n) => Math.min(1, n) * 255);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SHADE_WIDTH, bytes.length / SHADE_WIDTH, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
  }

  /** Soft shadow on the ground at the foot of each thing. */
  private darken(shade: Float32Array, places: Float32Array, { width, height }: Layout, strength: number): void {
    const scale = SHADE_WIDTH / width;
    const rows = shade.length / SHADE_WIDTH;
    for (let i = 0; i < places.length; i += 7) {
      const [x, y, size] = places.subarray(i, i + 3);
      const reach = size * 0.5 * scale;
      const cx = (x + width / 2) * scale;
      const cy = (y + height / 2) * scale;
      for (let row = Math.max(0, Math.floor(cy - reach)); row <= Math.min(rows - 1, cy + reach); row++) {
        for (let col = Math.max(0, Math.floor(cx - reach)); col <= Math.min(SHADE_WIDTH - 1, cx + reach); col++) {
          const near = Math.max(0, 1 - Math.hypot(col + 0.5 - cx, row + 0.5 - cy) / reach);
          const at = row * SHADE_WIDTH + col;
          shade[at] = Math.max(shade[at], near * strength);
        }
      }
    }
  }

  /** Repeated without seams, and sharp even where the table moves away. */
  private loadPhoto(url: string, slot: number, texture: WebGLTexture, format: number, onLoad: () => void): void {
    const { gl, terrain } = this;
    const image = new Image();
    image.onload = () => {
      if (this.terrain !== terrain || gl.isContextLost()) return;
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
      if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      onLoad();
    };
    image.src = url;
  }

  private texture(): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 80, 70, 255]));
    for (const [name, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
    return texture;
  }

  private upload(data: Float32Array): WebGLBuffer {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  }

  /** Reads a value of each corner out of the last uploaded buffer, or of each thing when it is `perThing`. */
  private attribute(program: Program, name: string, parts: number, stride: number, offset: number, perThing = 0): void {
    const { gl } = this;
    const place = gl.getAttribLocation(program.handle, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, parts, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(place, perThing);
  }
}
