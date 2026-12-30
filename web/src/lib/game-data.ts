import {
  FIELD_RULES,
  MAGIC_BURN_AMOUNTS,
  MAGIC_DEBUFF_AMOUNTS,
  MAGIC_DESTROY_BY_TYPE,
  MAGIC_HEAL_AMOUNTS,
  TRAP_ATTACK_THRESHOLDS,
  getCard,
  getEquipBonus,
  getRitual,
} from '@shared/catalog';
import rawArtUrls from '@shared/generated/card-art-urls.json';
import type { Terrain } from '@shared/types';
import { t } from './i18n';

const ART_URLS = rawArtUrls as Record<string, string>;

export function getArtUrl(cardId: number, size: 'small' | 'large'): string {
  const file = ART_URLS[String(cardId)]?.split('/').pop();
  // Cards that only ever existed on the PS1 disc ship with the app
  return file ? `/art/${size}/${file}` : `/art-ps1/${cardId}.jpg`;
}

/** Card names are never translated: every language shows the original English one. */
export function cardName(cardId: number): string {
  return getCard(cardId).name;
}

export function starName(star: string): string {
  return t.stars[star] ?? star;
}

export function typeName(type: string): string {
  return t.monsterTypes[type] ?? type;
}

export const CATEGORY_ICONS = { magic: '🔮', trap: '🪤', equip: '🗡️', ritual: '🕯️' };

/** 'Dragón' for a monster, 'Trampa' for a trap. */
export function cardKind(cardId: number): string {
  const { category, type } = getCard(cardId);
  return category === 'monster' ? typeName(type) : t.categories[category];
}

/** Names of the terrains that strengthen a type of monster. */
export function terrainsThatHelp(type: string): string {
  return Object.values(FIELD_RULES)
    .filter((rule) => rule.plus.includes(type))
    .map((rule) => terrainName(rule.terrain))
    .join(', ');
}

export function terrainName(terrain: Terrain): string {
  return t.terrains[terrain];
}

/** The symbols of a terrain in words, for screen readers. */
export function describeTerrain(terrain: Terrain): string {
  const { plus, minus } = FIELD_RULES[terrain];
  const names = (types: string[]) => types.map(typeName).join(', ');
  return `${terrainName(terrain)}: ${t.effects.terrain(names(plus), names(minus))}`;
}

/** One short line telling what a non-monster card does. */
export function describeEffect(cardId: number): string {
  if (getCard(cardId).category === 'equip') return t.effects.equip(getEquipBonus(cardId));

  const ritual = getRitual(cardId);
  if (ritual) return t.effects.ritual(ritual.tributes.map(cardName).join(' + '));
  if (MAGIC_HEAL_AMOUNTS[cardId]) return t.effects.heal(MAGIC_HEAL_AMOUNTS[cardId]);
  if (MAGIC_BURN_AMOUNTS[cardId]) return t.effects.burn(MAGIC_BURN_AMOUNTS[cardId]);
  if (MAGIC_DEBUFF_AMOUNTS[cardId]) return t.effects.debuff(MAGIC_DEBUFF_AMOUNTS[cardId]);
  if (MAGIC_DESTROY_BY_TYPE[cardId]) return t.effects.destroyType(typeName(MAGIC_DESTROY_BY_TYPE[cardId]));
  const trap = TRAP_ATTACK_THRESHOLDS.find((rule) => rule.cardId === cardId);
  if (trap) return trap.maxAtk === Infinity ? t.effects.trapAny : t.effects.trapUpTo(trap.maxAtk);
  return t.cardEffects[cardId] ?? t.effects.onlyFusion;
}
