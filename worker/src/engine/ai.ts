import {
  FIELD_SPELL_TO_TERRAIN,
  MAGIC_DEBUFF_AMOUNTS,
  MAGIC_BURN_AMOUNTS,
  MAGIC_HEAL_AMOUNTS,
  SLOT_FILL_ORDER,
  computeStats,
  getCard,
  getRitual,
  hasStarAdvantage,
  pickGuardianStar,
} from '../../../shared/catalog';
import { resolveCombination } from '../../../shared/combination';
import type { AiDifficulty, BattleMode, GameState, MonsterSlot, PlayPayload } from '../../../shared/types';
import { BOARD_SLOTS, getEffectiveStats } from './rules';

/** The AI does not peek: it assumes this power for monsters it cannot see. */
const HIDDEN_POWER_GUESS = 1500;
/** With a couple of monsters on the board, a trap is worth more than one more average monster. */
const TRAP_SCORE_WITH_DEFENDERS = 1850;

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

function visiblePower(state: GameState, slot: MonsterSlot, starBonus = 0): number {
  if (!slot.faceUp) return HIDDEN_POWER_GUESS;
  const stats = getEffectiveStats(state, slot, starBonus);
  return slot.mode === 'atk' ? stats.atk : stats.def;
}

/** A legal play for whoever has no better idea: the first card that fits in an empty zone, face down. */
export function chooseForcedPlay(state: GameState, seat: 0 | 1): PlayPayload {
  const { hand, monsters, magicTraps } = state.players[seat];
  const emptySlot = SLOT_FILL_ORDER.find((slot) => monsters[slot] === null);
  const hasMagicRoom = magicTraps.includes(null);
  const fits = (id: number) => (getCard(id).category === 'monster' ? emptySlot !== undefined : hasMagicRoom);
  const index = Math.max(0, hand.findIndex(fits));
  // With no room left, the new card takes the place of an old one
  const place = getCard(hand[index]).category === 'monster' ? { targetSlot: emptySlot ?? 0 } : hasMagicRoom ? {} : { mtSlot: 0 };
  return { handIndices: [index], mode: 'atk', faceUp: false, ...place };
}

export function chooseAiPlay(state: GameState, seat: 0 | 1): PlayPayload {
  const me = state.players[seat];
  const opp = state.players[seat === 0 ? 1 : 0];
  const difficulty = state.aiDifficulty;
  const candidates: CandidatePlay[] = [];

  const oppVisible = opp.monsters.filter((m): m is MonsterSlot => m !== null && m.faceUp);
  const oppHasMonsters = opp.monsters.some((m) => m !== null);
  const hasDefenders = me.monsters.filter((m) => m !== null).length >= 2;
  const oppMaxAtk = oppVisible.reduce((mx, m) => Math.max(mx, getEffectiveStats(state, m).atk), 0);
  const boardPower = (monsters: (MonsterSlot | null)[]) =>
    monsters.reduce((sum, m) => sum + (m ? visiblePower(state, m) : 0), 0);
  const powerGap = boardPower(opp.monsters) - boardPower(me.monsters);
  const crushable = oppVisible.filter((m) => getEffectiveStats(state, m).atk >= 1500).length;
  const myEmptySlot = SLOT_FILL_ORDER.find((slot) => me.monsters[slot] === null) ?? -1;
  const myMtEmpty = me.magicTraps.findIndex((m) => m === null);

  const scoreMonster = (cardId: number, equipBonus: number, debuffPenalty: number): { score: number; mode: BattleMode; star: string } => {
    const { atk, def } = computeStats(state.terrain, cardId, equipBonus, debuffPenalty);
    const mode: BattleMode = oppMaxAtk > atk && def >= atk ? 'def' : 'atk';
    const baseScore = mode === 'atk' ? atk : def * 0.9;
    const star = pickGuardianStar(getCard(cardId).stars, oppVisible[0]?.guardianStar ?? null);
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
        payload: {
          handIndices: [i],
          targetSlot: myEmptySlot,
          mode: ev.mode,
          guardianStar: ev.star,
          // Like every rival in the original game, it hides whatever it has not fused
          faceUp: false,
        },
      });
    } else if (tpl.category === 'trap' && myMtEmpty !== -1) {
      candidates.push({
        score: hasDefenders ? TRAP_SCORE_WITH_DEFENDERS : 1200,
        payload: { handIndices: [i], mode: 'atk', faceUp: false },
      });
    } else if (tpl.category === 'magic') {
      if (cid === 337 && oppHasMonsters) {
        candidates.push({ score: 2600 + oppMaxAtk * 0.4, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 336 && powerGap >= 2000) {
        candidates.push({ score: 1500 + powerGap * 0.4, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 661 && crushable > 0) {
        candidates.push({ score: 2000 + crushable * 500, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (MAGIC_DEBUFF_AMOUNTS[cid] && oppVisible.length >= 2) {
        candidates.push({ score: 1500 + MAGIC_DEBUFF_AMOUNTS[cid] * 0.5, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 348 && oppHasMonsters && opp.remainingTurnsNoAttack === 0) {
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

  // Full board: replace the weakest monster when a hand card is stronger
  if (myEmptySlot === -1) {
    const power = (slot: number) => getEffectiveStats(state, me.monsters[slot]!).atk;
    const weakest = me.monsters.reduce((min, _, slot) => (power(slot) < power(min) ? slot : min), 0);
    me.hand.forEach((cid, i) => {
      if (getCard(cid).category !== 'monster') return;
      const ev = scoreMonster(cid, 0, 0);
      if (ev.score <= power(weakest)) return;
      candidates.push({
        score: ev.score * 0.6,
        payload: { handIndices: [i], targetSlot: weakest, mode: ev.mode, guardianStar: ev.star, faceUp: true },
      });
    });
  }

  if (candidates.length === 0) return chooseForcedPlay(state, seat);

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
      const starA = defMon.faceUp && hasStarAdvantage(atkMon.guardianStar, defMon.guardianStar) ? 500 : 0;
      const starD = hasStarAdvantage(defMon.guardianStar, atkMon.guardianStar) ? 500 : 0;
      const aStats = getEffectiveStats(state, atkMon, starA);
      const gain = aStats.atk - visiblePower(state, defMon, starD);
      if (gain > 0 || (state.aiDifficulty === 'easy' && gain > -600 && randomFloat() < 0.25)) {
        options.push({ attackerSlot: atk.idx, targetSlot: def.idx, gain });
      }
    }
  }

  if (options.length === 0) return null;
  options.sort((a, b) => b.gain - a.gain);
  return { attackerSlot: options[0].attackerSlot, targetSlot: options[0].targetSlot };
}

/** Slot to switch between ATK and DEF: attack when it pays off, hide what would be destroyed. */
export function chooseAiToggle(state: GameState, seat: 0 | 1): number | null {
  const me = state.players[seat];
  const opp = state.players[seat === 0 ? 1 : 0];
  if (state.turnNumber === 1 || state.aiDifficulty === 'easy') return null;
  const enemies = opp.monsters.filter((m): m is MonsterSlot => m !== null);
  const canAttack = me.remainingTurnsNoAttack === 0;
  const strongestAttack = enemies
    .filter((m) => m.mode === 'atk')
    .reduce((mx, m) => Math.max(mx, visiblePower(state, m)), 0);

  const slot = me.monsters.findIndex((m) => {
    if (!m || m.attackedThisTurn) return false;
    const { atk, def } = getEffectiveStats(state, m);
    const winsSomeBattle = canAttack && (enemies.length === 0 || enemies.some((e) => atk > visiblePower(state, e, 500)));
    if (m.mode === 'def') return winsSomeBattle;
    return !winsSomeBattle && strongestAttack > atk && def >= atk;
  });
  return slot === -1 ? null : slot;
}
