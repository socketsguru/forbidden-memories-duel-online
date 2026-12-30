/**
 * Photographs web/brand/cover.html and web/public/favicon.svg with Chrome to get the picture shown by chats
 * and the icons of every device. Needs Google Chrome and ffmpeg. Usage: npm run build:brand
 */
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createServer } from 'vite';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PUBLIC = 'web/public';
const run = promisify(execFile);
const work = mkdtempSync(join(tmpdir(), 'yugi-brand-'));
const server = await createServer({ configFile: 'web/vite.config.ts', server: { port: 5199 }, logLevel: 'error' });

async function photograph(path, width, height) {
  const file = join(work, `${width}.png`);
  await run(CHROME, [
    '--headless=new', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${join(work, `profile-${width}`)}`, '--default-background-color=00000000',
    `--window-size=${width},${height}`, '--virtual-time-budget=4000', `--screenshot=${file}`, `http://localhost:5199${path}`,
  ], { timeout: 60_000 });
  return file;
}
const convert = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args]);

try {
  await server.listen();
  const cover = await photograph('/brand/cover.html', 1200, 630);
  const icon = await photograph('/favicon.svg', 512, 512);
  convert('-i', cover, '-q:v', '3', `${PUBLIC}/cover.jpg`);
  // iPhones round the corners themselves, over an opaque square
  convert('-f', 'lavfi', '-i', 'color=0x1b0e2e:s=180x180', '-i', icon, '-filter_complex', '[1]scale=180:180:flags=lanczos[i];[0][i]overlay',
    '-frames:v', '1', `${PUBLIC}/apple-touch-icon.png`);
  convert('-i', icon, '-vf', 'scale=48:48:flags=lanczos', `${PUBLIC}/favicon.ico`);
} finally {
  await server.close();
  rmSync(work, { recursive: true, force: true });
}
