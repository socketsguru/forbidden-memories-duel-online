import { canEquip, getEquipBonus, isMonster, lookupFusion } from './catalog';
import type { CombinationStep } from './types';

export interface CombinationResult {
  cardId: number;
  equipBonus: number;
  debuffPenalty: number;
  steps: CombinationStep[];
  fusedCount: number;
  equipCount: number;
}

/**
 * Resolves a sequence of 1+ cards according to Forbidden Memories rules:
 * 1. Check fusion table (vanilla + Mod 15 overrides) FIRST.
 * 2. Check equip compatibility SECOND.
 * 3. Otherwise: monster vs non-monster keeps the monster; two monsters or two non-monsters keeps the second card.
 */
export function resolveCombination(
  cardIds: number[],
  initialEquipBonus = 0,
  initialDebuffPenalty = 0
): CombinationResult {
  if (cardIds.length === 0) {
    throw new Error('Cannot resolve empty card sequence');
  }
  let current = cardIds[0];
  let equipBonus = initialEquipBonus;
  let debuffPenalty = initialDebuffPenalty;
  let fusedCount = 0;
  let equipCount = 0;
  const steps: CombinationStep[] = [];

  for (let i = 1; i < cardIds.length; i++) {
    const next = cardIds[i];
    const fusionResult = lookupFusion(current, next);
    if (fusionResult !== null) {
      steps.push({ a: current, b: next, outcome: 'fusion', resultId: fusionResult, bonusDelta: 0, equipBonus: 0 });
      current = fusionResult;
      equipBonus = 0;
      debuffPenalty = 0;
      fusedCount++;
      continue;
    }

    const curIsMon = isMonster(current);
    const nextIsMon = isMonster(next);
    if (curIsMon && !nextIsMon && canEquip(next, current)) {
      const delta = getEquipBonus(next);
      equipBonus += delta;
      steps.push({ a: current, b: next, outcome: 'equip', resultId: current, bonusDelta: delta, equipBonus, debuffPenalty });
      equipCount++;
      continue;
    }
    if (!curIsMon && nextIsMon && canEquip(current, next)) {
      const delta = getEquipBonus(current);
      steps.push({ a: current, b: next, outcome: 'equip', resultId: next, bonusDelta: delta, equipBonus: delta });
      current = next;
      equipBonus = delta;
      debuffPenalty = 0;
      equipCount++;
      continue;
    }

    // Failure rule
    if (curIsMon && !nextIsMon) {
      steps.push({ a: current, b: next, outcome: 'fail_keep_first', resultId: current, bonusDelta: 0, equipBonus });
    } else {
      steps.push({ a: current, b: next, outcome: 'fail_keep_second', resultId: next, bonusDelta: 0, equipBonus: 0 });
      current = next;
      equipBonus = 0;
      debuffPenalty = 0;
    }
  }

  return { cardId: current, equipBonus, debuffPenalty, steps, fusedCount, equipCount };
}

/** Whether a card would do something for that monster: fuse into another one, or strengthen it. */
export function canJoin(cardId: number, monsterId: number): boolean {
  const { fusedCount, equipCount, cardId: result } = resolveCombination([monsterId, cardId]);
  return isMonster(result) && fusedCount + equipCount > 0;
}
