import { DECK_BY_ID } from '../../../shared/decks';
import type {
  AiDifficulty,
  BattleMode,
  GameMode,
  GameState,
  LogEntry,
  MagicTrapSlot,
  MonsterSlot,
  PlayPayload,
  PlayerState,
  PlayerView,
  SanitizedMagicTrapSlot,
  SanitizedMonsterSlot,
  SanitizedPlayerView,
  WinReason,
} from '../../../shared/types';
import {
  EXODIA_IDS,
  FIELD_RULES,
  FIELD_SPELL_TO_TERRAIN,
  MAGIC_BURN_AMOUNTS,
  MAGIC_DEBUFF_AMOUNTS,
  MAGIC_DESTROY_BY_TYPE,
  MAGIC_HEAL_AMOUNTS,
  TRAP_ATTACK_THRESHOLDS,
  canEquip,
  getCard,
  getEquipBonus,
  getFieldModifier,
  getRitual,
  hasStarAdvantage,
  isMonster,
  lookupFusion,
} from './catalog';

export const STARTING_LP = 8000;
export const HAND_SIZE = 5;
export const BOARD_SLOTS = 5;
export const MAX_STAT = 9999;

export interface CombinationStep {
  a: number;
  b: number;
  outcome: 'fusion' | 'equip' | 'fail_keep_first' | 'fail_keep_second';
  resultId: number;
  bonusDelta: number;
}

export interface CombinationResult {
  cardId: number;
  equipBonus: number;
  steps: CombinationStep[];
  fusedCount: number;
  equipCount: number;
}

function secureRandomInt(maxExclusive: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % maxExclusive;
}

export function shuffleCards(cards: number[]): number[] {
  const copy = cards.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function pushLog(state: GameState, actor: 0 | 1 | null, text: string, kind: LogEntry['kind']): void {
  state.log.push({ turn: state.turnNumber, actor, text, kind });
  if (state.log.length > 40) {
    state.log.splice(0, state.log.length - 40);
  }
}

function makeUid(): string {
  return crypto.randomUUID().slice(0, 8);
}

function clampStat(val: number): number {
  return Math.max(0, Math.min(MAX_STAT, val));
}

export function getEffectiveStats(
  state: GameState,
  slot: MonsterSlot,
  guardianStarBonus = 0
): { atk: number; def: number; fieldMod: number } {
  const tpl = getCard(slot.cardId);
  const fieldMod = getFieldModifier(state.terrain, tpl.type);
  const baseAtk = tpl.atk ?? 0;
  const baseDef = tpl.def ?? 0;
  const atk = clampStat(baseAtk + fieldMod + slot.equipBonus - slot.debuffPenalty + guardianStarBonus);
  const def = clampStat(baseDef + fieldMod + slot.equipBonus - slot.debuffPenalty + guardianStarBonus);
  return { atk, def, fieldMod };
}

function finishGame(state: GameState, winnerSeat: 0 | 1, reason: WinReason, message: string): void {
  state.status = 'finished';
  state.phase = 'ended';
  state.winnerSeat = winnerSeat;
  state.winReason = reason;
  pushLog(state, winnerSeat, message, 'win');
}

function checkExodia(state: GameState, seat: 0 | 1): boolean {
  const handSet = new Set(state.players[seat].hand);
  if (EXODIA_IDS.every((id) => handSet.has(id))) {
    finishGame(state, seat, 'exodia', `${state.players[seat].name} assembled Exodia the Forbidden One!`);
    return true;
  }
  return false;
}

function drawUpToHandSize(state: GameState, seat: 0 | 1): boolean {
  const player = state.players[seat];
  while (player.hand.length < HAND_SIZE) {
    if (player.deck.length === 0) {
      const opp: 0 | 1 = seat === 0 ? 1 : 0;
      finishGame(state, opp, 'deckout', `${player.name} ran out of cards to draw!`);
      return false;
    }
    const next = player.deck.pop()!;
    player.hand.push(next);
  }
  return !checkExodia(state, seat);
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
): CombinationResult & { debuffPenalty: number } {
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
      steps.push({ a: current, b: next, outcome: 'fusion', resultId: fusionResult, bonusDelta: 0 });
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
      steps.push({ a: current, b: next, outcome: 'equip', resultId: current, bonusDelta: delta });
      equipBonus += delta;
      equipCount++;
      continue;
    }
    if (!curIsMon && nextIsMon && canEquip(current, next)) {
      const delta = getEquipBonus(current);
      steps.push({ a: current, b: next, outcome: 'equip', resultId: next, bonusDelta: delta });
      current = next;
      equipBonus = delta;
      debuffPenalty = 0;
      equipCount++;
      continue;
    }

    // Failure rule
    if (curIsMon && !nextIsMon) {
      steps.push({ a: current, b: next, outcome: 'fail_keep_first', resultId: current, bonusDelta: 0 });
    } else {
      steps.push({ a: current, b: next, outcome: 'fail_keep_second', resultId: next, bonusDelta: 0 });
      current = next;
      equipBonus = 0;
      debuffPenalty = 0;
    }
  }

  return { cardId: current, equipBonus, debuffPenalty, steps, fusedCount, equipCount };
}

function makePlayer(id: string, name: string, deckId: string, isAi: boolean): PlayerState {
  const deckDef = DECK_BY_ID.get(deckId);
  if (!deckDef) {
    throw new Error(`Unknown deck ID: ${deckId}`);
  }
  return {
    id,
    name: name.trim() || (isAi ? 'Bot IA' : 'Duelist'),
    deckId: deckDef.id,
    lp: STARTING_LP,
    deck: shuffleCards(deckDef.cards),
    hand: [],
    monsters: [null, null, null, null, null],
    magicTraps: [null, null, null, null, null],
    graveyard: [],
    remainingTurnsNoAttack: 0,
    isAi,
  };
}

export function createGame(options: {
  mode: GameMode;
  aiDifficulty?: AiDifficulty;
  player0: { id: string; name: string; deckId: string };
  player1?: { id: string; name: string; deckId: string };
}): GameState {
  const aiDiff: AiDifficulty = options.aiDifficulty ?? 'medium';
  const p0 = makePlayer(options.player0.id, options.player0.name, options.player0.deckId, false);
  const p1 =
    options.mode === 'ai'
      ? makePlayer('ai-bot', `Robot IA (${aiDiff})`, options.player1?.deckId ?? 'insects', true)
      : makePlayer(
          options.player1?.id ?? 'waiting',
          options.player1?.name ?? 'Esperando rival...',
          options.player1?.deckId ?? 'insects',
          false
        );

  const state: GameState = {
    status: options.mode === 'ai' || options.player1 ? 'active' : 'waiting',
    mode: options.mode,
    aiDifficulty: aiDiff,
    turnNumber: 1,
    activeSeat: 0,
    phase: 'play',
    playedThisTurn: false,
    terrain: 'normal',
    players: [p0, p1],
    winnerSeat: null,
    winReason: null,
    log: [],
    lastActionId: 0,
  };

  if (state.status === 'active') {
    startOpeningHands(state);
  }
  return state;
}

export function startOpeningHands(state: GameState): void {
  state.status = 'active';
  state.turnNumber = 1;
  state.activeSeat = 0;
  state.phase = 'play';
  state.playedThisTurn = false;
  state.terrain = 'normal';
  state.winnerSeat = null;
  state.winReason = null;
  state.log = [];
  if (drawUpToHandSize(state, 0)) {
    drawUpToHandSize(state, 1);
  }
  pushLog(state, null, `Duel started! ${state.players[0].name} goes first (no attacks on Turn 1).`, 'info');
  state.lastActionId++;
}

function consumeTrap(player: PlayerState, trapCardId: number): number | null {
  for (let i = 0; i < BOARD_SLOTS; i++) {
    const mt = player.magicTraps[i];
    if (mt && !mt.faceUp && mt.cardId === trapCardId) {
      player.magicTraps[i] = null;
      player.graveyard.push(mt.cardId);
      return i;
    }
  }
  return null;
}

function findFirstEmptySlot<T>(arr: (T | null)[]): number {
  return arr.findIndex((item) => item === null);
}

function executeSpellEffect(
  state: GameState,
  seat: 0 | 1,
  cardId: number,
  options?: { mode?: BattleMode; guardianStar?: string }
): void {
  const player = state.players[seat];
  const oppSeat: 0 | 1 = seat === 0 ? 1 : 0;
  const opp = state.players[oppSeat];
  const tpl = getCard(cardId);

  // Field spells (330-335)
  const newTerrain = FIELD_SPELL_TO_TERRAIN[cardId];
  if (newTerrain) {
    state.terrain = newTerrain;
    pushLog(state, seat, `${player.name} activated ${tpl.name}! Field is now ${FIELD_RULES[newTerrain].label}.`, 'spell');
    return;
  }

  // Rituals (all 24 supported)
  const ritual = getRitual(cardId);
  if (ritual) {
    const usedSlots: number[] = [];
    for (const neededId of ritual.tributes) {
      const idx = player.monsters.findIndex((m, slotIdx) => m !== null && m.cardId === neededId && !usedSlots.includes(slotIdx));
      if (idx === -1) {
        pushLog(state, seat, `${player.name} played ${tpl.name} without all 3 required tributes — spell wasted.`, 'ritual');
        player.graveyard.push(cardId);
        return;
      }
      usedSlots.push(idx);
    }
    for (const idx of usedSlots) {
      const mon = player.monsters[idx];
      if (mon) player.graveyard.push(mon.cardId);
      player.monsters[idx] = null;
    }
    const resultTpl = getCard(ritual.result);
    const dest = usedSlots[0];
    const star = options?.guardianStar && resultTpl.stars.includes(options.guardianStar)
      ? options.guardianStar
      : resultTpl.stars[0] ?? 'Sun';
    player.monsters[dest] = {
      uid: makeUid(),
      cardId: ritual.result,
      mode: options?.mode ?? 'atk',
      faceUp: true,
      guardianStar: star,
      equipBonus: 0,
      debuffPenalty: 0,
      attackedThisTurn: false,
    };
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} performed ${tpl.name} and summoned ${resultTpl.name}!`, 'ritual');
    return;
  }

  // Direct removal spells
  if (cardId === 337) {
    // Raigeki
    let destroyed = 0;
    for (let i = 0; i < BOARD_SLOTS; i++) {
      if (opp.monsters[i]) {
        opp.graveyard.push(opp.monsters[i]!.cardId);
        opp.monsters[i] = null;
        destroyed++;
      }
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Raigeki! Destroyed ${destroyed} opponent monster(s).`, 'spell');
    return;
  }

  if (cardId === 336) {
    // Dark Hole
    let destroyed = 0;
    for (const p of state.players) {
      for (let i = 0; i < BOARD_SLOTS; i++) {
        if (p.monsters[i]) {
          p.graveyard.push(p.monsters[i]!.cardId);
          p.monsters[i] = null;
          destroyed++;
        }
      }
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Dark Hole! Destroyed ${destroyed} monster(s) on both sides.`, 'spell');
    return;
  }

  if (cardId === 672) {
    // Harpie's Feather Duster
    let destroyed = 0;
    for (let i = 0; i < BOARD_SLOTS; i++) {
      if (opp.magicTraps[i]) {
        opp.graveyard.push(opp.magicTraps[i]!.cardId);
        opp.magicTraps[i] = null;
        destroyed++;
      }
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Harpie's Feather Duster! Cleared ${destroyed} opponent spell/trap card(s).`, 'spell');
    return;
  }

  if (cardId === 661) {
    // Crush Card
    let destroyed = 0;
    for (let i = 0; i < BOARD_SLOTS; i++) {
      const m = opp.monsters[i];
      if (m && getEffectiveStats(state, m).atk >= 1500) {
        opp.graveyard.push(m.cardId);
        opp.monsters[i] = null;
        destroyed++;
      }
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Crush Card! Destroyed ${destroyed} monster(s) with 1500+ ATK.`, 'spell');
    return;
  }

  const targetType = MAGIC_DESTROY_BY_TYPE[cardId];
  if (targetType) {
    let destroyed = 0;
    for (let i = 0; i < BOARD_SLOTS; i++) {
      const m = opp.monsters[i];
      if (m && getCard(m.cardId).type === targetType) {
        opp.graveyard.push(m.cardId);
        opp.monsters[i] = null;
        destroyed++;
      }
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast ${tpl.name}! Destroyed ${destroyed} ${targetType} monster(s).`, 'spell');
    return;
  }

  if (cardId === 348) {
    // Swords of Revealing Light
    for (const m of opp.monsters) {
      if (m) m.faceUp = true;
    }
    opp.remainingTurnsNoAttack = 3;
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Swords of Revealing Light! Opponent cannot attack for 3 turns.`, 'spell');
    return;
  }

  if (cardId === 350) {
    // Dark-piercing Light
    for (const m of opp.monsters) {
      if (m) m.faceUp = true;
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Dark-piercing Light! All opponent monsters revealed.`, 'spell');
    return;
  }

  if (cardId === 320) {
    // Stop Defense
    const defSlot = opp.monsters.find((m) => m !== null && m.mode === 'def');
    if (defSlot) {
      defSlot.mode = 'atk';
      defSlot.faceUp = true;
      pushLog(state, seat, `${player.name} cast Stop Defense! Forced ${getCard(defSlot.cardId).name} into ATK.`, 'spell');
    } else {
      pushLog(state, seat, `${player.name} cast Stop Defense (no DEF monsters).`, 'spell');
    }
    player.graveyard.push(cardId);
    return;
  }

  if (cardId === 655) {
    // Cursebreaker
    for (const m of player.monsters) {
      if (m) m.debuffPenalty = 0;
    }
    player.graveyard.push(cardId);
    pushLog(state, seat, `${player.name} cast Cursebreaker! Cleared all debuffs on friendly monsters.`, 'spell');
    return;
  }

  const debuff = MAGIC_DEBUFF_AMOUNTS[cardId];
  if (debuff) {
    const hasReverseTrap = consumeTrap(opp, 689) !== null;
    for (const m of opp.monsters) {
      if (m) {
        if (hasReverseTrap) {
          m.equipBonus += debuff;
        } else {
          m.debuffPenalty += debuff;
        }
      }
    }
    player.graveyard.push(cardId);
    pushLog(
      state,
      seat,
      hasReverseTrap
        ? `${opp.name}'s Reverse Trap flipped ${tpl.name} into +${debuff}!`
        : `${player.name} cast ${tpl.name}! Opponent monsters lose ${debuff} ATK/DEF.`,
      hasReverseTrap ? 'trap' : 'spell'
    );
    return;
  }

  const heal = MAGIC_HEAL_AMOUNTS[cardId];
  if (heal) {
    const hasSimochi = consumeTrap(opp, 688) !== null;
    player.graveyard.push(cardId);
    if (hasSimochi) {
      player.lp = Math.max(0, player.lp - heal);
      pushLog(state, seat, `${opp.name}'s Bad Reaction to Simochi turned ${tpl.name} into ${heal} damage!`, 'trap');
      if (player.lp <= 0) {
        finishGame(state, oppSeat, 'lp', `${opp.name} won via Bad Reaction to Simochi!`);
      }
    } else {
      player.lp = Math.min(STARTING_LP, player.lp + heal);
      pushLog(state, seat, `${player.name} cast ${tpl.name} and recovered ${heal} LP!`, 'spell');
    }
    return;
  }

  const burn = MAGIC_BURN_AMOUNTS[cardId];
  if (burn) {
    const hasGoblinFan = consumeTrap(opp, 687) !== null;
    player.graveyard.push(cardId);
    if (hasGoblinFan) {
      player.lp = Math.max(0, player.lp - burn);
      pushLog(state, seat, `${opp.name}'s Goblin Fan reflected ${tpl.name} for ${burn} damage!`, 'trap');
      if (player.lp <= 0) {
        finishGame(state, oppSeat, 'lp', `${opp.name} won via Goblin Fan reflection!`);
      }
    } else {
      opp.lp = Math.max(0, opp.lp - burn);
      pushLog(state, seat, `${player.name} cast ${tpl.name} for ${burn} direct damage!`, 'spell');
      if (opp.lp <= 0) {
        finishGame(state, seat, 'lp', `${player.name} won with ${tpl.name}!`);
      }
    }
    return;
  }

  // Fallback for niche magic cards
  player.graveyard.push(cardId);
  pushLog(state, seat, `${player.name} played ${tpl.name}.`, 'spell');
}

export function playFromHand(state: GameState, seat: 0 | 1, payload: PlayPayload): void {
  if (state.status !== 'active') throw new Error('Game is not active');
  if (state.activeSeat !== seat) throw new Error('Not your turn');
  if (state.phase !== 'play') throw new Error('Can only play cards during play phase');
  if (state.playedThisTurn) throw new Error('You already played cards this turn');

  const player = state.players[seat];
  const { handIndices, targetSlot, mode, guardianStar, faceUp } = payload;

  if (!Array.isArray(handIndices) || handIndices.length < 1 || handIndices.length > HAND_SIZE) {
    throw new Error('Select 1 to 5 cards from your hand');
  }
  const unique = new Set(handIndices);
  if (unique.size !== handIndices.length) {
    throw new Error('Duplicate hand indices');
  }
  for (const idx of handIndices) {
    if (idx < 0 || idx >= player.hand.length) {
      throw new Error(`Invalid hand index: ${idx}`);
    }
  }

  const orderedCardIds = handIndices.map((i) => player.hand[i]);

  // Remove selected cards from hand (descending index order)
  const desc = [...handIndices].sort((a, b) => b - a);
  for (const idx of desc) {
    player.hand.splice(idx, 1);
  }

  // Check if targeting an existing monster slot (to fuse or equip onto it)
  let baseSequence = orderedCardIds;
  let existingEquipBonus = 0;
  let existingDebuffPenalty = 0;
  let slotToUse: number | null = targetSlot ?? null;
  let fusedWithBoard = false;

  if (slotToUse !== null && slotToUse !== undefined) {
    if (slotToUse < 0 || slotToUse >= BOARD_SLOTS) throw new Error('Invalid target slot');
    const existing = player.monsters[slotToUse];
    if (existing) {
      baseSequence = [existing.cardId, ...orderedCardIds];
      existingEquipBonus = existing.equipBonus;
      existingDebuffPenalty = existing.debuffPenalty;
      fusedWithBoard = true;
    }
  }

  const result = resolveCombination(baseSequence, existingEquipBonus, existingDebuffPenalty);
  const resultTpl = getCard(result.cardId);

  if (resultTpl.category === 'monster') {
    if (slotToUse === null || (!fusedWithBoard && player.monsters[slotToUse] !== null)) {
      slotToUse = findFirstEmptySlot(player.monsters);
    }
    if (slotToUse === -1) {
      throw new Error('No empty monster zone slot available');
    }
    const chosenStar =
      guardianStar && resultTpl.stars.includes(guardianStar)
        ? guardianStar
        : resultTpl.stars[0] ?? 'Sun';
    player.monsters[slotToUse] = {
      uid: makeUid(),
      cardId: result.cardId,
      mode,
      faceUp: faceUp ?? true,
      guardianStar: chosenStar,
      equipBonus: result.equipBonus,
      debuffPenalty: result.debuffPenalty,
      attackedThisTurn: false,
    };
    // Put consumed non-resulting cards in graveyard
    if (result.fusedCount > 0 || result.equipCount > 0) {
      pushLog(
        state,
        seat,
        result.fusedCount > 0
          ? `${player.name} fused into ${resultTpl.name}${result.equipBonus ? ` (+${result.equipBonus})` : ''}!`
          : `${player.name} equipped ${resultTpl.name} (+${result.equipBonus} ATK/DEF)!`,
        'fusion'
      );
    } else if (baseSequence.length > 1) {
      pushLog(state, seat, `Fusion failed! ${player.name} played ${resultTpl.name}.`, 'info');
    } else {
      pushLog(
        state,
        seat,
        `${player.name} summoned ${resultTpl.name} (${mode.toUpperCase()} · ★${chosenStar}).`,
        'info'
      );
    }
  } else if (resultTpl.category === 'trap') {
    const mtSlot = findFirstEmptySlot(player.magicTraps);
    if (mtSlot === -1) throw new Error('No empty Magic/Trap zone slot');
    player.magicTraps[mtSlot] = { uid: makeUid(), cardId: result.cardId, faceUp: false };
    pushLog(state, seat, `${player.name} set a card face-down in Magic/Trap zone.`, 'trap');
  } else {
    // Magic / Ritual / Equip without a monster target
    const shouldActivate =
      faceUp !== false &&
      (resultTpl.category === 'magic' || resultTpl.category === 'ritual') &&
      resultTpl.category === 'magic';
    const activateRitual = faceUp !== false && resultTpl.category === 'ritual';
    if (shouldActivate || activateRitual) {
      executeSpellEffect(state, seat, result.cardId, { mode, guardianStar });
    } else {
      const mtSlot = findFirstEmptySlot(player.magicTraps);
      if (mtSlot === -1) throw new Error('No empty Magic/Trap zone slot');
      player.magicTraps[mtSlot] = { uid: makeUid(), cardId: result.cardId, faceUp: false };
      pushLog(state, seat, `${player.name} set a card face-down in Magic/Trap zone.`, 'info');
    }
  }

  state.playedThisTurn = true;
  state.phase = 'battle';
  state.lastActionId++;
}

export function activateSetSpell(
  state: GameState,
  seat: 0 | 1,
  mtSlot: number,
  options?: { mode?: BattleMode; guardianStar?: string }
): void {
  if (state.status !== 'active') throw new Error('Game is not active');
  if (state.activeSeat !== seat) throw new Error('Not your turn');
  if (mtSlot < 0 || mtSlot >= BOARD_SLOTS) throw new Error('Invalid Magic/Trap slot');
  const player = state.players[seat];
  const slot = player.magicTraps[mtSlot];
  if (!slot) throw new Error('No card in that slot');
  const tpl = getCard(slot.cardId);
  if (tpl.category === 'trap') throw new Error('Traps activate automatically when triggered');
  if (tpl.category === 'equip') {
    const mon = player.monsters.find((m) => m !== null && canEquip(slot.cardId, m.cardId));
    if (!mon) throw new Error('No compatible monster on your field for this equip');
    const bonus = getEquipBonus(slot.cardId);
    mon.equipBonus += bonus;
    player.magicTraps[mtSlot] = null;
    player.graveyard.push(slot.cardId);
    pushLog(state, seat, `${player.name} equipped ${tpl.name} (+${bonus}) to ${getCard(mon.cardId).name}!`, 'spell');
    state.lastActionId++;
    return;
  }
  player.magicTraps[mtSlot] = null;
  executeSpellEffect(state, seat, slot.cardId, options);
  state.lastActionId++;
}

export function toggleMonsterPosition(state: GameState, seat: 0 | 1, slotIndex: number): void {
  if (state.status !== 'active') throw new Error('Game is not active');
  if (state.activeSeat !== seat) throw new Error('Not your turn');
  if (slotIndex < 0 || slotIndex >= BOARD_SLOTS) throw new Error('Invalid slot');
  const mon = state.players[seat].monsters[slotIndex];
  if (!mon) throw new Error('No monster in that slot');
  if (mon.attackedThisTurn) throw new Error('Monster already attacked this turn');
  mon.mode = mon.mode === 'atk' ? 'def' : 'atk';
  mon.faceUp = true;
  state.lastActionId++;
}

export function attack(
  state: GameState,
  seat: 0 | 1,
  attackerSlot: number,
  targetSlot: number | 'direct'
): void {
  if (state.status !== 'active') throw new Error('Game is not active');
  if (state.activeSeat !== seat) throw new Error('Not your turn');
  if (state.turnNumber === 1) throw new Error('Cannot attack on Turn 1');

  const player = state.players[seat];
  const oppSeat: 0 | 1 = seat === 0 ? 1 : 0;
  const opp = state.players[oppSeat];

  if (player.remainingTurnsNoAttack > 0) {
    throw new Error(`Attacks are sealed for ${player.remainingTurnsNoAttack} more turn(s)`);
  }
  if (attackerSlot < 0 || attackerSlot >= BOARD_SLOTS) throw new Error('Invalid attacker slot');
  const attacker = player.monsters[attackerSlot];
  if (!attacker) throw new Error('No attacker in slot');
  if (attacker.mode !== 'atk') throw new Error('Only monsters in ATK mode can attack');
  if (attacker.attackedThisTurn) throw new Error('This monster already attacked this turn');

  state.phase = 'battle';
  attacker.faceUp = true;
  attacker.attackedThisTurn = true;
  const attackerTpl = getCard(attacker.cardId);

  // Check opponent traps (lowest threshold that covers attacker's ATK triggers first)
  const rawAtk = getEffectiveStats(state, attacker).atk;
  for (const trapRule of TRAP_ATTACK_THRESHOLDS) {
    if (rawAtk <= trapRule.maxAtk) {
      const triggered = consumeTrap(opp, trapRule.cardId);
      if (triggered !== null) {
        player.graveyard.push(attacker.cardId);
        player.monsters[attackerSlot] = null;
        pushLog(
          state,
          oppSeat,
          `${opp.name}'s ${getCard(trapRule.cardId).name} destroyed ${attackerTpl.name}!`,
          'trap'
        );
        state.lastActionId++;
        return;
      }
    }
  }

  // Direct attack
  const oppHasMonsters = opp.monsters.some((m) => m !== null);
  if (targetSlot === 'direct') {
    if (oppHasMonsters) throw new Error('Cannot attack directly while opponent controls monsters');
    opp.lp = Math.max(0, opp.lp - rawAtk);
    pushLog(state, seat, `${attackerTpl.name} attacked directly for ${rawAtk} damage!`, 'battle');
    if (opp.lp <= 0) {
      finishGame(state, seat, 'lp', `${player.name} wins by reducing ${opp.name} to 0 LP!`);
    }
    state.lastActionId++;
    return;
  }

  if (targetSlot < 0 || targetSlot >= BOARD_SLOTS) throw new Error('Invalid target slot');
  const defender = opp.monsters[targetSlot];
  if (!defender) throw new Error('No monster in target slot');
  defender.faceUp = true;
  const defenderTpl = getCard(defender.cardId);

  // Guardian Star matchup (+500 to advantaged monster only)
  const atkStarBonus = hasStarAdvantage(attacker.guardianStar, defender.guardianStar) ? 500 : 0;
  const defStarBonus = hasStarAdvantage(defender.guardianStar, attacker.guardianStar) ? 500 : 0;
  const atkStats = getEffectiveStats(state, attacker, atkStarBonus);
  const defStats = getEffectiveStats(state, defender, defStarBonus);
  const starNote = atkStarBonus
    ? ` (★${attacker.guardianStar} +500)`
    : defStarBonus
      ? ` (★${defender.guardianStar} +500)`
      : '';

  if (defender.mode === 'atk') {
    if (atkStats.atk > defStats.atk) {
      const diff = atkStats.atk - defStats.atk;
      opp.graveyard.push(defender.cardId);
      opp.monsters[targetSlot] = null;
      opp.lp = Math.max(0, opp.lp - diff);
      pushLog(
        state,
        seat,
        `${attackerTpl.name} (${atkStats.atk}) destroyed ${defenderTpl.name} (${defStats.atk})${starNote} — ${diff} LP damage!`,
        'battle'
      );
      if (opp.lp <= 0) finishGame(state, seat, 'lp', `${player.name} wins the duel!`);
    } else if (atkStats.atk < defStats.atk) {
      const diff = defStats.atk - atkStats.atk;
      player.graveyard.push(attacker.cardId);
      player.monsters[attackerSlot] = null;
      player.lp = Math.max(0, player.lp - diff);
      pushLog(
        state,
        seat,
        `${defenderTpl.name} (${defStats.atk}) stopped ${attackerTpl.name} (${atkStats.atk})${starNote} — ${player.name} took ${diff} LP!`,
        'battle'
      );
      if (player.lp <= 0) finishGame(state, oppSeat, 'lp', `${opp.name} wins the duel!`);
    } else {
      opp.graveyard.push(defender.cardId);
      player.graveyard.push(attacker.cardId);
      opp.monsters[targetSlot] = null;
      player.monsters[attackerSlot] = null;
      pushLog(
        state,
        seat,
        `Double KO! ${attackerTpl.name} and ${defenderTpl.name} tied at ${atkStats.atk} ATK${starNote}.`,
        'battle'
      );
    }
  } else {
    // ATK vs DEF
    if (atkStats.atk > defStats.def) {
      opp.graveyard.push(defender.cardId);
      opp.monsters[targetSlot] = null;
      pushLog(
        state,
        seat,
        `${attackerTpl.name} (${atkStats.atk}) broke ${defenderTpl.name} (${defStats.def} DEF)${starNote}.`,
        'battle'
      );
    } else if (atkStats.atk < defStats.def) {
      const recoil = defStats.def - atkStats.atk;
      player.lp = Math.max(0, player.lp - recoil);
      pushLog(
        state,
        seat,
        `${defenderTpl.name} (${defStats.def} DEF) repelled ${attackerTpl.name} (${atkStats.atk})${starNote} — ${recoil} recoil damage!`,
        'battle'
      );
      if (player.lp <= 0) finishGame(state, oppSeat, 'lp', `${opp.name} wins the duel!`);
    } else {
      pushLog(
        state,
        seat,
        `${attackerTpl.name} (${atkStats.atk}) clashed evenly with ${defenderTpl.name} (${defStats.def} DEF)${starNote}.`,
        'battle'
      );
    }
  }

  state.lastActionId++;
}

export function endTurn(state: GameState, seat: 0 | 1): void {
  if (state.status !== 'active') throw new Error('Game is not active');
  if (state.activeSeat !== seat) throw new Error('Not your turn');

  const endingPlayer = state.players[seat];
  if (endingPlayer.remainingTurnsNoAttack > 0) {
    endingPlayer.remainingTurnsNoAttack--;
  }

  const nextSeat: 0 | 1 = seat === 0 ? 1 : 0;
  state.activeSeat = nextSeat;
  state.turnNumber++;
  state.phase = 'play';
  state.playedThisTurn = false;

  const nextPlayer = state.players[nextSeat];
  for (const m of nextPlayer.monsters) {
    if (m) m.attackedThisTurn = false;
  }

  drawUpToHandSize(state, nextSeat);
  state.lastActionId++;
}

export function surrender(state: GameState, seat: 0 | 1): void {
  if (state.status !== 'active') return;
  const oppSeat: 0 | 1 = seat === 0 ? 1 : 0;
  finishGame(state, oppSeat, 'surrender', `${state.players[seat].name} surrendered.`);
  state.lastActionId++;
}

function sanitizeMonsters(arr: (MonsterSlot | null)[], isOwner: boolean): (SanitizedMonsterSlot | null)[] {
  return arr.map((m) => {
    if (!m) return null;
    const reveal = isOwner || m.faceUp;
    return {
      uid: m.uid,
      cardId: reveal ? m.cardId : null,
      mode: m.mode,
      faceUp: m.faceUp,
      guardianStar: reveal ? m.guardianStar : null,
      equipBonus: reveal ? m.equipBonus : 0,
      debuffPenalty: reveal ? m.debuffPenalty : 0,
      attackedThisTurn: m.attackedThisTurn,
    };
  });
}

function sanitizeMagicTraps(arr: (MagicTrapSlot | null)[], isOwner: boolean): (SanitizedMagicTrapSlot | null)[] {
  return arr.map((mt) => {
    if (!mt) return null;
    const reveal = isOwner || mt.faceUp;
    return {
      uid: mt.uid,
      cardId: reveal ? mt.cardId : null,
      faceUp: mt.faceUp,
    };
  });
}

export function sanitizeForPlayer(
  state: GameState,
  roomCode: string,
  viewerSeat: 0 | 1,
  connected: [boolean, boolean],
  turnDeadlineMs: number | null
): PlayerView {
  const players: [SanitizedPlayerView, SanitizedPlayerView] = [0, 1].map((idx) => {
    const p = state.players[idx as 0 | 1];
    const isOwner = idx === viewerSeat;
    return {
      name: p.name,
      deckId: p.deckId,
      lp: p.lp,
      deckCount: p.deck.length,
      handCount: p.hand.length,
      hand: isOwner ? p.hand.slice() : null,
      monsters: sanitizeMonsters(p.monsters, isOwner),
      magicTraps: sanitizeMagicTraps(p.magicTraps, isOwner),
      graveyardCount: p.graveyard.length,
      remainingTurnsNoAttack: p.remainingTurnsNoAttack,
      isAi: p.isAi,
    };
  }) as [SanitizedPlayerView, SanitizedPlayerView];

  return {
    roomCode,
    status: state.status,
    mode: state.mode,
    aiDifficulty: state.aiDifficulty,
    yourSeat: viewerSeat,
    turnNumber: state.turnNumber,
    activeSeat: state.activeSeat,
    phase: state.phase,
    playedThisTurn: state.playedThisTurn,
    terrain: state.terrain,
    players,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
    log: state.log.slice(-20),
    turnDeadlineMs,
    connected,
    lastActionId: state.lastActionId,
  };
}
