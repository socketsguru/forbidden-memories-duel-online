import rawCards from './generated/cards.json';
import rawEquips from './generated/equips.json';
import rawFusions from './generated/fusions.json';
import rawGuardianStars from './generated/guardian-stars.json';
import rawRituals from './generated/rituals.json';
import type { CardTemplate, Terrain } from './types';

export interface RitualRecipe {
  ritual: number;
  tributes: number[];
  result: number;
}

export interface FieldRule {
  terrain: Terrain;
  label: string;
  plus: string[];
  minus: string[];
}

export const FIELD_SPELL_TO_TERRAIN: Record<number, Terrain> = {
  330: 'forest',
  331: 'wasteland',
  332: 'mountain',
  333: 'sogen',
  334: 'umi',
  335: 'yami',
};

export const FIELD_RULES: Record<Terrain, FieldRule> = {
  normal: { terrain: 'normal', label: 'Normal', plus: [], minus: [] },
  forest: { terrain: 'forest', label: 'Forest', plus: ['Beast-Warrior', 'Beast', 'Insect', 'Plant'], minus: [] },
  wasteland: { terrain: 'wasteland', label: 'Wasteland', plus: ['Zombie', 'Dinosaur', 'Rock'], minus: [] },
  mountain: { terrain: 'mountain', label: 'Mountain', plus: ['Dragon', 'Winged Beast', 'Thunder'], minus: [] },
  sogen: { terrain: 'sogen', label: 'Sogen', plus: ['Warrior', 'Beast-Warrior'], minus: [] },
  umi: { terrain: 'umi', label: 'Umi', plus: ['Fish', 'Sea Serpent', 'Thunder', 'Aqua'], minus: ['Machine', 'Pyro'] },
  yami: { terrain: 'yami', label: 'Yami', plus: ['Spellcaster', 'Fiend'], minus: ['Fairy'] },
};

export const STARTING_LP = 8000;
export const MAX_STAT = 9999;
/** Monsters fill the board from the center outwards. */
export const SLOT_FILL_ORDER = [2, 1, 3, 0, 4];

export const EXODIA_IDS = [17, 18, 19, 20, 21] as const;

export const TRAP_ATTACK_THRESHOLDS: { cardId: number; maxAtk: number }[] = [
  { cardId: 681, maxAtk: 500 },      // House of Adhesive Tape
  { cardId: 682, maxAtk: 1000 },     // Eatgaboon
  { cardId: 683, maxAtk: 1500 },     // Bear Trap
  { cardId: 684, maxAtk: 2000 },     // Invisible Wire
  { cardId: 685, maxAtk: 3000 },     // Acid Trap Hole
  { cardId: 686, maxAtk: Infinity }, // Widespread Ruin
];

export const MAGIC_DESTROY_BY_TYPE: Record<number, string> = {
  329: 'Dragon',  // Dragon Capture Jar
  653: 'Warrior', // Warrior Elimination
  656: 'Zombie',  // Eternal Rest
  660: 'Machine', // Stain Storm
  662: 'Insect',  // Eradicating Aerosol
  663: 'Rock',    // Breath of Light
  664: 'Fish',    // Eternal Draught
};

export const MAGIC_HEAL_AMOUNTS: Record<number, number> = {
  338: 200,  // Mooyan Curry
  339: 500,  // Red Medicine
  340: 1000, // Goblin's Secret Remedy
  341: 2000, // Soul of the Pure
  342: 5000, // Dian Keto the Cure Master
};

export const MAGIC_BURN_AMOUNTS: Record<number, number> = {
  343: 50,   // Sparks
  344: 100,  // Hinotama
  345: 200,  // Final Flame
  346: 500,  // Ookazi
  347: 1000, // Tremendous Fire
};

export const MAGIC_DEBUFF_AMOUNTS: Record<number, number> = {
  349: 500,  // Spellbinding Circle
  669: 1000, // Shadow Spell
};

const cardMap = new Map<number, CardTemplate>();
for (const c of rawCards as CardTemplate[]) {
  cardMap.set(c.id, c);
}

const fusionMap = new Map<number, number>();
function pairKey(a: number, b: number): number {
  return a <= b ? a * 1000 + b : b * 1000 + a;
}
for (const entry of rawFusions as [number, number, number][]) {
  fusionMap.set(pairKey(entry[0], entry[1]), entry[2]);
}

const equipMap = new Map<number, Set<number>>();
for (const [equipIdStr, targets] of Object.entries(rawEquips as Record<string, number[]>)) {
  equipMap.set(Number(equipIdStr), new Set(targets));
}

const ritualMap = new Map<number, RitualRecipe>();
for (const r of rawRituals as RitualRecipe[]) {
  ritualMap.set(r.ritual, {
    ritual: r.ritual,
    tributes: r.tributes,
    result: r.result,
  });
}

const { beats: beatsMap, weakTo: weakToMap } = rawGuardianStars as Record<'beats' | 'weakTo', Record<string, string>>;

export function getCard(id: number): CardTemplate {
  const c = cardMap.get(id);
  if (!c) {
    throw new Error(`Unknown card ID: ${id}`);
  }
  return c;
}

export function getCardCount(): number {
  return cardMap.size;
}

export function lookupFusion(a: number, b: number): number | null {
  return fusionMap.get(pairKey(a, b)) ?? null;
}

export function canEquip(equipId: number, monsterId: number): boolean {
  const set = equipMap.get(equipId);
  return set ? set.has(monsterId) : false;
}

export function getEquipBonus(equipId: number): number {
  // Megamorph (#657) grants +1000/+1000; all other equips grant +500/+500
  return equipId === 657 ? 1000 : 500;
}

export function getRitual(ritualSpellId: number): RitualRecipe | null {
  return ritualMap.get(ritualSpellId) ?? null;
}

export function getAllRituals(): RitualRecipe[] {
  return Array.from(ritualMap.values());
}

export function getFieldModifier(terrain: Terrain, cardType: string): number {
  const rule = FIELD_RULES[terrain];
  if (rule.plus.includes(cardType)) return 500;
  if (rule.minus.includes(cardType)) return -500;
  return 0;
}

/** What the favored guardian star adds to its monster. */
export const STAR_BONUS = 500;

export function hasStarAdvantage(starA: string, starB: string): boolean {
  if (!starA || !starB) return false;
  return beatsMap[starA] === starB;
}

/** The star that loses against the given one. */
export function starBeatenBy(star: string): string {
  return beatsMap[star];
}

/** The star that wins against the given one. */
export function starThatBeats(star: string): string {
  return weakToMap[star];
}

/** Picks the star that beats the enemy star, or at least one the enemy star does not beat. */
export function pickGuardianStar(stars: string[], enemyStar: string | null): string {
  const fallback = stars[0] ?? 'Sun';
  if (!enemyStar) return fallback;
  return (
    stars.find((s) => hasStarAdvantage(s, enemyStar)) ??
    stars.find((s) => !hasStarAdvantage(enemyStar, s)) ??
    fallback
  );
}

export function computeStats(
  terrain: Terrain,
  cardId: number,
  equipBonus = 0,
  debuffPenalty = 0,
  starBonus = 0
): { atk: number; def: number; delta: number } {
  const tpl = getCard(cardId);
  const delta = getFieldModifier(terrain, tpl.type) + equipBonus - debuffPenalty + starBonus;
  const clamp = (val: number) => Math.max(0, Math.min(MAX_STAT, val));
  return { atk: clamp((tpl.atk ?? 0) + delta), def: clamp((tpl.def ?? 0) + delta), delta };
}

export function isMonster(cardId: number): boolean {
  return getCard(cardId).category === 'monster';
}
