import type { AiDifficulty, BattleMode, GameState, PlayPayload } from '../../../shared/types';
import {
  FIELD_SPELL_TO_TERRAIN,
  MAGIC_BURN_AMOUNTS,
  MAGIC_HEAL_AMOUNTS,
  getCard,
  getFieldModifier,
  getRitual,
  hasStarAdvantage,
} from './catalog';
import { BOARD_SLOTS, getEffectiveStats, resolveCombination } from './rules';

interface CandidatePlay {
  score: number;
  payload: PlayPayload;
}

function randomFloat(): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] / 0xffffffff;
}

function pickImperfectIndex(length: number, difficulty: AiDifficulty): number {
  if (length <= 1) return 0;
  const roll = randomFloat();
  if (difficulty === 'easy') {
    if (roll < 0.4) return Math.min(length - 1, Math.floor(randomFloat() * Math.min(length, 5)));
    if (roll < 0.65) return Math.min(length - 1, 1);
    return 0;
  }
  if (difficulty === 'medium') {
    if (roll < 0.2) return Math.min(length - 1, 1 + Math.floor(randomFloat() * Math.min(length - 1, 3)));
    return 0;
  }
  // hard
  if (roll < 0.06) return Math.min(length - 1, 1);
  return 0;
}

export function chooseAiPlay(state: GameState, seat: 0 | 1): PlayPayload {
  const me = state.players[seat];
  const opp = state.players[seat === 0 ? 1 : 0];
  const difficulty = state.aiDifficulty;
  const candidates: CandidatePlay[] = [];

  const oppMaxAtk = opp.monsters.reduce((mx, m) => (m ? Math.max(mx, getEffectiveStats(state, m).atk) : mx), 0);
  const myEmptySlot = me.monsters.findIndex((m) => m === null);
  const myMtEmpty = me.magicTraps.findIndex((m) => m === null);

  const scoreMonster = (cardId: number, equipBonus: number, debuffPenalty: number): { score: number; mode: BattleMode; star: string } => {
    const tpl = getCard(cardId);
    const fMod = getFieldModifier(state.terrain, tpl.type);
    const atk = (tpl.atk ?? 0) + fMod + equipBonus - debuffPenalty;
    const def = (tpl.def ?? 0) + fMod + equipBonus - debuffPenalty;
    const mode: BattleMode = oppMaxAtk > atk && def >= atk ? 'def' : 'atk';
    const baseScore = mode === 'atk' ? atk : def * 0.9;
    // Choose Guardian Star with advantage against opponent's strongest monster when possible
    let star = tpl.stars[0] ?? 'Sun';
    const oppMon = opp.monsters.find((m) => m !== null);
    if (oppMon) {
      const oppStar = oppMon.guardianStar;
      const best = tpl.stars.find((s) => hasStarAdvantage(s, oppStar));
      if (best) star = best;
    }
    return { score: baseScore, mode, star };
  };

  // 1-card plays
  for (let i = 0; i < me.hand.length; i++) {
    const cid = me.hand[i];
    const tpl = getCard(cid);
    if (tpl.category === 'monster' && myEmptySlot !== -1) {
      const ev = scoreMonster(cid, 0, 0);
      candidates.push({
        score: ev.score,
        payload: { handIndices: [i], targetSlot: myEmptySlot, mode: ev.mode, guardianStar: ev.star, faceUp: true },
      });
    } else if (tpl.category === 'trap' && myMtEmpty !== -1) {
      candidates.push({
        score: opp.monsters.length > 0 ? 1550 : 1200,
        payload: { handIndices: [i], mode: 'atk', faceUp: false },
      });
    } else if (tpl.category === 'magic') {
      if (cid === 337 && opp.monsters.some((m) => m !== null)) {
        candidates.push({ score: 2600 + oppMaxAtk * 0.4, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 348 && opp.monsters.some((m) => m !== null) && me.remainingTurnsNoAttack === 0) {
        candidates.push({ score: 1750, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (FIELD_SPELL_TO_TERRAIN[cid] && state.terrain !== FIELD_SPELL_TO_TERRAIN[cid]) {
        candidates.push({ score: 1650, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (MAGIC_HEAL_AMOUNTS[cid] && me.lp <= 6500) {
        candidates.push({ score: 1400 + MAGIC_HEAL_AMOUNTS[cid] * 0.25, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (MAGIC_BURN_AMOUNTS[cid]) {
        candidates.push({
          score: opp.lp <= MAGIC_BURN_AMOUNTS[cid] ? 9999 : 1100 + MAGIC_BURN_AMOUNTS[cid] * 0.5,
          payload: { handIndices: [i], mode: 'atk', faceUp: true },
        });
      }
    } else if (tpl.category === 'ritual') {
      const rit = getRitual(cid);
      if (rit) {
        const used: number[] = [];
        const hasAll = rit.tributes.every((tid) => {
          const idx = me.monsters.findIndex((m, si) => m !== null && m.cardId === tid && !used.includes(si));
          if (idx === -1) return false;
          used.push(idx);
          return true;
        });
        if (hasAll) {
          const ev = scoreMonster(rit.result, 0, 0);
          candidates.push({
            score: ev.score + 800,
            payload: { handIndices: [i], mode: ev.mode, guardianStar: ev.star, faceUp: true },
          });
        }
      }
    }
  }

  // 2-card hand fusions/equips
  for (let i = 0; i < me.hand.length; i++) {
    for (let j = 0; j < me.hand.length; j++) {
      if (i === j) continue;
      const res = resolveCombination([me.hand[i], me.hand[j]]);
      if (res.fusedCount === 0 && res.equipCount === 0) continue;
      const tpl = getCard(res.cardId);
      if (tpl.category === 'monster' && myEmptySlot !== -1) {
        const ev = scoreMonster(res.cardId, res.equipBonus, res.debuffPenalty);
        candidates.push({
          score: ev.score + 200, // slight preference for cool fusions
          payload: { handIndices: [i, j], targetSlot: myEmptySlot, mode: ev.mode, guardianStar: ev.star, faceUp: true },
        });
      }
    }
  }

  // Fuse/Equip 1 hand card onto an existing friendly monster
  for (let slotIdx = 0; slotIdx < BOARD_SLOTS; slotIdx++) {
    const existing = me.monsters[slotIdx];
    if (!existing) continue;
    for (let i = 0; i < me.hand.length; i++) {
      const res = resolveCombination([existing.cardId, me.hand[i]], existing.equipBonus, existing.debuffPenalty);
      if (res.fusedCount === 0 && res.equipCount === 0) continue;
      const tpl = getCard(res.cardId);
      if (tpl.category === 'monster') {
        const oldStats = getEffectiveStats(state, existing);
        const ev = scoreMonster(res.cardId, res.equipBonus, res.debuffPenalty);
        if (ev.score > oldStats.atk) {
          candidates.push({
            score: ev.score + 120,
            payload: { handIndices: [i], targetSlot: slotIdx, mode: ev.mode, guardianStar: ev.star, faceUp: true },
          });
        }
      }
    }
  }

  if (candidates.length === 0) {
    // Fallback: play first monster or first card
    const firstMon = me.hand.findIndex((id) => getCard(id).category === 'monster');
    return {
      handIndices: [firstMon >= 0 ? firstMon : 0],
      targetSlot: myEmptySlot >= 0 ? myEmptySlot : null,
      mode: 'def',
      faceUp: firstMon >= 0,
    };
  }

  candidates.sort((a, b) => b.score - a.score);
  const chosenIdx = pickImperfectIndex(candidates.length, difficulty);
  return candidates[chosenIdx].payload;
}

export interface AiAttackDecision {
  attackerSlot: number;
  targetSlot: number | 'direct';
}

export function chooseAiAttack(state: GameState, seat: 0 | 1): AiAttackDecision | null {
  if (state.turnNumber === 1) return null;
  const me = state.players[seat];
  const opp = state.players[seat === 0 ? 1 : 0];
  if (me.remainingTurnsNoAttack > 0) return null;

  const attackers = me.monsters
    .map((m, idx) => ({ m, idx }))
    .filter(({ m }) => m !== null && m.mode === 'atk' && !m.attackedThisTurn);
  if (attackers.length === 0) return null;

  const oppMonsters = opp.monsters
    .map((m, idx) => ({ m, idx }))
    .filter(({ m }) => m !== null);

  // Direct attack when opponent field is empty
  if (oppMonsters.length === 0) {
    return { attackerSlot: attackers[0].idx, targetSlot: 'direct' };
  }

  const options: (AiAttackDecision & { gain: number })[] = [];
  for (const atk of attackers) {
    const atkMon = atk.m!;
    for (const def of oppMonsters) {
      const defMon = def.m!;
      const starA = hasStarAdvantage(atkMon.guardianStar, defMon.guardianStar) ? 500 : 0;
      const starD = hasStarAdvantage(defMon.guardianStar, atkMon.guardianStar) ? 500 : 0;
      const aStats = getEffectiveStats(state, atkMon, starA);
      const dStats = getEffectiveStats(state, defMon, starD);
      const targetVal = defMon.mode === 'atk' ? dStats.atk : dStats.def;
      const gain = aStats.atk - targetVal;
      if (gain > 0 || (state.aiDifficulty === 'easy' && gain > -600 && randomFloat() < 0.25)) {
        options.push({ attackerSlot: atk.idx, targetSlot: def.idx, gain });
      }
    }
  }

  if (options.length === 0) return null;
  options.sort((a, b) => b.gain - a.gain);
  return { attackerSlot: options[0].attackerSlot, targetSlot: options[0].targetSlot };
}
