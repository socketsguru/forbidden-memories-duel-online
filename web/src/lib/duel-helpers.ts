import { canEquip, computeStats, getCard, getRitual, hasStarAdvantage, lookupFusion } from '@shared/catalog';
import type { PlayerView, SanitizedMonsterSlot, SanitizedPlayerView, Terrain } from '@shared/types';
import { cardName } from './game-data';
import { t } from './i18n';

export interface BattleForecast {
  label: string;
  tone: 'good' | 'bad' | 'even' | 'unknown';
}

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
  if (category === 'equip') return player.monsters.some((m) => m?.cardId != null && canEquip(cardId, m.cardId));
  return true;
}

export function forecastBattle(
  view: PlayerView,
  attacker: SanitizedMonsterSlot,
  defender: SanitizedMonsterSlot
): BattleForecast {
  if (!defender.faceUp || !defender.guardianStar || !attacker.guardianStar) return { label: '?', tone: 'unknown' };
  const attackStar = hasStarAdvantage(attacker.guardianStar, defender.guardianStar) ? 500 : 0;
  const defenseStar = hasStarAdvantage(defender.guardianStar, attacker.guardianStar) ? 500 : 0;
  const power = monsterStats(view.terrain, attacker, attackStar)!.atk;
  const rival = monsterStats(view.terrain, defender, defenseStar)!;
  const margin = power - (defender.mode === 'def' ? rival.def : rival.atk);
  if (margin === 0) return { label: t.forecast.tie, tone: 'even' };
  if (margin < 0) return { label: t.forecast.lose(-margin), tone: 'bad' };
  return { label: defender.mode === 'def' ? t.forecast.destroy : t.forecast.destroyWithDamage(margin), tone: 'good' };
}
