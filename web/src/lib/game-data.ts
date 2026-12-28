import rawArtUrls from '@shared/generated/card-art-urls.json';
import rawCards from '@shared/generated/cards.json';
import rawEquips from '@shared/generated/equips.json';
import rawFusions from '@shared/generated/fusions.json';
import type { CardTemplate, Terrain } from '@shared/types';

export const CARD_MAP = new Map<number, CardTemplate>(
  (rawCards as CardTemplate[]).map((c) => [c.id, c])
);

export const ART_URLS = rawArtUrls as Record<string, string>;

const FUSION_MAP = new Map<number, number>();
function pairKey(a: number, b: number): number {
  return a <= b ? a * 1000 + b : b * 1000 + a;
}
for (const entry of rawFusions as [number, number, number][]) {
  FUSION_MAP.set(pairKey(entry[0], entry[1]), entry[2]);
}

const EQUIP_MAP = new Map<number, Set<number>>();
for (const [k, list] of Object.entries(rawEquips as Record<string, number[]>)) {
  EQUIP_MAP.set(Number(k), new Set(list));
}

export const TERRAIN_INFO: Record<Terrain, { label: string; desc: string; spellId: number | null; plus: string[]; minus: string[] }> = {
  normal: { label: 'Normal', desc: 'Sin modificadores de terreno', spellId: null, plus: [], minus: [] },
  forest: { label: 'Forest', desc: '+500 Beast / Beast-Warrior / Insect / Plant', spellId: 330, plus: ['Beast-Warrior', 'Beast', 'Insect', 'Plant'], minus: [] },
  wasteland: { label: 'Wasteland', desc: '+500 Zombie / Dinosaur / Rock', spellId: 331, plus: ['Zombie', 'Dinosaur', 'Rock'], minus: [] },
  mountain: { label: 'Mountain', desc: '+500 Dragon / Winged Beast / Thunder', spellId: 332, plus: ['Dragon', 'Winged Beast', 'Thunder'], minus: [] },
  sogen: { label: 'Sogen', desc: '+500 Warrior / Beast-Warrior', spellId: 333, plus: ['Warrior', 'Beast-Warrior'], minus: [] },
  umi: { label: 'Umi', desc: '+500 Fish / Sea Serpent / Thunder / Aqua · -500 Machine / Pyro', spellId: 334, plus: ['Fish', 'Sea Serpent', 'Thunder', 'Aqua'], minus: ['Machine', 'Pyro'] },
  yami: { label: 'Yami', desc: '+500 Spellcaster / Fiend · -500 Fairy', spellId: 335, plus: ['Spellcaster', 'Fiend'], minus: ['Fairy'] },
};

export function getCard(id: number): CardTemplate | null {
  return CARD_MAP.get(id) ?? null;
}

export function getCardArtUrl(id: number): string | null {
  return ART_URLS[String(id)] ?? null;
}

export function getFieldMod(terrain: Terrain, type: string): number {
  const info = TERRAIN_INFO[terrain];
  if (info.plus.includes(type)) return 500;
  if (info.minus.includes(type)) return -500;
  return 0;
}

export function previewCombo(cardIds: number[], baseBonus = 0): { cardId: number; equipBonus: number; kind: 'single' | 'fusion' | 'equip' | 'fail' } | null {
  if (cardIds.length === 0) return null;
  let cur = cardIds[0];
  let bonus = baseBonus;
  let fused = false;
  let equipped = false;
  for (let i = 1; i < cardIds.length; i++) {
    const next = cardIds[i];
    const f = FUSION_MAP.get(pairKey(cur, next));
    if (f !== undefined) {
      cur = f;
      bonus = 0;
      fused = true;
      continue;
    }
    const c1 = CARD_MAP.get(cur);
    const c2 = CARD_MAP.get(next);
    if (c1 && c2) {
      if (c1.category === 'monster' && c2.category !== 'monster' && EQUIP_MAP.get(next)?.has(cur)) {
        bonus += next === 657 ? 1000 : 500;
        equipped = true;
        continue;
      }
      if (c1.category !== 'monster' && c2.category === 'monster' && EQUIP_MAP.get(cur)?.has(next)) {
        cur = next;
        bonus = cur === 657 ? 1000 : 500;
        equipped = true;
        continue;
      }
      if (c1.category === 'monster' && c2.category !== 'monster') {
        continue;
      }
    }
    cur = next;
    bonus = 0;
  }
  if (cardIds.length === 1) return { cardId: cur, equipBonus: bonus, kind: 'single' };
  if (fused) return { cardId: cur, equipBonus: bonus, kind: 'fusion' };
  if (equipped) return { cardId: cur, equipBonus: bonus, kind: 'equip' };
  return { cardId: cur, equipBonus: bonus, kind: 'fail' };
}
