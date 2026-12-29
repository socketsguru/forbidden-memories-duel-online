import { canJoin } from '@shared/combination';
import { computeStats, getCard, getRitual, lookupFusion } from '@shared/catalog';
import type { SanitizedMonsterSlot, SanitizedPlayerView, Terrain } from '@shared/types';
import { cardName } from './game-data';

export function monsterStats(terrain: Terrain, mon: SanitizedMonsterSlot, starBonus = 0) {
  if (mon.cardId === null) return null;
  return computeStats(terrain, mon.cardId, mon.equipBonus, mon.debuffPenalty, starBonus);
}

/** Hand cards that can fuse with something in the hand or on the board. Which one, and into what, is for the player to find out. */
export function findFusable(hand: number[], player: SanitizedPlayerView): boolean[] {
  const onBoard = player.monsters.flatMap((m) => (m?.cardId != null ? [m.cardId] : []));
  return hand.map((cardId, i) =>
    [...hand.filter((_, other) => other !== i), ...onBoard].some((other) => lookupFusion(cardId, other) !== null)
  );
}

export function missingTributes(ritualId: number, player: SanitizedPlayerView): string[] {
  const available = player.monsters.map((m) => m?.cardId ?? null);
  return (getRitual(ritualId)?.tributes ?? []).flatMap((id) => {
    const idx = available.indexOf(id);
    if (idx === -1) return [cardName(id)];
    available[idx] = null;
    return [];
  });
}

export function canActivateSet(cardId: number, player: SanitizedPlayerView): boolean {
  const { category } = getCard(cardId);
  if (category === 'trap') return false;
  if (category === 'ritual') return missingTributes(cardId, player).length === 0;
  if (category === 'equip') return player.monsters.some((m) => m?.cardId != null && canJoin(cardId, m.cardId));
  return true;
}
