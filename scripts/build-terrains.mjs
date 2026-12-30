// Turns photographs of real ground into the two pictures of every terrain. Needs ffmpeg and cwebp.
// Usage: node scripts/build-terrains.mjs <folder>, with <terrain>.color.jpg, .normal.jpg (OpenGL), .arm.jpg and .height.jpg
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const MEDIA = path.resolve(import.meta.dirname, '../web/media');
const source = path.resolve(process.argv[2]);
const scratch = mkdtempSync(path.join(tmpdir(), 'terrains-'));

function render(inputs, filter, out, quality) {
  const png = path.join(scratch, 'out.png');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs.flatMap((file) => ['-i', file]), '-filter_complex', filter, '-frames:v', '1', png]);
  execFileSync('cwebp', ['-quiet', '-sharp_yuv', '-q', String(quality), png, '-o', out]);
}

mkdirSync(path.join(MEDIA, 'terrain-relief'), { recursive: true });
for (const terrain of readdirSync(source).flatMap((name) => name.match(/^(\w+)\.color\.jpg$/)?.[1] ?? [])) {
  const [color, normal, arm, height] = ['color', 'normal', 'arm', 'height'].map((map) => path.join(source, `${terrain}.${map}.jpg`));
  // The shadow of every crack goes into the color
  render(
    [color, arm],
    '[1]setsar=1,format=gbrp,extractplanes=r,format=gray,split=3[a][b][c];[a][b][c]mergeplanes=0x001020:gbrp[ao];[0]setsar=1,format=gbrp[k];[k][ao]blend=all_mode=multiply:all_opacity=0.8',
    path.join(MEDIA, 'terrain', `${terrain}.webp`),
    78
  );
  // Red and green lean the light, blue is the height
  render(
    [normal, height],
    '[0]setsar=1,format=gbrp,extractplanes=r+g[r][g];[1]setsar=1,format=gbrp,normalize,format=gray,setsar=1[h];[g][h][r]mergeplanes=0x001020:gbrp',
    path.join(MEDIA, 'terrain-relief', `${terrain}.webp`),
    82
  );
}
rmSync(scratch, { recursive: true });
