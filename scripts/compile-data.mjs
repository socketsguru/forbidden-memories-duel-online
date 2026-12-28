import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const outDir = path.join(rootDir, 'shared', 'generated');

fs.mkdirSync(outDir, { recursive: true });

function writeJson(filename, payload) {
  const target = path.join(outDir, filename);
  fs.writeFileSync(target, JSON.stringify(payload), 'utf8');
  return fs.statSync(target).size;
}

// 1. Compile cards.yaml with the 3 verified PS1 disk corrections
const rawCardsYaml = fs.readFileSync(path.join(dataDir, 'cards.yaml'), 'utf8');
const rawCards = YAML.parse(rawCardsYaml);
if (!Array.isArray(rawCards) || rawCards.length !== 722) {
  throw new Error(`Expected 722 cards in cards.yaml, got ${rawCards?.length}`);
}

const cardFixes = {
  467: { type: 'Winged Beast' }, // Crimson Sunbird
  624: { level: 5 }, // High Tide Gyojin
  641: { level: 5 }, // Invader of the Throne
};

const cards = rawCards.map((c) => {
  const fix = cardFixes[c.id] ?? {};
  const type = fix.type ?? c.type;
  const isSpellOrTrap = type === 'Magic' || type === 'Trap' || type === 'Equip' || type === 'Ritual';
  return {
    id: Number(c.id),
    name: String(c.name),
    type: String(type),
    level: isSpellOrTrap ? 0 : Number(fix.level ?? c.level ?? 0),
    atk: isSpellOrTrap ? null : Number(c.baseAttack ?? 0),
    def: isSpellOrTrap ? null : Number(c.baseDefense ?? 0),
    stars: Array.isArray(c.guardianStars) ? c.guardianStars.slice(0, 2) : [],
    category: isSpellOrTrap ? type.toLowerCase() : 'monster',
  };
});
cards.sort((a, b) => a.id - b.id);

// 2. Compile fusions = vanilla + Mod 15 overrides (excluding unconfirmed candidates)
const vanillaFusions = JSON.parse(fs.readFileSync(path.join(dataDir, 'vanilla-fusions.json'), 'utf8'));
const mod15 = JSON.parse(fs.readFileSync(path.join(dataDir, 'mod15-overrides.json'), 'utf8'));

const fusionMap = new Map();
for (const entry of vanillaFusions.fusions ?? vanillaFusions) {
  const [a, b, result] = Array.isArray(entry) ? entry : [entry.with[0], entry.with[1], entry.result];
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  fusionMap.set(`${lo}:${hi}`, Number(result));
}
for (const pair of mod15.remove ?? []) {
  const lo = Math.min(pair[0], pair[1]);
  const hi = Math.max(pair[0], pair[1]);
  fusionMap.delete(`${lo}:${hi}`);
}
let mod15Applied = 0;
for (const ov of mod15.fusions ?? []) {
  const [a, b] = ov.with;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  fusionMap.set(`${lo}:${hi}`, Number(ov.result));
  mod15Applied++;
}
const fusions = Array.from(fusionMap.entries()).map(([key, result]) => {
  const [lo, hi] = key.split(':').map(Number);
  return [lo, hi, result];
});

// 3. Copy/normalize equips, rituals, guardian stars
const equipsRaw = JSON.parse(fs.readFileSync(path.join(dataDir, 'vanilla-equips.json'), 'utf8'));
const equips = equipsRaw.equips ?? equipsRaw;

const ritualsRaw = JSON.parse(fs.readFileSync(path.join(dataDir, 'vanilla-rituals.json'), 'utf8'));
const rituals = ritualsRaw.rituals ?? ritualsRaw;

const guardianStars = JSON.parse(fs.readFileSync(path.join(dataDir, 'guardian-stars.json'), 'utf8'));

// 4. Parse art-proposals/catalogo.csv for YGOProDeck Full image URLs (706/722)
const csvPath = path.join(rootDir, 'art-proposals', 'catalogo.csv');
const artUrls = {};
if (fs.existsSync(csvPath)) {
  const csvText = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = csvText.split(/\r?\n/).filter(Boolean);
  const parseCsvLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };
  const headers = parseCsvLine(lines[0]);
  const idIdx = headers.indexOf('fm_id');
  const urlIdx = headers.indexOf('image_url');
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const id = Number(cols[idIdx]);
    const url = (cols[urlIdx] ?? '').trim();
    if (id && url.startsWith('https://')) {
      artUrls[id] = url;
    }
  }
}

const stats = {
  cards: `${cards.length} (${writeJson('cards.json', cards)} bytes)`,
  fusions: `${fusions.length} (+${mod15Applied} Mod 15 overrides) (${writeJson('fusions.json', fusions)} bytes)`,
  equips: `${Object.keys(equips).length} (${writeJson('equips.json', equips)} bytes)`,
  rituals: `${rituals.length} (${writeJson('rituals.json', rituals)} bytes)`,
  guardianStars: `${writeJson('guardian-stars.json', guardianStars)} bytes`,
  artUrls: `${Object.keys(artUrls).length} (${writeJson('card-art-urls.json', artUrls)} bytes)`,
};
console.log('Compiled game data:', stats);
