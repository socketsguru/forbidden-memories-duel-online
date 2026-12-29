import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/**
 * Splits every terrain texture into layers by height. The board stacks them in 3D, so the
 * ground has real relief. Run it again whenever a texture changes.
 */
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web/public/terrain');
/** Part of the ground each layer covers, from the lowest to the highest. */
const LAYERS = [0.72, 0.48, 0.24];
/** How strongly each terrain is lit, and how much its height is smoothed first (px). */
const TERRAINS = {
  normal: { light: 5, blur: 2.2 },
  forest: { light: 4.5, blur: 2.5 },
  wasteland: { light: 5, blur: 2.5 },
  mountain: { light: 5, blur: 3 },
  sogen: { light: 4, blur: 2 },
  umi: { light: 3.5, blur: 4 },
  yami: { light: 3, blur: 6 },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

for (const [name, { light, blur }] of Object.entries(TERRAINS)) {
  const image = sharp(path.join(dir, `${name}.webp`)).removeAlpha();
  const { data: rgb, info } = await image.clone().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const grey = await image.clone().greyscale().blur(blur).extractChannel(0).raw().toBuffer();

  const sorted = Uint8Array.from(grey).sort();
  const level = (share) => sorted[Math.floor(clamp(share, 0, 0.999) * sorted.length)];
  const at = (x, y) => grey[clamp(y, 0, height - 1) * width + clamp(x, 0, width - 1)];

  // Light from the upper left: slopes facing it shine, the opposite ones fall in shadow
  const lit = Buffer.alloc(rgb.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const slope = at(x + 2, y) - at(x - 2, y) + at(x, y + 2) - at(x, y - 2);
      const shade = clamp(1 + (slope * light) / 255, 0.45, 1.7);
      for (let c = 0; c < 3; c++) {
        const i = (y * width + x) * 3 + c;
        lit[i] = clamp(rgb[i] * shade, 0, 255);
      }
    }
  }

  const save = (pixels, channels, file, quality) =>
    sharp(pixels, { raw: { width, height, channels } }).webp({ quality }).toFile(path.join(dir, file));
  await save(lit, 3, `${name}-0.webp`, 72);

  for (const [i, share] of LAYERS.entries()) {
    const threshold = level(1 - share);
    const layer = Buffer.alloc(width * height * 4);
    // Higher ground is a little brighter
    const lift = 1 + (i + 1) * 0.05;
    for (let p = 0; p < width * height; p++) {
      for (let c = 0; c < 3; c++) layer[p * 4 + c] = clamp(lit[p * 3 + c] * lift, 0, 255);
      layer[p * 4 + 3] = clamp((grey[p] - threshold) * 28 + 128, 0, 255);
    }
    await save(layer, 4, `${name}-${i + 1}.webp`, 66);
  }
  console.log(name, 'done');
}
