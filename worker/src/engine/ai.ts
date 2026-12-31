import {
  FIELD_SPELL_TO_TERRAIN,
  MAGIC_DEBUFF_AMOUNTS,
  MAGIC_BURN_AMOUNTS,
  MAGIC_HEAL_AMOUNTS,
  SLOT_FILL_ORDER,
  computeStats,
  getCard,
  getRitual,
  STAR_BONUS,
  hasStarAdvantage,
  pickGuardianStar,
} from '../../../shared/catalog';
import { resolveCombination } from '../../../shared/combination';
import { DECK_BY_ID, RIVAL_LADDER } from '../../../shared/decks';
import type { BattleMode, GameState, MonsterSlot, PlayPayload } from '../../../shared/types';
import { BOARD_SLOTS, getEffectiveStats, secureRandomInt } from './rules';

/** The AI does not peek: it assumes this power for monsters it cannot see. */
const HIDDEN_POWER_GUESS = 1500;
/** With a couple of monsters on the board, a trap is worth more than one more average monster. */
const TRAP_SCORE_WITH_DEFENDERS = 1850;
/** A play that ends the duel beats any other. */
const LETHAL_SCORE = 9999;
/** Longest chain it looks for: base card included. */
const MAX_CHAIN = 3;
/** The first rival notices what its cards can become 14 times out of 20, and each one after it, once more. */
const FIRST_RIVAL_INSIGHT = 14;
const FULL_INSIGHT = 20;

const longestChain = (deckId: string) =>
  secureRandomInt(FULL_INSIGHT) < FIRST_RIVAL_INSIGHT + RIVAL_LADDER.indexOf(deckId) ? MAX_CHAIN : 1;

interface CandidatePlay {
  score: number;
  payload: PlayPayload;
}

function visiblePower(state: GameState, slot: MonsterSlot, starBonus = 0): number {
  if (!slot.faceUp) return HIDDEN_POWER_GUESS + starBonus;
  const stats = getEffectiveStats(state, slot, starBonus);
  return slot.mode === 'atk' ? stats.atk : stats.def;
}

/** The bonus of a guardian star matchup: stars are always in sight, even on hidden monsters. */
function starEdge(mine: MonsterSlot, foe: MonsterSlot): number {
  if (hasStarAdvantage(mine.guardianStar, foe.guardianStar)) return STAR_BONUS;
  return hasStarAdvantage(foe.guardianStar, mine.guardianStar) ? -STAR_BONUS : 0;
}

/** How much a monster of the AI would win a battle by; negative when it would lose. */
function battleMargin(state: GameState, mine: MonsterSlot, foe: MonsterSlot): number {
  const edge = starEdge(mine, foe);
  return getEffectiveStats(state, mine, Math.max(0, edge)).atk - visiblePower(state, foe, Math.max(0, -edge));
}

/** Every way to line up to `max` cards of a hand, in order. */
function* handChains(size: number, max: number, chain: number[] = []): Generator<number[]> {
  if (chain.length > 0) yield chain;
  if (chain.length === max) return;
  for (let i = 0; i < size; i++) {
    if (!chain.includes(i)) yield* handChains(size, max, [...chain, i]);
  }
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

export function chooseAiPlay(state: GameState, seat: 0 | 1, maxChain = longestChain(state.players[seat].deckId)): PlayPayload {
  const me = state.players[seat];
  const opp = state.players[seat === 0 ? 1 : 0];
  const candidates: CandidatePlay[] = [];

  const oppVisible = opp.monsters.filter((m): m is MonsterSlot => m !== null && m.faceUp);
  const oppHasMonsters = opp.monsters.some((m) => m !== null);
  const hasDefenders = me.monsters.filter((m) => m !== null).length >= 2;
  const atkOf = (m: MonsterSlot) => getEffectiveStats(state, m).atk;
  const strongest = oppVisible.reduce<MonsterSlot | null>((top, m) => (top && atkOf(top) >= atkOf(m) ? top : m), null);
  const oppMaxAtk = strongest ? atkOf(strongest) : 0;
  const myAttack = me.remainingTurnsNoAttack > 0 ? 0 : me.monsters.reduce((sum, m) => sum + (m ? atkOf(m) : 0), 0);
  const boardPower = (monsters: (MonsterSlot | null)[]) =>
    monsters.reduce((sum, m) => sum + (m ? visiblePower(state, m) : 0), 0);
  const powerGap = boardPower(opp.monsters) - boardPower(me.monsters);
  const crushable = oppVisible.filter((m) => getEffectiveStats(state, m).atk >= 1500).length;
  const myEmptySlot = SLOT_FILL_ORDER.find((slot) => me.monsters[slot] === null) ?? -1;
  const myMtEmpty = me.magicTraps.findIndex((m) => m === null);

  const scoreMonster = (cardId: number, equipBonus: number, debuffPenalty: number): { score: number; mode: BattleMode; star: string } => {
    const { atk, def } = computeStats(state.terrain, cardId, equipBonus, debuffPenalty);
    const star = pickGuardianStar(getCard(cardId).stars, strongest?.guardianStar ?? null);
    // A monster beaten in defense costs no life points
    if (oppMaxAtk > atk) return { score: Math.max(atk * 0.8, def * 0.9), mode: 'def', star };
    return { score: strongest ? atk + 300 : atk, mode: 'atk', star };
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
          // Like every rival in the original game, it hides whatever it has not fused, except to show off a boss
          faceUp: DECK_BY_ID.get(me.deckId)!.bosses.includes(cid),
        },
      });
    } else if (tpl.category === 'trap' && myMtEmpty !== -1) {
      candidates.push({
        score: hasDefenders ? TRAP_SCORE_WITH_DEFENDERS : 1200,
        payload: { handIndices: [i], mode: 'atk', faceUp: false },
      });
    } else if (tpl.category === 'magic') {
      if (cid === 337 && oppHasMonsters) {
        candidates.push({ score: myAttack >= opp.lp ? LETHAL_SCORE : 2600 + oppMaxAtk * 0.4, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 336 && powerGap >= 2000) {
        candidates.push({ score: 1500 + powerGap * 0.4, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 661 && crushable > 0) {
        candidates.push({ score: 2000 + crushable * 500, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (MAGIC_DEBUFF_AMOUNTS[cid] && oppVisible.length >= 2) {
        candidates.push({ score: 1500 + MAGIC_DEBUFF_AMOUNTS[cid] * 0.5, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 348 && oppHasMonsters && opp.remainingTurnsNoAttack === 0) {
        candidates.push({ score: 1750, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (cid === 672 && opp.magicTraps.filter((c) => c !== null).length >= 2) {
        candidates.push({ score: 2000, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (FIELD_SPELL_TO_TERRAIN[cid] && state.terrain !== FIELD_SPELL_TO_TERRAIN[cid]) {
        candidates.push({ score: 1650, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (MAGIC_HEAL_AMOUNTS[cid] && me.lp <= 6500) {
        candidates.push({ score: 1400 + MAGIC_HEAL_AMOUNTS[cid] * 0.25, payload: { handIndices: [i], mode: 'atk', faceUp: true } });
      } else if (MAGIC_BURN_AMOUNTS[cid]) {
        candidates.push({
          score: opp.lp <= MAGIC_BURN_AMOUNTS[cid] ? LETHAL_SCORE : 1100 + MAGIC_BURN_AMOUNTS[cid] * 0.5,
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

  // Chains from the hand, on an empty zone or on top of a monster already there
  for (const chain of handChains(me.hand.length, maxChain)) {
    const cards = chain.map((i) => me.hand[i]);
    for (const slot of [myEmptySlot, ...me.monsters.keys()]) {
      const existing = me.monsters[slot] ?? null;
      const sequence = existing ? [existing.cardId, ...cards] : cards;
      if (slot === -1 || sequence.length < 2 || sequence.length > maxChain) continue;
      if (!existing && slot !== myEmptySlot) continue;
      const res = resolveCombination(sequence, existing?.equipBonus, existing?.debuffPenalty);
      // Every card has to add something
      if (res.fusedCount + res.equipCount < sequence.length - 1 || getCard(res.cardId).category !== 'monster') continue;
      const ev = scoreMonster(res.cardId, res.equipBonus, res.debuffPenalty);
      if (existing && computeStats(state.terrain, res.cardId, res.equipBonus, res.debuffPenalty).atk <= atkOf(existing)) continue;
      candidates.push({
        score: ev.score + (existing ? 120 : 200),
        payload: { handIndices: chain, targetSlot: slot, mode: ev.mode, guardianStar: ev.star, faceUp: true },
      });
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

  return candidates.reduce((best, play) => (play.score > best.score ? play : best)).payload;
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

  const slotsOf = (monsters: (MonsterSlot | null)[]) => monsters.flatMap((mon, slot) => (mon ? [{ mon, slot }] : []));
  // The weakest goes first, so a hidden trap wastes itself on it
  const attackers = slotsOf(me.monsters)
    .filter(({ mon }) => mon.mode === 'atk' && !mon.attackedThisTurn)
    .sort((a, b) => getEffectiveStats(state, a.mon).atk - getEffectiveStats(state, b.mon).atk);
  if (attackers.length === 0) return null;

  const foes = slotsOf(opp.monsters);
  if (foes.length === 0) return { attackerSlot: attackers[0].slot, targetSlot: 'direct' };

  const options = attackers.flatMap(({ mon, slot }) =>
    foes.map((foe) => ({ attackerSlot: slot, targetSlot: foe.slot, foe: foe.mon, margin: battleMargin(state, mon, foe.mon) }))
  ).filter(({ margin }) => margin > 0);
  if (options.length === 0) return null;

  // With attackers to spare, each one takes the toughest foe it barely beats and the rest hit directly
  const canSpare = attackers.length > foes.length;
  options.sort((a, b) =>
    canSpare ? visiblePower(state, b.foe) - visiblePower(state, a.foe) || a.margin - b.margin : b.margin - a.margin
  );
  return { attackerSlot: options[0].attackerSlot, targetSlot: options[0].targetSlot };
}

/** Slot to switch between ATK and DEF: attack when it pays off, protect the life points otherwise. */
export function chooseAiToggle(state: GameState, seat: 0 | 1): number | null {
  const me = state.players[seat];
  const opp = state.players[seat === 0 ? 1 : 0];
  if (state.turnNumber === 1) return null;
  const foes = opp.monsters.filter((m): m is MonsterSlot => m !== null);
  const canAttack = me.remainingTurnsNoAttack === 0;

  const slot = me.monsters.findIndex((mon) => {
    if (!mon || mon.attackedThisTurn) return false;
    const winsSomeBattle = canAttack && (foes.length === 0 || foes.some((foe) => battleMargin(state, mon, foe) > 0));
    if (mon.mode === 'def') return winsSomeBattle;
    return !winsSomeBattle && foes.some((foe) => foe.mode === 'atk' && battleMargin(state, mon, foe) < 0);
  });
  return slot === -1 ? null : slot;
}
