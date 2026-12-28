import { canEquip, computeStats, getCard, getRitual, hasStarAdvantage } from '@shared/catalog';
import { resolveCombination } from '@shared/combination';
import type { PlayerView, SanitizedMonsterSlot, SanitizedPlayerView, Terrain } from '@shared/types';
import { cardName } from './game-data';
import { t } from './i18n';

export interface FusionHint {
  handIndices: number[];
  cardId: number;
  atk: number;
}

export interface BattleForecast {
  label: string;
  tone: 'good' | 'bad' | 'even' | 'unknown';
}

export function monsterStats(terrain: Terrain, mon: SanitizedMonsterSlot, starBonus = 0) {
  if (mon.cardId === null) return null;
  return computeStats(terrain, mon.cardId, mon.equipBonus, mon.debuffPenalty, starBonus);
}

/** Best fusion available using only hand cards (2 or 3 of them). */
export function findBestFusion(hand: number[], terrain: Terrain): FusionHint | null {
  let best: FusionHint | null = null;
  const consider = (handIndices: number[]) => {
    const result = resolveCombination(handIndices.map((i) => hand[i]));
    if (result.fusedCount !== handIndices.length - 1 || getCard(result.cardId).category !== 'monster') return false;
    const { atk } = computeStats(terrain, result.cardId);
    const strongestPiece = Math.max(...handIndices.map((i) => computeStats(terrain, hand[i]).atk));
    if (atk > strongestPiece && atk > (best?.atk ?? 0)) best = { handIndices, cardId: result.cardId, atk };
    return true;
  };
  hand.forEach((_, a) =>
    hand.forEach((_, b) => {
      if (a === b || !consider([a, b])) return;
      hand.forEach((_, c) => {
        if (c !== a && c !== b) consider([a, b, c]);
      });
    })
  );
  return best;
}

/** True when adding the card to the current selection improves it instead of wasting a card. */
export function combinesWith(selection: number[], cardId: number): boolean {
  const before = resolveCombination(selection);
  const after = resolveCombination([...selection, cardId]);
  return after.fusedCount + after.equipCount > before.fusedCount + before.equipCount;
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
