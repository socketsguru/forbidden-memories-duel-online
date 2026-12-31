import {
  EXODIA_IDS,
  FIELD_SPELL_TO_TERRAIN,
  MAGIC_BURN_AMOUNTS,
  MAGIC_DEBUFF_AMOUNTS,
  MAGIC_DESTROY_BY_TYPE,
  MAGIC_HEAL_AMOUNTS,
  STARTING_LP,
  STAR_BONUS,
  TRAP_ATTACK_THRESHOLDS,
  computeStats,
  getCard,
  getRitual,
  hasStarAdvantage,
  isMonster,
  pickGuardianStar,
} from '../../../shared/catalog';
import { canJoin, type CombinationResult, resolveCombination } from '../../../shared/combination';
import { DECK_BY_ID } from '../../../shared/decks';
import type {
  BattleMode,
  ClashEvent,
  DeckDefinition,
  DuelEvent,
  GameMode,
  GameState,
  MagicTrapSlot,
  MonsterSlot,
  PlayPayload,
  PlayerState,
  PlayerView,
  SanitizedMagicTrapSlot,
  SanitizedMonsterSlot,
  SanitizedPlayerView,
  SlotRef,
  StateBeat,
  WinReason,
  ZoneRef,
} from '../../../shared/types';

export const HAND_SIZE = 5;
/** Bosses wait among this many cards right after the opening hand of the machine. */
const BOSS_DRAW_WINDOW = 5;
export const BOARD_SLOTS = 5;
const SWORDS_SEAL_TURNS = 3;

type Seat = 0 | 1;

function other(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}

export function secureRandomInt(maxExclusive: number): number {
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

/** Records what just happened together with the resulting state, so clients can replay it step by step. */
function emit(state: GameState, event: DuelEvent): void {
  state.beats.push({ event, state: structuredClone({ ...state, beats: [] }) });
}

export function drainBeats(state: GameState): StateBeat[] {
  const beats = state.beats;
  state.beats = [];
  return beats;
}

function makeUid(): string {
  return crypto.randomUUID().slice(0, 8);
}

export function getEffectiveStats(
  state: GameState,
  slot: MonsterSlot,
  guardianStarBonus = 0
): { atk: number; def: number } {
  return computeStats(state.terrain, slot.cardId, slot.equipBonus, slot.debuffPenalty, guardianStarBonus);
}

function finishGame(state: GameState, winnerSeat: Seat, reason: WinReason): void {
  state.status = 'finished';
  state.phase = 'ended';
  state.winnerSeat = winnerSeat;
  state.winReason = reason;
  emit(state, { kind: 'end' });
}

function changeLp(state: GameState, seat: Seat, delta: number): void {
  const player = state.players[seat];
  const before = player.lp;
  player.lp = Math.max(0, Math.min(STARTING_LP, before + delta));
  emit(state, { kind: 'lp', seat, delta: player.lp - before });
  if (player.lp <= 0) finishGame(state, other(seat), 'lp');
}

function checkExodia(state: GameState, seat: Seat): boolean {
  const handSet = new Set(state.players[seat].hand);
  if (!EXODIA_IDS.every((id) => handSet.has(id))) return false;
  finishGame(state, seat, 'exodia');
  return true;
}

function drawUpToHandSize(state: GameState, seat: Seat): boolean {
  const player = state.players[seat];
  let count = 0;
  while (player.hand.length < HAND_SIZE) {
    const next = player.deck.pop();
    if (next === undefined) {
      finishGame(state, other(seat), 'deckout');
      return false;
    }
    player.hand.push(next);
    count++;
  }
  if (count > 0) emit(state, { kind: 'draw', seat, count });
  return !checkExodia(state, seat);
}

/** The deck of a rival played by the machine: its first boss arrives in the first turns, never in the opening hand; the rest is pure luck. */
function rivalDeck({ cards, bosses: [boss, ...allies] }: DeckDefinition): number[] {
  // Bosses must not displace the pieces needed to complete a ritual or Exodia.
  const reserved = new Set<number>([...EXODIA_IDS, ...cards.flatMap((id) => getRitual(id)?.tributes ?? [])]);
  const strength = (id: number) => (isMonster(id) && !reserved.has(id) ? getCard(id).atk ?? 0 : Number.MAX_SAFE_INTEGER);
  const weakestFirst = cards.slice().sort((a, b) => strength(a) - strength(b));
  const deck = shuffleCards([...weakestFirst.slice(1 + allies.length), ...allies]);
  // Cards are drawn from the end
  deck.splice(deck.length - HAND_SIZE - secureRandomInt(BOSS_DRAW_WINDOW), 0, boss);
  return deck;
}

function makePlayer(id: string, name: string, deckId: string, isAi: boolean): PlayerState {
  const deckDef = DECK_BY_ID.get(deckId);
  if (!deckDef) {
    throw new Error(`Unknown deck ID: ${deckId}`);
  }
  return {
    id,
    name: name.trim() || 'Duelista',
    deckId: deckDef.id,
    lp: STARTING_LP,
    deck: isAi ? rivalDeck(deckDef) : shuffleCards(deckDef.cards),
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
  firstSeat?: Seat;
  player0: { id: string; name: string; deckId: string };
  player1?: { id: string; name: string; deckId: string };
}): GameState {
  const isAi = options.mode === 'ai';
  const p0 = makePlayer(options.player0.id, options.player0.name, options.player0.deckId, false);
  const p1 = makePlayer(
    options.player1?.id ?? 'waiting',
    options.player1?.name ?? '',
    options.player1?.deckId ?? 'insects',
    isAi
  );

  const state: GameState = {
    gameId: makeUid(),
    status: isAi || options.player1 ? 'active' : 'waiting',
    mode: options.mode,
    turnNumber: 1,
    activeSeat: options.firstSeat ?? 0,
    phase: 'play',
    playedThisTurn: false,
    terrain: 'normal',
    players: [p0, p1],
    winnerSeat: null,
    winReason: null,
    beats: [],
  };

  if (state.status === 'active' && drawUpToHandSize(state, 0)) {
    drawUpToHandSize(state, 1);
  }
  // Clients play their own intro when they see a new gameId.
  state.beats = [];
  return state;
}

function consumeTrap(state: GameState, seat: Seat, trapCardId: number): boolean {
  const player = state.players[seat];
  const slot = player.magicTraps.findIndex((mt) => mt !== null && !mt.faceUp && mt.cardId === trapCardId);
  if (slot === -1) return false;
  player.magicTraps[slot] = null;
  player.graveyard.push(trapCardId);
  emit(state, { kind: 'trap', seat, slot, cardId: trapCardId });
  return true;
}

/** One Reverse Trap covers the new equips that survive the chain, never earlier turns or a discarded monster. */
function playCombination(state: GameState, seat: Seat, result: CombinationResult): void {
  const { steps } = result;
  if (!steps.length) return;
  let first = steps.length;
  while (first > 0 && ['equip', 'fail_keep_first'].includes(steps[first - 1].outcome)) first--;
  const retained = steps.slice(first);
  if (retained.some((step) => step.outcome === 'equip') && consumeTrap(state, other(seat), 689)) {
    let reversed = 0;
    for (const step of retained) {
      reversed += step.bonusDelta;
      if (step.outcome === 'equip') step.bonusDelta *= -1;
      step.equipBonus -= reversed;
      step.debuffPenalty = result.debuffPenalty + reversed;
    }
    result.equipBonus -= reversed;
    result.debuffPenalty += reversed;
  }
  emit(state, { kind: 'combine', seat, steps });
}

function updateEquipment(state: GameState, seat: Seat, slot: number, { equipBonus, debuffPenalty }: CombinationResult): void {
  const target = state.players[seat].monsters[slot]!;
  const delta = equipBonus - target.equipBonus - (debuffPenalty - target.debuffPenalty);
  target.equipBonus = equipBonus;
  target.debuffPenalty = debuffPenalty;
  emit(state, { kind: 'stats', targets: [{ seat, slot }], delta });
}

function findFirstEmptySlot<T>(arr: (T | null)[]): number {
  return arr.findIndex((item) => item === null);
}

function destroyCards(state: GameState, targets: ZoneRef[]): void {
  if (targets.length === 0) return;
  for (const { seat, slot, zone } of targets) {
    const player = state.players[seat];
    const card = player[zone][slot];
    if (card) player.graveyard.push(card.cardId);
    player[zone][slot] = null;
  }
  emit(state, { kind: 'destroy', targets });
}

function destroyMonsters(state: GameState, targets: SlotRef[]): void {
  destroyCards(state, targets.map((target) => ({ ...target, zone: 'monsters' })));
}

function magicTrapRefs(state: GameState, seat: Seat): ZoneRef[] {
  return state.players[seat].magicTraps.flatMap((card, slot) => (card ? [{ seat, slot, zone: 'magicTraps' as const }] : []));
}

function monsterRefs(state: GameState, seat: Seat, matches: (m: MonsterSlot) => boolean = () => true): SlotRef[] {
  return state.players[seat].monsters.flatMap((m, slot) => (m && matches(m) ? [{ seat, slot }] : []));
}

function revealMonsters(state: GameState, targets: SlotRef[]): void {
  const hidden = targets.filter(({ seat, slot }) => state.players[seat].monsters[slot]?.faceUp === false);
  if (hidden.length === 0) return;
  for (const { seat, slot } of hidden) {
    state.players[seat].monsters[slot]!.faceUp = true;
  }
  emit(state, { kind: 'reveal', targets: hidden });
}

function performRitual(
  state: GameState,
  seat: Seat,
  ritual: { tributes: number[]; result: number },
  options?: { mode?: BattleMode; guardianStar?: string }
): void {
  const player = state.players[seat];
  const usedSlots: number[] = [];
  for (const neededId of ritual.tributes) {
    const copies = monsterRefs(state, seat, (m) => m.cardId === neededId).filter(({ slot }) => !usedSlots.includes(slot));
    // Between two copies, the one that has not fought yet
    const tribute = copies.find(({ slot }) => !player.monsters[slot]!.attackedThisTurn) ?? copies[0];
    if (!tribute) {
      emit(state, { kind: 'fizzle', seat });
      return;
    }
    usedSlots.push(tribute.slot);
  }
  const attackedThisTurn = usedSlots.some((slot) => player.monsters[slot]!.attackedThisTurn);
  destroyMonsters(state, usedSlots.map((slot) => ({ seat, slot })));
  summonMonster(state, seat, usedSlots[0], {
    cardId: ritual.result,
    mode: options?.mode ?? 'atk',
    faceUp: true,
    guardianStar: options?.guardianStar,
    equipBonus: 0,
    debuffPenalty: 0,
    // Neither a ritual nor a fusion is a way to attack twice
    attackedThisTurn,
  });
}

function strongestVisibleStar(state: GameState, seat: Seat): string | null {
  const [strongest] = state.players[seat].monsters
    .filter((m): m is MonsterSlot => m !== null && m.faceUp)
    .sort((a, b) => getEffectiveStats(state, b).atk - getEffectiveStats(state, a).atk);
  return strongest?.guardianStar ?? null;
}

function summonMonster(
  state: GameState,
  seat: Seat,
  slot: number,
  monster: {
    cardId: number;
    mode: BattleMode;
    faceUp: boolean;
    guardianStar?: string;
    equipBonus: number;
    debuffPenalty: number;
    attackedThisTurn?: boolean;
  }
): void {
  const { stars } = getCard(monster.cardId);
  const guardianStar =
    monster.guardianStar && stars.includes(monster.guardianStar)
      ? monster.guardianStar
      : pickGuardianStar(stars, strongestVisibleStar(state, other(seat)));
  state.players[seat].monsters[slot] = {
    ...monster,
    uid: makeUid(),
    guardianStar,
    starOpen: stars.length > 1,
    attackedThisTurn: monster.attackedThisTurn ?? false,
  };
  emit(state, { kind: 'summon', seat, slot });
}

function executeSpellEffect(
  state: GameState,
  seat: Seat,
  cardId: number,
  options?: { mode?: BattleMode; guardianStar?: string }
): void {
  const player = state.players[seat];
  const oppSeat = other(seat);
  const opp = state.players[oppSeat];

  player.graveyard.push(cardId);
  emit(state, { kind: 'spell', seat, cardId });

  const newTerrain = FIELD_SPELL_TO_TERRAIN[cardId];
  if (newTerrain) {
    state.terrain = newTerrain;
    emit(state, { kind: 'terrain', terrain: newTerrain });
    return;
  }

  const ritual = getRitual(cardId);
  if (ritual) {
    performRitual(state, seat, ritual, options);
    return;
  }

  const heal = MAGIC_HEAL_AMOUNTS[cardId];
  if (heal) {
    // Bad Reaction to Simochi turns healing into damage
    changeLp(state, seat, consumeTrap(state, oppSeat, 688) ? -heal : heal);
    return;
  }

  const burn = MAGIC_BURN_AMOUNTS[cardId];
  if (burn) {
    // Goblin Fan reflects direct damage
    changeLp(state, consumeTrap(state, oppSeat, 687) ? seat : oppSeat, -burn);
    return;
  }

  const debuff = MAGIC_DEBUFF_AMOUNTS[cardId];
  if (debuff) {
    const targets = monsterRefs(state, oppSeat);
    if (targets.length === 0) {
      emit(state, { kind: 'fizzle', seat });
      return;
    }
    // Reverse Trap flips the penalty into a bonus
    const reversed = consumeTrap(state, oppSeat, 689);
    for (const { slot } of targets) {
      const mon = opp.monsters[slot]!;
      if (reversed) mon.equipBonus += debuff;
      else mon.debuffPenalty += debuff;
    }
    emit(state, { kind: 'stats', targets, delta: reversed ? debuff : -debuff });
    return;
  }

  const beatsBefore = state.beats.length;
  const destroyType = MAGIC_DESTROY_BY_TYPE[cardId];
  if (destroyType) {
    destroyMonsters(state, monsterRefs(state, oppSeat, (m) => getCard(m.cardId).type === destroyType));
  }

  switch (cardId) {
    case 337: // Raigeki
      destroyMonsters(state, monsterRefs(state, oppSeat));
      break;
    case 336: // Dark Hole swallows the whole board, spells and traps included
      destroyCards(
        state,
        ([0, 1] as const).flatMap((side) => [
          ...monsterRefs(state, side).map((ref) => ({ ...ref, zone: 'monsters' as const })),
          ...magicTrapRefs(state, side),
        ])
      );
      break;
    case 661: // Crush Card
      destroyMonsters(state, monsterRefs(state, oppSeat, (m) => getEffectiveStats(state, m).atk >= 1500));
      break;
    case 672: // Harpie's Feather Duster
      destroyCards(state, magicTrapRefs(state, oppSeat));
      break;
    case 348: // Swords of Revealing Light
      revealMonsters(state, monsterRefs(state, oppSeat));
      opp.remainingTurnsNoAttack = SWORDS_SEAL_TURNS;
      emit(state, { kind: 'seal', seat: oppSeat, turns: SWORDS_SEAL_TURNS });
      break;
    case 350: // Dark-piercing Light
      revealMonsters(state, monsterRefs(state, oppSeat));
      break;
    case 320: { // Stop Defense
      const slot = opp.monsters.findIndex((m) => m?.mode === 'def');
      if (slot !== -1) {
        opp.monsters[slot]!.mode = 'atk';
        opp.monsters[slot]!.faceUp = true;
        emit(state, { kind: 'position', seat: oppSeat, slot });
      }
      break;
    }
    case 655: { // Cursebreaker
      const targets = monsterRefs(state, seat, (m) => m.debuffPenalty > 0);
      for (const { slot } of targets) {
        player.monsters[slot]!.debuffPenalty = 0;
      }
      if (targets.length > 0) emit(state, { kind: 'stats', targets, delta: 0 });
      break;
    }
  }

  if (state.beats.length === beatsBefore) emit(state, { kind: 'fizzle', seat });
}

function assertActiveTurn(state: GameState, seat: Seat): void {
  if (state.status !== 'active') throw new Error('Game is not active');
  if (state.activeSeat !== seat) throw new Error('Not your turn');
}

/** Every turn costs at least one card, like in the original: that is how decks run out. */
function assertPlayed(state: GameState): void {
  if (!state.playedThisTurn) throw new Error('You must play a card first');
}

function assertSlot(slot: number): void {
  if (!Number.isInteger(slot) || slot < 0 || slot >= BOARD_SLOTS) throw new Error('Invalid slot');
}

/** Validates everything before touching the state, so a rejected play never loses cards. */
export function playFromHand(state: GameState, seat: Seat, payload: PlayPayload): void {
  assertActiveTurn(state, seat);
  if (state.phase !== 'play') throw new Error('Can only play cards during play phase');
  if (state.playedThisTurn) throw new Error('You already played cards this turn');

  const player = state.players[seat];
  const { handIndices, guardianStar } = payload;
  const mode: BattleMode = payload.mode === 'def' ? 'def' : 'atk';
  const faceUp = payload.faceUp ?? true;

  if (!Array.isArray(handIndices) || handIndices.length < 1 || handIndices.length > HAND_SIZE) {
    throw new Error('Select 1 to 5 cards from your hand');
  }
  if (new Set(handIndices).size !== handIndices.length) {
    throw new Error('Duplicate hand indices');
  }
  for (const idx of handIndices) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= player.hand.length) {
      throw new Error(`Invalid hand index: ${idx}`);
    }
  }

  const targetSlot = payload.targetSlot ?? null;
  if (targetSlot !== null) assertSlot(targetSlot);
  if (payload.mtSlot != null) assertSlot(payload.mtSlot);
  const existing = targetSlot !== null ? player.monsters[targetSlot] : null;

  const handCards = handIndices.map((i) => player.hand[i]);
  const sequence = existing ? [existing.cardId, ...handCards] : handCards;
  const result = resolveCombination(sequence, existing?.equipBonus, existing?.debuffPenalty);
  const resultTpl = getCard(result.cardId);
  const isMonsterResult = resultTpl.category === 'monster';
  // A second copy of the same monster replaces it, so comparing the cards is not enough
  const keepsExisting =
    existing !== null && result.steps.every(({ outcome }) => outcome === 'equip' || outcome === 'fail_keep_first');
  const activates = faceUp && (resultTpl.category === 'magic' || resultTpl.category === 'ritual');

  const monsterSlot = targetSlot ?? findFirstEmptySlot(player.monsters);
  const mtSlot = payload.mtSlot ?? findFirstEmptySlot(player.magicTraps);
  if (isMonsterResult && monsterSlot === -1) throw new Error('No empty monster zone slot available');
  if (!isMonsterResult && !activates && mtSlot === -1) throw new Error('No empty Magic/Trap zone slot');

  player.hand = player.hand.filter((_, idx) => !handIndices.includes(idx));
  state.playedThisTurn = true;
  state.phase = 'battle';
  emit(state, { kind: 'pick', seat, handIndices: [...handIndices] });
  if (existing && keepsExisting) existing.faceUp = true;
  else if (existing) player.monsters[monsterSlot] = null;
  playCombination(state, seat, result);

  if (isMonsterResult) {
    if (existing && keepsExisting) {
      updateEquipment(state, seat, monsterSlot, result);
      return;
    }
    summonMonster(state, seat, monsterSlot, {
      cardId: result.cardId,
      mode,
      faceUp,
      guardianStar,
      equipBonus: result.equipBonus,
      debuffPenalty: result.debuffPenalty,
    });
  } else if (activates) {
    executeSpellEffect(state, seat, result.cardId, { mode, guardianStar });
  } else {
    const replaced = player.magicTraps[mtSlot];
    if (replaced) player.graveyard.push(replaced.cardId);
    player.magicTraps[mtSlot] = { uid: makeUid(), cardId: result.cardId, faceUp: false };
    emit(state, { kind: 'set', seat, slot: mtSlot });
  }
}

export function activateSetSpell(
  state: GameState,
  seat: Seat,
  mtSlot: number,
  options?: { mode?: BattleMode; guardianStar?: string; targetSlot?: number }
): void {
  assertActiveTurn(state, seat);
  assertSlot(mtSlot);
  const player = state.players[seat];
  const card = player.magicTraps[mtSlot];
  if (!card) throw new Error('No card in that slot');
  const { category } = getCard(card.cardId);
  if (category === 'trap') throw new Error('Traps activate automatically when triggered');

  if (category !== 'equip') {
    player.magicTraps[mtSlot] = null;
    executeSpellEffect(state, seat, card.cardId, options);
    return;
  }

  const usable = monsterRefs(state, seat, (m) => canJoin(card.cardId, m.cardId)).map(({ slot }) => slot);
  const power = (slot: number) => getEffectiveStats(state, player.monsters[slot]!).atk;
  const slot = options?.targetSlot ?? usable.sort((a, b) => power(b) - power(a))[0];
  if (slot === undefined || !usable.includes(slot)) throw new Error('That monster cannot use this card');

  player.magicTraps[mtSlot] = null;
  joinMonster(state, seat, slot, card.cardId);
}

/** A card from the field reaches a monster with the same rules as from the hand: it fuses if it can, and equips otherwise. */
function joinMonster(state: GameState, seat: Seat, slot: number, cardId: number): void {
  const player = state.players[seat];
  const target = player.monsters[slot]!;
  const result = resolveCombination([target.cardId, cardId], target.equipBonus, target.debuffPenalty);
  player.graveyard.push(cardId);
  target.faceUp = true;
  if (result.fusedCount > 0) player.monsters[slot] = null;
  playCombination(state, seat, result);
  if (result.fusedCount === 0) {
    updateEquipment(state, seat, slot, result);
    return;
  }
  summonMonster(state, seat, slot, {
    cardId: result.cardId,
    mode: target.mode,
    faceUp: true,
    equipBonus: result.equipBonus,
    debuffPenalty: result.debuffPenalty,
    attackedThisTurn: target.attackedThisTurn,
  });
}

export function toggleMonsterPosition(state: GameState, seat: Seat, slotIndex: number): void {
  assertActiveTurn(state, seat);
  assertSlot(slotIndex);
  const mon = state.players[seat].monsters[slotIndex];
  if (!mon) throw new Error('No monster in that slot');
  if (mon.attackedThisTurn) throw new Error('Monster already attacked this turn');
  mon.mode = mon.mode === 'atk' ? 'def' : 'atk';
  emit(state, { kind: 'position', seat, slot: slotIndex });
}

export function chooseGuardianStar(state: GameState, seat: Seat, slotIndex: number, star: string): void {
  assertActiveTurn(state, seat);
  assertSlot(slotIndex);
  const mon = state.players[seat].monsters[slotIndex];
  if (!mon?.starOpen) throw new Error('The guardian star is already set');
  if (!getCard(mon.cardId).stars.includes(star)) throw new Error('That monster does not have that star');
  mon.guardianStar = star;
  emit(state, { kind: 'star', seat, slot: slotIndex });
}

export function attack(state: GameState, seat: Seat, attackerSlot: number, targetSlot: number | 'direct'): void {
  assertActiveTurn(state, seat);
  assertPlayed(state);
  if (state.turnNumber === 1) throw new Error('Cannot attack on Turn 1');

  const player = state.players[seat];
  const oppSeat = other(seat);
  const opp = state.players[oppSeat];

  if (player.remainingTurnsNoAttack > 0) {
    throw new Error(`Attacks are sealed for ${player.remainingTurnsNoAttack} more turn(s)`);
  }
  assertSlot(attackerSlot);
  const attacker = player.monsters[attackerSlot];
  if (!attacker) throw new Error('No attacker in slot');
  if (attacker.mode !== 'atk') throw new Error('Only monsters in ATK mode can attack');
  if (attacker.attackedThisTurn) throw new Error('This monster already attacked this turn');

  let defender: MonsterSlot | null = null;
  if (targetSlot === 'direct') {
    if (opp.monsters.some((m) => m !== null)) {
      throw new Error('Cannot attack directly while opponent controls monsters');
    }
  } else {
    assertSlot(targetSlot);
    defender = opp.monsters[targetSlot];
    if (!defender) throw new Error('No monster in target slot');
  }

  state.phase = 'battle';
  attacker.attackedThisTurn = true;
  attacker.starOpen = false;
  revealMonsters(state, [{ seat, slot: attackerSlot }]);
  emit(state, { kind: 'attack', seat, attackerSlot, targetSlot });

  // The lowest threshold that covers the attacker's ATK triggers first
  const rawAtk = getEffectiveStats(state, attacker).atk;
  for (const { cardId, maxAtk } of TRAP_ATTACK_THRESHOLDS) {
    if (rawAtk <= maxAtk && consumeTrap(state, oppSeat, cardId)) {
      destroyMonsters(state, [{ seat, slot: attackerSlot }]);
      return;
    }
  }

  // A decoy reveals itself only if no real trap stopped the attack.
  consumeTrap(state, oppSeat, 690);
  const clash: ClashEvent = {
    kind: 'clash',
    seat,
    attackerSlot,
    targetSlot,
    attackerCard: attacker.cardId,
    defenderCard: null,
    attackerPower: rawAtk,
    defenderPower: 0,
    attackerBase: rawAtk,
    defenderBase: 0,
    defenderMode: null,
    attackerStar: null,
    defenderStar: null,
    destroyed: 'none',
  };

  if (targetSlot === 'direct' || !defender) {
    emit(state, clash);
    changeLp(state, oppSeat, -rawAtk);
    return;
  }

  revealMonsters(state, [{ seat: oppSeat, slot: targetSlot }]);

  // Guardian Star matchup (+500 to the advantaged monster only)
  const attackerHasStar = hasStarAdvantage(attacker.guardianStar, defender.guardianStar);
  const defenderHasStar = hasStarAdvantage(defender.guardianStar, attacker.guardianStar);
  const attackerPower = getEffectiveStats(state, attacker, attackerHasStar ? STAR_BONUS : 0).atk;
  const defenderStats = getEffectiveStats(state, defender, defenderHasStar ? STAR_BONUS : 0);
  const defending = defender.mode === 'def';
  const defenderPower = defending ? defenderStats.def : defenderStats.atk;
  const margin = attackerPower - defenderPower;

  // A defending monster never kills its attacker; it only sends recoil damage back
  const defenderDies = margin > 0 || (margin === 0 && !defending);
  const attackerDies = margin <= 0 && !defending;

  emit(state, {
    ...clash,
    defenderCard: defender.cardId,
    defenderBase: getEffectiveStats(state, defender)[defender.mode],
    attackerPower,
    defenderPower,
    defenderMode: defender.mode,
    attackerStar: attackerHasStar ? attacker.guardianStar : null,
    defenderStar: defenderHasStar ? defender.guardianStar : null,
    destroyed: defenderDies && attackerDies ? 'both' : defenderDies ? 'defender' : attackerDies ? 'attacker' : 'none',
  });
  destroyMonsters(state, [
    ...(defenderDies ? [{ seat: oppSeat, slot: targetSlot }] : []),
    ...(attackerDies ? [{ seat, slot: attackerSlot }] : []),
  ]);
  if (margin > 0 && !defending) changeLp(state, oppSeat, -margin);
  if (margin < 0) changeLp(state, seat, margin);
}

/** Lets both players know why a turn is about to end by itself. */
export function announceTimeout(state: GameState, seat: Seat): void {
  emit(state, { kind: 'timeout', seat });
}

export function endTurn(state: GameState, seat: Seat): void {
  assertActiveTurn(state, seat);
  assertPlayed(state);

  const endingPlayer = state.players[seat];
  if (endingPlayer.remainingTurnsNoAttack > 0) {
    endingPlayer.remainingTurnsNoAttack--;
  }

  for (const m of endingPlayer.monsters) {
    if (m) m.starOpen = false;
  }

  const nextSeat = other(seat);
  state.activeSeat = nextSeat;
  state.turnNumber++;
  state.phase = 'play';
  state.playedThisTurn = false;
  for (const m of state.players[nextSeat].monsters) {
    if (m) m.attackedThisTurn = false;
  }
  emit(state, { kind: 'turn', seat: nextSeat });
  drawUpToHandSize(state, nextSeat);
}

export function forfeit(state: GameState, seat: Seat, reason: 'surrender' | 'disconnect'): void {
  if (state.status !== 'active') return;
  finishGame(state, other(seat), reason);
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
      // As in the original, the star of a hidden monster is a clue for the rival
      guardianStar: m.guardianStar,
      starOpen: isOwner && m.starOpen,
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

export interface RoomContext {
  roomCode: string;
  connected: [boolean, boolean];
  rematchVotes: [boolean, boolean];
  turnMsLeft: number | null;
}

export function sanitizeForPlayer(state: GameState, viewerSeat: Seat, room: RoomContext): PlayerView {
  const players = state.players.map((p, idx): SanitizedPlayerView => {
    const isOwner = idx === viewerSeat;
    return {
      name: p.name,
      deckId: p.deckId,
      lp: p.lp,
      deckCount: p.deck.length,
      handCount: p.hand.length,
      hand: isOwner ? p.hand.slice() : null,
      handMonsters: p.hand.map(isMonster),
      monsters: sanitizeMonsters(p.monsters, isOwner),
      magicTraps: sanitizeMagicTraps(p.magicTraps, isOwner),
      graveyardCount: p.graveyard.length,
      remainingTurnsNoAttack: p.remainingTurnsNoAttack,
      isAi: p.isAi,
    };
  }) as [SanitizedPlayerView, SanitizedPlayerView];

  return {
    ...room,
    gameId: state.gameId,
    status: state.status,
    mode: state.mode,
    yourSeat: viewerSeat,
    turnNumber: state.turnNumber,
    activeSeat: state.activeSeat,
    phase: state.phase,
    playedThisTurn: state.playedThisTurn,
    terrain: state.terrain,
    players,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}
