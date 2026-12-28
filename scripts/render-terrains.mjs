// Renders the board textures (web/public/terrain/*.webp) from procedural SVG filters.
// Needs Google Chrome and cwebp. Usage: node scripts/render-terrains.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT_DIR = path.resolve(import.meta.dirname, '../web/public/terrain');
const WIDTH = 1200;
const HEIGHT = 720;

/** One lit relief layer: fractal noise used as a height map. */
const relief = ({ id, freq, octaves, seed, type = 'fractalNoise', scale, color, light = 55, specular = 0 }) => `
  <filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="${type}" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.1 .5 0 0 -.2" result="h"/>
    <feDiffuseLighting in="h" surfaceScale="${scale}" lighting-color="${color}" result="d">
      <feDistantLight azimuth="235" elevation="${light}"/>
    </feDiffuseLighting>
    ${
      specular
        ? `<feSpecularLighting in="h" surfaceScale="${scale}" specularConstant="${specular}" specularExponent="22" lighting-color="#dff6ff" result="s">
             <feDistantLight azimuth="235" elevation="52"/>
           </feSpecularLighting>
           <feComposite in="s" in2="d" operator="arithmetic" k2="1" k3="1"/>`
        : ''
    }
  </filter>`;

const layer = (id, opacity = 1, blend = 'normal') =>
  `<rect width="100%" height="100%" filter="url(#${id})" opacity="${opacity}" style="mix-blend-mode:${blend}"/>`;

/** Deterministic pseudo random numbers, so every render is identical. */
const random = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function scatter(count, seed, draw) {
  const rand = random(seed);
  return Array.from({ length: count }, () => draw(rand() * WIDTH, rand() * HEIGHT, rand)).join('');
}

const slabs = () => {
  const lines = [];
  for (let y = 0; y <= HEIGHT; y += 144) {
    lines.push(`<path d="M0 ${y}H${WIDTH}"/>`);
    for (let x = (y / 144) % 2 ? 120 : 0; x <= WIDTH; x += 240) lines.push(`<path d="M${x} ${y}v144"/>`);
  }
  return `<g stroke="#0b0808" stroke-width="7" opacity=".75">${lines.join('')}</g>
          <g stroke="#e4c48a" stroke-width="1.5" opacity=".28" transform="translate(4 4)">${lines.join('')}</g>`;
};

const cracks = () =>
  scatter(46, 77, (x, y, rand) => {
    let d = `M${x} ${y}`;
    let angle = rand() * 6.28;
    for (let i = 0; i < 9; i++) {
      angle += (rand() - 0.5) * 1.5;
      d += `l${Math.cos(angle) * 30} ${Math.sin(angle) * 22}`;
    }
    return `<path d="${d}" fill="none" stroke="#2a1405" stroke-width="${2 + rand() * 4}" stroke-linejoin="bevel" opacity=".8"/>`;
  });

const blades = () =>
  scatter(2600, 31, (x, y, rand) => {
    const h = 16 + rand() * 26;
    const lean = (rand() - 0.25) * 16;
    const tone = ['#93a83a', '#6d8a2a', '#c0bf57', '#4c6a1e'][Math.floor(rand() * 4)];
    return `<path d="M${x} ${y}q${lean * 0.2} ${-h * 0.6} ${lean} ${-h}" stroke="${tone}" stroke-width="2" fill="none" opacity=".75"/>`;
  });

const leaves = () =>
  scatter(1300, 53, (x, y, rand) => {
    const tone = ['#1f6b2c', '#2f8a3a', '#14481f', '#4aa048', '#0f3a19'][Math.floor(rand() * 5)];
    const size = 9 + rand() * 17;
    return `<path d="M0 0q${size} ${-size * 0.7} ${size * 2} 0q${-size} ${size * 0.7} ${-size * 2} 0z" fill="${tone}"
      stroke="#07210e" stroke-width=".8" opacity=".9" transform="translate(${x} ${y}) rotate(${rand() * 360})"/>`;
  });

const TERRAINS = {
  normal: {
    filters: relief({ id: 'a', freq: '0.035', octaves: 6, seed: 4, scale: 7, color: '#7d6a55' }),
    body: layer('a') + slabs(),
    shade: 'rgba(12,8,12,.5)',
  },
  forest: {
    filters: relief({ id: 'a', freq: '0.05', octaves: 5, seed: 9, scale: 8, color: '#2e6a2f' }),
    body: layer('a') + leaves(),
    shade: 'rgba(2,20,8,.42)',
  },
  wasteland: {
    filters: relief({ id: 'a', freq: '0.012 0.03', octaves: 7, seed: 12, scale: 13, color: '#c98a49' }),
    body: layer('a') + cracks(),
    shade: 'rgba(36,16,2,.36)',
  },
  mountain: {
    filters: relief({ id: 'a', freq: '0.009 0.013', octaves: 8, seed: 21, scale: 62, color: '#a08d80', light: 48 }),
    body: layer('a'),
    shade: 'rgba(16,14,20,.3)',
  },
  sogen: {
    filters: relief({ id: 'a', freq: '0.02', octaves: 5, seed: 15, scale: 8, color: '#7f8f34' }),
    body: layer('a') + blades(),
    shade: 'rgba(24,26,4,.34)',
  },
  umi: {
    filters: relief({
      id: 'a', freq: '0.006 0.019', octaves: 2, seed: 6, type: 'turbulence', scale: 26, color: '#1b86c4', light: 62, specular: 0.7,
    }),
    body: layer('a'),
    shade: 'rgba(0,18,44,.3)',
  },
  yami: {
    filters: `<filter id="a" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="6" seed="33" result="n"/>
      <feDisplacementMap in="n" in2="n" scale="190" xChannelSelector="R" yChannelSelector="G"/>
      <feColorMatrix type="matrix" values="1.7 0 0 0 -.56  .5 0 0 0 -.2  2.5 0 0 0 -.72  0 0 0 0 1"/>
    </filter>`,
    body: layer('a'),
    shade: 'rgba(8,0,20,.36)',
  },
};

const tmp = mkdtempSync(path.join(tmpdir(), 'terrains-'));
mkdirSync(OUT_DIR, { recursive: true });
for (const [name, { filters, body, shade }] of Object.entries(TERRAINS)) {
  const html = path.join(tmp, `${name}.html`);
  const png = path.join(tmp, `${name}.png`);
  writeFileSync(
    html,
    `<!doctype html><body style="margin:0;overflow:hidden"><svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" style="display:block">
      <defs>${filters}<radialGradient id="v" r=".75"><stop offset=".45" stop-color="${shade}"/><stop offset="1" stop-color="rgba(0,0,0,.82)"/></radialGradient></defs>
      ${body}<rect width="100%" height="100%" fill="url(#v)"/></svg></body>`
  );
  execFileSync(
    CHROME,
    ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${path.join(tmp, 'profile')}`, `--window-size=${WIDTH},${HEIGHT}`, `--screenshot=${png}`, html],
    { stdio: 'ignore', timeout: 30_000 }
  );
  execFileSync('cwebp', ['-quiet', '-q', '72', png, '-o', path.join(OUT_DIR, `${name}.webp`)]);
}
rmSync(tmp, { recursive: true });
