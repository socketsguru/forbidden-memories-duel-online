import { describe, expect, it } from 'vitest';
import mod15 from '../../../data/mod15-overrides.json';
import { MAGIC_BURN_AMOUNTS, getAllRituals, getCard, getCardCount, getRitual, lookupFusion } from '../../../shared/catalog';
import { resolveCombination } from '../../../shared/combination';
import { RIVAL_LADDER, STARTER_DECKS } from '../../../shared/decks';
import { animationMs } from '../../../shared/pacing';
import type { GameState, MonsterSlot } from '../../../shared/types';
import { chooseAiAttack, chooseAiPlay, chooseAiToggle, chooseForcedPlay } from './ai';
import {
  activateSetSpell,
  attack,
  chooseGuardianStar,
  createGame,
  endTurn,
  getEffectiveStats,
  playFromHand,
  drainBeats,
  sanitizeForPlayer,
  toggleMonsterPosition,
} from './rules';

const ROOM = {
  roomCode: 'DUEL-1234',
  connected: [true, true] as [boolean, boolean],
  rematchVotes: [false, false] as [boolean, boolean],
  turnMsLeft: null,
};

function makeMonster(cardId: number, overrides: Partial<MonsterSlot> = {}): MonsterSlot {
  return {
    uid: `m-${cardId}-${Math.random()}`,
    cardId,
    mode: 'atk',
    faceUp: true,
    guardianStar: 'Mars',
    starOpen: false,
    equipBonus: 0,
    debuffPenalty: 0,
    attackedThisTurn: false,
    ...overrides,
  };
}

/** Ends a turn whose mandatory card does not matter to the test. */
function skipTurn(state: GameState, seat: 0 | 1): void {
  state.playedThisTurn = true;
  endTurn(state, seat);
}

function makeDuel(): GameState {
  return createGame({
    mode: 'pvp',
    player0: { id: 'p0', name: 'P0', deckId: 'dragons' },
    player1: { id: 'p1', name: 'P1', deckId: 'yami' },
  });
}

describe('Forbidden Memories Engine (Mod 15 beta)', () => {
  it('loads all 722 cards with the 3 verified PS1 disk fixes', () => {
    expect(getCardCount()).toBe(722);
    expect(getCard(467).type).toBe('Winged Beast'); // Crimson Sunbird
    expect(getCard(624).level).toBe(5); // High Tide Gyojin
    expect(getCard(641).level).toBe(5); // Invader of the Throne
  });

  it('validates every starter deck: 40 existing cards, 3 copies at most', () => {
    for (const deck of STARTER_DECKS) {
      expect(deck.cards.length, deck.id).toBe(40);
      for (const id of new Set(deck.cards)) expect(deck.cards.filter((c) => c === id).length).toBeLessThanOrEqual(3);
      for (const id of deck.cards) {
        expect(() => getCard(id)).not.toThrow();
      }
    }
  });

  it('checks Mod 15 fusions BEFORE equips (BEWD + Elegant Egotist -> BEUD)', () => {
    expect(lookupFusion(1, 318)).toBe(380);
    expect(lookupFusion(318, 1)).toBe(380);
    const res = resolveCombination([1, 318]);
    expect(res.cardId).toBe(380);
    expect(res.fusedCount).toBe(1);
    expect(res.equipCount).toBe(0);
  });

  it('supports Mod 15 Great Moth chain, Bracchio-raidus, Cosmo Queen, and Gate Guardian parts', () => {
    // Larvae Moth (56) + Cocoon (72) -> Great Moth (57) -> + Cocoon (72) -> PUGM (67)
    const pugm = resolveCombination([56, 72, 72]);
    expect(pugm.cardId).toBe(67);
    expect(pugm.fusedCount).toBe(2);

    // Mod 15 verified recipes
    expect(lookupFusion(32, 81)).toBe(509); // Bracchio-raidus
    expect(lookupFusion(162, 175)).toBe(707); // Skull Knight
    expect(lookupFusion(318, 638)).toBe(708); // Cosmo Queen
    expect(lookupFusion(318, 377)).toBe(360); // Zera The Mant
    expect(lookupFusion(318, 571)).toBe(705); // Tri-horned Dragon
    expect(lookupFusion(335, 453)).toBe(372); // Kazejin
    expect(lookupFusion(334, 453)).toBe(373); // Suijin
    expect(lookupFusion(337, 453)).toBe(371); // Sanga of the Thunder
  });

  it('fuses the 25 pairs added by Mod 15, in either order', () => {
    expect(mod15.fusions.length).toBe(25);
    for (const { with: [a, b], result, label } of mod15.fusions) {
      expect(resolveCombination([a, b]).cardId, label).toBe(result);
      expect(resolveCombination([b, a]).cardId, label).toBe(result);
    }
  });

  it('does NOT include unconfirmed 2x Elegant Egotist house rule', () => {
    expect(lookupFusion(318, 318)).toBeNull();
  });

  it('applies Megamorph (+1000) and regular equips (+500)', () => {
    const mega = resolveCombination([1, 657]);
    expect(mega.cardId).toBe(1);
    expect(mega.equipBonus).toBe(1000);
    const dt = resolveCombination([1, 315]);
    expect(dt.cardId).toBe(1);
    expect(dt.equipBonus).toBe(500);
  });

  it('applies FM combination failure fallback rule', () => {
    // Monster + incompatible spell keeps monster
    const r1 = resolveCombination([1, 337]);
    expect(r1.cardId).toBe(1);
    // Two non-fusing monsters keep the second card
    const r2 = resolveCombination([1, 2]);
    expect(r2.cardId).toBe(2);
  });

  it('supports all 24 rituals (success with tributes, wasted without tributes)', () => {
    expect(getAllRituals().length).toBe(24);
    for (const { ritual, tributes, result } of getAllRituals()) {
      const state = makeDuel();
      for (const [slot, cardId] of tributes.entries()) state.players[0].monsters[slot] = makeMonster(cardId);
      state.players[0].hand = [ritual];
      playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
      expect(state.players[0].monsters.flatMap((m) => m?.cardId ?? [])).toEqual([result]);
      expect(state.players[0].graveyard).toEqual([ritual, ...tributes]);

      endTurn(state, 0);
      state.players[1].hand = [ritual];
      playFromHand(state, 1, { handIndices: [0], mode: 'atk', faceUp: true });
      expect(state.players[1].monsters.every((m) => m === null)).toBe(true);
      expect(state.players[1].graveyard).toEqual([ritual]);
      expect(state.beats.at(-1)?.event.kind).toBe('fizzle');
    }
  });

  it('handles Guardian Star +500, Field ±500, DEF recoil, traps, and Turn 1 attack block', () => {
    const state = createGame({
      mode: 'pvp',
      player0: { id: 'p0', name: 'P0', deckId: 'dragons' },
      player1: { id: 'p1', name: 'P1', deckId: 'yami' },
    });
    // P0 plays Mountain (332)
    state.players[0].hand[0] = 332;
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
    expect(state.terrain).toBe('mountain');
    state.players[0].monsters[0] = { uid: 'm0', cardId: 1, mode: 'atk', faceUp: true, guardianStar: 'Sun', starOpen: false, equipBonus: 0, debuffPenalty: 0, attackedThisTurn: false };
    expect(getEffectiveStats(state, state.players[0].monsters[0]!).atk).toBe(3500);
    // Turn 1 attack blocked
    expect(() => attack(state, 0, 0, 'direct')).toThrow(/Turn 1/);

    endTurn(state, 0);
    // P1 sets Widespread Ruin (686) and plays Dark Magician (35) in DEF with Moon (loses to Sun)
    state.players[1].monsters[0] = { uid: 'm1', cardId: 35, mode: 'def', faceUp: true, guardianStar: 'Moon', starOpen: false, equipBonus: 0, debuffPenalty: 0, attackedThisTurn: false };
    state.players[1].hand[0] = 686;
    playFromHand(state, 1, { handIndices: [0], mode: 'atk', faceUp: false });
    endTurn(state, 1);

    // Attack hits Widespread Ruin first!
    state.playedThisTurn = true;
    attack(state, 0, 0, 0);
    expect(state.players[0].monsters[0]).toBeNull();
    expect(state.players[1].magicTraps[0]).toBeNull();
  });

  it('handles Swords of Revealing Light, Goblin Fan and sanitization', () => {
    const state = createGame({
      mode: 'pvp',
      player0: { id: 'p0', name: 'P0', deckId: 'dragons' },
      player1: { id: 'p1', name: 'P1', deckId: 'yami' },
    });
    // Set Goblin Fan (687) on P1
    state.players[1].magicTraps[0] = { uid: 't1', cardId: 687, faceUp: false };
    state.players[0].hand[0] = 347; // Tremendous Fire (1000)
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
    expect(state.players[0].lp).toBe(7000);
    expect(state.players[1].lp).toBe(8000);

    // Sanitization hides opponent hand & face-down cards
    state.players[1].magicTraps[1] = { uid: 't2', cardId: 686, faceUp: false };
    const view0 = sanitizeForPlayer(state, 0, ROOM);
    expect(view0.players[0].hand).not.toBeNull();
    expect(view0.players[1].hand).toBeNull();
    expect(view0.players[1].magicTraps[1]?.cardId).toBeNull();

    // Set spell activation
    state.players[0].magicTraps[0] = { uid: 's1', cardId: 348, faceUp: false };
    activateSetSpell(state, 0, 0);
    expect(state.players[1].remainingTurnsNoAttack).toBe(3);
  });

  it('executes an AI turn cleanly without throwing', () => {
    const state = createGame({
      mode: 'ai',
      player0: { id: 'p0', name: 'Human', deckId: 'dragons' },
      player1: { id: 'ai', name: 'Bot', deckId: 'insects' },
    });
    skipTurn(state, 0);
    playFromHand(state, 1, chooseAiPlay(state, 1));
    const atk = chooseAiAttack(state, 1);
    if (atk) {
      attack(state, 1, atk.attackerSlot, atk.targetSlot);
    }
    expect(state.playedThisTurn).toBe(true);
    endTurn(state, 1);
    expect(state.activeSeat).toBe(0);
    expect(state.players[0].hand.length).toBe(5);
  });
});

describe('Equip cards waiting on the field', () => {
  const withSetCard = (cardId: number, ...monsters: number[]) => {
    const state = makeDuel();
    monsters.forEach((id, slot) => (state.players[0].monsters[slot] = makeMonster(id)));
    state.players[0].magicTraps[0] = { uid: 'set', cardId, faceUp: false };
    return state;
  };

  it('fuses when the pair has a recipe: Harpie Lady + Elegant Egotist = Harpie Lady Sisters', () => {
    const state = withSetCard(318, 62);
    state.players[0].monsters[0]!.attackedThisTurn = true;
    activateSetSpell(state, 0, 0, { targetSlot: 0 });
    expect(state.players[0].monsters[0]).toMatchObject({ cardId: 63, attackedThisTurn: true });
    expect(state.players[0].magicTraps[0]).toBeNull();
    expect(drainBeats(state).map((b) => b.event.kind)).toEqual(['combine', 'summon']);
  });

  it('strengthens the monster the player chose, not the strongest one', () => {
    const state = withSetCard(657, 1, 4); // Megamorph
    activateSetSpell(state, 0, 0, { targetSlot: 1 });
    expect(state.players[0].monsters.map((m) => m?.equipBonus)).toEqual([0, 1000, undefined, undefined, undefined]);
  });

  it('is not lost on a monster that cannot use it', () => {
    const state = withSetCard(318, 4);
    expect(() => activateSetSpell(state, 0, 0, { targetSlot: 0 })).toThrow('cannot use');
    expect(state.players[0].magicTraps[0]).not.toBeNull();
  });
});

describe('Automatic traps', () => {
  const set = (cardId: number) => ({ uid: String(cardId), cardId, faceUp: false });
  const ready = (...traps: number[]) => {
    const state = makeDuel();
    state.turnNumber = 2;
    traps.forEach((id, slot) => (state.players[1].magicTraps[slot] = set(id)));
    return state;
  };

  it('reverses both Megamorphs on a new monster, spending just one Reverse Trap', () => {
    const state = ready(689, 689);
    state.players[0].hand = [39, 657, 657]; // Curse of Dragon, 2000/1500
    playFromHand(state, 0, { handIndices: [0, 1, 2], mode: 'atk', faceUp: true });
    const mon = state.players[0].monsters[0]!;
    expect(getEffectiveStats(state, mon)).toMatchObject({ atk: 0, def: 0 });
    expect(mon).toMatchObject({ equipBonus: 0, debuffPenalty: 2000 });
    expect(state.players[1].graveyard).toEqual([689]);
    expect(state.players[1].magicTraps[1]).toEqual(set(689));
    expect(state.beats.map(({ event }) => event.kind)).toEqual(['pick', 'trap', 'combine', 'summon']);
    expect(state.beats[2].event).toMatchObject({
      steps: [{ bonusDelta: -1000, debuffPenalty: 1000 }, { bonusDelta: -1000, debuffPenalty: 2000 }],
    });
  });

  it('automatically punishes a double equip chosen by the rival after a player sets the trap', () => {
    const state = createGame({
      mode: 'ai',
      player0: { id: 'me', name: 'Player', deckId: 'yami' },
      player1: { id: 'ai', name: 'Kaiba', deckId: 'dragons' },
    });
    state.players[0].hand = [689];
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', mtSlot: 4, faceUp: false });
    expect(() => activateSetSpell(state, 0, 4)).toThrow(/automatically/);
    expect(sanitizeForPlayer(state, 1, ROOM).players[0].magicTraps[4]?.cardId).toBeNull();
    endTurn(state, 0);
    state.players[1].hand = [39, 657, 657, 343, 347];
    const play = chooseAiPlay(state, 1);
    expect(play.handIndices).toEqual([0, 1, 2]);
    playFromHand(state, 1, play);
    const rival = state.players[1].monsters[play.targetSlot!]!;
    expect(getEffectiveStats(state, rival)).toMatchObject({ atk: 0, def: 0 });
    expect(state.players[0].magicTraps[4]).toBeNull();
    expect(state.players[0].graveyard).toEqual([689]);
    attack(state, 1, play.targetSlot!, 'direct');
    expect(state.players[0].lp).toBe(8000);
  });

  it('preserves Reverse Trap through unrelated effects and spends it on just the first separate activation', () => {
    const state = ready(689);
    const player = state.players[0];
    const monster = makeMonster(39);
    player.monsters[2] = monster;
    player.magicTraps = [332, 669, 657, 657, 343].map(set);
    activateSetSpell(state, 0, 0); // Mountain
    activateSetSpell(state, 0, 1); // no targets for Shadow Spell
    expect(state.players[1].graveyard).toEqual([]);
    activateSetSpell(state, 0, 2);
    expect(getEffectiveStats(state, monster).atk).toBe(1500);
    activateSetSpell(state, 0, 3);
    expect(getEffectiveStats(state, monster).atk).toBe(2500);
    expect(state.players[1].graveyard).toEqual([689]);
  });

  it('reverses only newly attached equipment and keeps the previous modifiers and star', () => {
    const state = ready(689);
    const mon = makeMonster(1, { equipBonus: 500, debuffPenalty: 500, guardianStar: 'Sun' });
    state.players[0].monsters[2] = mon;
    state.players[0].hand = [315, 657];
    playFromHand(state, 0, { handIndices: [0, 1], targetSlot: 2, mode: 'atk' });
    expect(mon).toMatchObject({ equipBonus: 500, debuffPenalty: 2000, guardianStar: 'Sun' });
    expect(getEffectiveStats(state, mon)).toMatchObject({ atk: 1500, def: 1000 });
    expect(state.beats.at(-1)?.event).toMatchObject({ kind: 'stats', delta: -1500 });
    state.players[0].magicTraps[0] = set(655);
    activateSetSpell(state, 0, 0);
    expect(getEffectiveStats(state, mon).atk).toBe(3500);
  });

  it('catches a set equip but leaves earlier fusions and incompatible attempts alone', () => {
    const state = ready(689);
    const me = state.players[0];
    me.monsters[0] = makeMonster(1);
    me.magicTraps[0] = set(318);
    me.magicTraps[1] = set(301);
    me.magicTraps[2] = set(657);
    expect(() => activateSetSpell(state, 0, 1)).toThrow();
    activateSetSpell(state, 0, 0);
    expect(me.monsters[0]?.cardId).toBe(380);
    expect(state.players[1].graveyard).toEqual([]);
    activateSetSpell(state, 0, 2);
    expect(getEffectiveStats(state, me.monsters[0]!).atk).toBe(3500);
    expect(state.players[1].graveyard).toEqual([689]);
  });

  it('ignores equipment lost to a later fusion and reverses equipment on its result', () => {
    for (const after of [false, true]) {
      const state = ready(689);
      state.players[0].hand = [657, 4, 16, ...(after ? [657] : [])];
      playFromHand(state, 0, { handIndices: state.players[0].hand.map((_, i) => i), mode: 'atk' });
      expect(state.players[1].graveyard).toEqual(after ? [689] : []);
      expect(getEffectiveStats(state, state.players[0].monsters[0]!).atk).toBe(after ? 1400 : 2400);
    }
  });

  it.each([[349, 500], [669, 1000]])('also reverses spell %i once for the whole row', (id, amount) => {
    const state = ready(689, 689);
    state.players[1].monsters[0] = makeMonster(4);
    state.players[1].monsters[3] = makeMonster(4, { faceUp: false });
    state.players[0].magicTraps[0] = set(id);
    activateSetSpell(state, 0, 0);
    for (const slot of [0, 3]) expect(state.players[1].monsters[slot]?.equipBonus).toBe(amount);
    expect(state.players[1].graveyard).toEqual([689]);
  });

  it.each([[343, 50], [344, 100], [345, 200], [346, 500], [347, 1000]])('Goblin Fan reflects %i only once', (id, amount) => {
    const state = ready(688, 687, 687);
    state.players[0].hand = [id];
    state.players[0].magicTraps[0] = set(687);
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
    expect(state.players.map((p) => p.lp)).toEqual([8000 - amount, 8000]);
    expect(state.players[1].graveyard).toEqual([687]);
    expect(state.players[0].magicTraps[0]).toEqual(set(687));
  });

  it.each([[338, 200], [339, 500], [340, 1000], [341, 2000], [342, 5000]])('Simochi converts all of %i even at full LP', (id, amount) => {
    const state = ready(687, 688, 688);
    state.players[0].magicTraps[0] = set(id);
    activateSetSpell(state, 0, 0);
    expect(state.players.map((p) => p.lp)).toEqual([8000 - amount, 8000]);
    expect(state.players[1].graveyard).toEqual([688]);
  });

  it.each([[687, 346], [688, 342]])('can lose to your own spell with trap %i', (trap, spell) => {
    const state = ready(trap);
    state.players[0].lp = 500;
    state.players[0].hand = [spell];
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
    expect(state.winnerSeat).toBe(1);
    expect(state.beats.map(({ event }) => event.kind)).toEqual(['pick', 'spell', 'trap', 'lp', 'end']);
  });

  it.each([[681, 500], [682, 1000], [683, 1500], [684, 2000], [685, 3000], [686, 9999]])(
    'fires the narrowest eligible trap at the exact limit of %i', (id, limit) => {
      for (const power of [limit, limit + 1]) {
        const state = ready(686, id, 690);
        state.playedThisTurn = true;
        state.players[0].monsters[0] = makeMonster(1, { equipBonus: power, debuffPenalty: 3000 });
        attack(state, 0, 0, 'direct');
        expect(state.players[1].graveyard).toEqual([power === limit ? id : 686]);
        expect(state.players[0].monsters[0]).toBeNull();
        expect(state.players[1].lp).toBe(8000);
      }
    }
  );

  it('consumes Fake Trap as a decoy without stopping combat or reflecting battle damage', () => {
    const state = ready(690, 687, 688, 689);
    state.playedThisTurn = true;
    state.players[0].monsters[0] = makeMonster(1);
    attack(state, 0, 0, 'direct');
    expect(state.players[1].graveyard).toEqual([690]);
    expect(state.players[1].lp).toBe(5000);
  });
});

describe('Presentation beats', () => {
  it('counts the real before and after powers on either side, respecting both stat limits', () => {
    for (const defending of [true, false]) {
      const state = makeDuel();
      state.turnNumber = 2;
      state.playedThisTurn = true;
      state.players[0].monsters[0] = makeMonster(1, { guardianStar: defending ? 'Moon' : 'Sun', equipBonus: 6800 });
      state.players[1].monsters[0] = makeMonster(4, {
        guardianStar: defending ? 'Sun' : 'Moon', mode: 'def', debuffPenalty: 1000, faceUp: false,
      });
      attack(state, 0, 0, 0);
      expect(state.beats.find(({ event }) => event.kind === 'clash')?.event).toMatchObject({
        attackerBase: 9800, attackerPower: defending ? 9800 : 9999,
        defenderBase: 0, defenderPower: defending ? 200 : 0,
      });
      expect(state.players.map((p) => p.lp)).toEqual([8000, 8000]);
    }
  });

  it('sweeps just the opposing back row, including separated set cards and traps', () => {
    const state = makeDuel();
    state.players[1].monsters[1] = makeMonster(4);
    for (const slot of [0, 3, 4]) state.players[1].magicTraps[slot] = { uid: String(slot), cardId: 689, faceUp: false };
    state.players[0].magicTraps[0] = { uid: 'mine', cardId: 687, faceUp: false };
    state.players[0].hand = [672];
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
    expect(state.beats.at(-1)?.event).toEqual({
      kind: 'destroy', targets: [0, 3, 4].map((slot) => ({ seat: 1, slot, zone: 'magicTraps' })),
    });
    expect(state.players[1].graveyard).toEqual([689, 689, 689]);
    expect(state.players[0].magicTraps[0]?.cardId).toBe(687);
    expect(state.players[1].monsters[1]?.cardId).toBe(4);
  });

  it('tells which cards leave the hand, in the order they were chosen, before anything happens with them', () => {
    const state = makeDuel();
    state.players[0].hand = [330, 16, 330, 4, 330]; // Baby Dragon and Time Wizard
    playFromHand(state, 0, { handIndices: [3, 1], mode: 'atk', faceUp: true });
    const [pick, combine] = drainBeats(state);
    expect(pick.event).toEqual({ kind: 'pick', seat: 0, handIndices: [3, 1] });
    expect(pick.state.players[0].hand).toEqual([330, 330, 330]);
    expect(pick.state.players[0].monsters.every((m) => m === null)).toBe(true);
    expect(combine.event.kind).toBe('combine');
  });

  it('replays an attack in order, each beat carrying the state right after it', () => {
    const state = makeDuel();
    state.players[0].monsters[0] = makeMonster(1); // Blue-eyes, 3000
    state.players[1].monsters[2] = makeMonster(4); // Baby Dragon, 1200
    state.turnNumber = 2;
    state.playedThisTurn = true;
    attack(state, 0, 0, 2);

    const beats = drainBeats(state);
    expect(beats.map((b) => b.event.kind)).toEqual(['attack', 'clash', 'destroy', 'lp']);
    expect(beats[1].state.players[1].monsters[2]).not.toBeNull();
    expect(beats[2].state.players[1].monsters[2]).toBeNull();
    expect(beats[2].state.players[1].lp).toBe(8000);
    expect(beats[3].event).toEqual({ kind: 'lp', seat: 1, delta: -1800 });
    expect(beats[3].state.players[1].lp).toBe(6200);
    expect(state.beats).toEqual([]);
  });

  it('shows the charge before the trap that stops it, and which card on the board was the trap', () => {
    const state = makeDuel();
    state.players[0].monsters[1] = makeMonster(1);
    state.players[1].magicTraps[3] = { uid: 'trap', cardId: 686, faceUp: false }; // Widespread Ruin
    state.turnNumber = 2;
    state.playedThisTurn = true;
    attack(state, 0, 1, 'direct');

    const events = drainBeats(state).map((b) => b.event);
    expect(events).toEqual([
      { kind: 'attack', seat: 0, attackerSlot: 1, targetSlot: 'direct' },
      { kind: 'trap', seat: 1, slot: 3, cardId: 686 },
      { kind: 'destroy', targets: [{ seat: 0, slot: 1, zone: 'monsters' }] },
    ]);
  });

  it('never leaks the identity of a face-down monster', () => {
    const state = makeDuel();
    state.players[0].hand[0] = 4;
    playFromHand(state, 0, { handIndices: [0], mode: 'def', faceUp: false });
    const [pick, summon] = drainBeats(state);
    expect(pick.event).toEqual({ kind: 'pick', seat: 0, handIndices: [0] });
    expect(summon.event).toEqual({ kind: 'summon', seat: 0, slot: 0 });
    expect(sanitizeForPlayer(summon.state, 1, ROOM).players[0].monsters[0]?.cardId).toBeNull();
  });

  it('reports a fizzle when a spell has nothing to affect', () => {
    const state = makeDuel();
    state.players[0].hand[0] = 337; // Raigeki on an empty field
    playFromHand(state, 0, { handIndices: [0], mode: 'atk' });
    expect(drainBeats(state).map((b) => b.event.kind)).toEqual(['pick', 'spell', 'fizzle']);
  });
});

describe('Rejected and edge-case plays', () => {
  it('keeps the hand intact when the monster zone is full', () => {
    const state = makeDuel();
    state.players[0].monsters = Array.from({ length: 5 }, () => makeMonster(4));
    state.players[0].hand[0] = 4;
    const before = state.players[0].hand.slice();
    expect(() => playFromHand(state, 0, { handIndices: [0], mode: 'atk' })).toThrow(/No empty monster/);
    expect(state.players[0].hand).toEqual(before);
    expect(state.playedThisTurn).toBe(false);
  });

  it('keeps the monster and its star when equipping it on the board', () => {
    const state = makeDuel();
    const dragon = makeMonster(1, { guardianStar: 'Sun', mode: 'def' });
    state.players[0].monsters[0] = dragon;
    state.players[0].hand[0] = 657; // Megamorph
    playFromHand(state, 0, { handIndices: [0], targetSlot: 0, mode: 'atk' });
    expect(state.players[0].monsters[0]).toMatchObject({
      uid: dragon.uid,
      guardianStar: 'Sun',
      mode: 'def',
      equipBonus: 1000,
    });
  });

  it('sets a spell face down in the chosen slot, replacing what was there', () => {
    const state = makeDuel();
    state.players[0].hand = [337, 333, 1, 1, 1];
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: false, mtSlot: 3 });
    expect(state.players[0].magicTraps[3]).toMatchObject({ cardId: 337, faceUp: false });

    state.playedThisTurn = false;
    state.phase = 'play';
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: false, mtSlot: 3 });
    expect(state.players[0].magicTraps[3]?.cardId).toBe(333);
    expect(state.players[0].graveyard).toContain(337);
  });

  it('lets the owner pick the star after summoning, only during that turn', () => {
    const state = makeDuel();
    state.players[0].hand = [1, 1, 1, 1, 1];
    playFromHand(state, 0, { handIndices: [0], targetSlot: 2, mode: 'atk', faceUp: true });
    const [first, second] = getCard(1).stars;
    expect(state.players[0].monsters[2]?.guardianStar).toBe(first);
    chooseGuardianStar(state, 0, 2, second);
    expect(state.players[0].monsters[2]?.guardianStar).toBe(second);
    expect(sanitizeForPlayer(state, 1, ROOM).players[0].monsters[2]?.starOpen).toBe(false);
    expect(() => chooseGuardianStar(state, 0, 2, 'Nope')).toThrow();
    endTurn(state, 0);
    skipTurn(state, 1);
    expect(() => chooseGuardianStar(state, 0, 2, first)).toThrow();
  });

  it('keeps a face-down monster hidden when it changes position', () => {
    const state = makeDuel();
    state.players[0].monsters[0] = makeMonster(1, { faceUp: false });
    toggleMonsterPosition(state, 0, 0);
    expect(state.players[0].monsters[0]).toMatchObject({ mode: 'def', faceUp: false });
    expect(sanitizeForPlayer(state, 1, ROOM).players[0].monsters[0]?.cardId).toBeNull();
    // Its guardian star is the only clue
    expect(sanitizeForPlayer(state, 1, ROOM).players[0].monsters[0]?.guardianStar).not.toBeNull();
  });

  it('plays complete AI duels without ever getting stuck', () => {
    for (const deck of STARTER_DECKS) {
      const state = createGame({
        mode: 'ai',
        player0: { id: 'a', name: 'A', deckId: deck.id },
        player1: { id: 'b', name: 'B', deckId: 'insects' },
      });
      let steps = 0;
      while (state.status === 'active') {
        expect(++steps).toBeLessThan(2000);
        const seat = state.activeSeat;
        if (!state.playedThisTurn) {
          playFromHand(state, seat, chooseAiPlay(state, seat));
          continue;
        }
        const toggle = chooseAiToggle(state, seat);
        if (toggle !== null) {
          toggleMonsterPosition(state, seat, toggle);
          continue;
        }
        const decision = chooseAiAttack(state, seat);
        if (decision) attack(state, seat, decision.attackerSlot, decision.targetSlot);
        else endTurn(state, seat);
        drainBeats(state);
      }
      expect(state.winnerSeat).not.toBeNull();
    }
  });

  it('saves for every rival a boss that no starter deck has', () => {
    const available = new Set(STARTER_DECKS.flatMap(({ cards }) => cards));
    for (const { id, bosses } of STARTER_DECKS) expect(bosses.some((boss) => !available.has(boss)), id).toBe(true);
  });

  it('lets every deck turn weak cards into a giant, with two or three of them', () => {
    const GIANT = 2500;
    const isWeak = (id: number) => (getCard(id).atk ?? 0) < GIANT;
    for (const { id, cards } of STARTER_DECKS) {
      const weak = cards.filter(isWeak);
      const fuse = (made: number[]) =>
        made.flatMap((a) => weak.flatMap((b) => lookupFusion(a, b) ?? [])).filter((result) => getCard(result).category === 'monster');
      const once = [...new Set(fuse([...new Set(weak)]))];
      const strongest = Math.max(...[...once, ...fuse(once)].map((result) => getCard(result).atk ?? 0));
      expect(strongest, id).toBeGreaterThanOrEqual(GIANT);
    }
  });

  it('keeps the fusions everybody remembers within reach of a deck', () => {
    const classics: [deck: string, a: number, b: number, result: number][] = [
      ['dragons', 4, 16, 69], // Baby Dragon + Time Wizard -> Thousand Dragon
      ['spellcasters', 4, 16, 69],
      ['warriors', 4, 16, 69],
      ['warriors', 38, 39, 37], // Gaia the Fierce Knight + Curse of Dragon -> Gaia the Dragon Champion
      ['yami', 22, 82, 217], // Summoned Skull + Red-eyes B. Dragon -> B. Skull Dragon
      ['dragons', 82, 712, 713], // Red-eyes B. Dragon + Meteor Dragon -> Meteor B. Dragon
    ];
    for (const [deck, a, b, result] of classics) {
      expect(STARTER_DECKS.find(({ id }) => id === deck)!.cards, deck).toEqual(expect.arrayContaining([a, b]));
      expect(lookupFusion(a, b)).toBe(result);
    }
  });

  it('starts the ladder with a rival that misses some fusions and ends it with one that never does', () => {
    const fuses = (deckId: string) => {
      const state = makeDuel();
      state.players[0].deckId = deckId;
      state.players[0].hand = [4, 16, 330, 330, 330]; // Baby Dragon and Time Wizard
      return chooseAiPlay(state, 0).handIndices.length > 1;
    };
    const timesOf400 = (deckId: string) => Array.from({ length: 400 }).filter(() => fuses(deckId)).length;
    // Seven out of ten, give or take
    expect(timesOf400(RIVAL_LADDER[0])).toBeGreaterThan(230);
    expect(timesOf400(RIVAL_LADDER[0])).toBeLessThan(330);
    expect(timesOf400(RIVAL_LADDER.at(-1)!)).toBe(400);
  });

  it('keeps each ritual playable after adding bosses, with traps and direct damage in all decks', () => {
    for (const { id, cards } of STARTER_DECKS) {
      const player = { id, name: id, deckId: id };
      const rival = createGame({ mode: 'ai', player0: player, player1: player }).players[1];
      for (const deck of [cards, [...rival.hand, ...rival.deck]]) {
        expect(deck.filter((c) => MAGIC_BURN_AMOUNTS[c]), id).toHaveLength(2);
        expect(deck.some((c) => c >= 681 && c <= 686), id).toBe(true);
        expect(deck.some((c) => [687, 688, 689].includes(c)), id).toBe(true);
        const rituals = deck.flatMap((c) => getRitual(c) ?? []);
        expect(rituals.length, id).toBeGreaterThan(0);
        for (const { tributes } of rituals) {
          const available = [...deck];
          for (const cardId of tributes) {
            const index = available.indexOf(cardId);
            expect(index, id).toBeGreaterThanOrEqual(0);
            available.splice(index, 1);
          }
        }
      }
    }
  });

  it('offers one or two distinct monsters above 3000 ATK by fusion or ritual, never preloaded', () => {
    for (const { id, cards } of STARTER_DECKS) {
      const strong = (card: number) => (getCard(card).atk ?? 0) > 3000;
      expect(cards.some(strong), id).toBe(false);
      const results = new Set<number>();
      for (const [i, a] of cards.entries()) {
        const ritual = getRitual(a);
        if (ritual && strong(ritual.result)) results.add(ritual.result);
        for (const [j, b] of cards.entries()) {
          const pair = i === j ? null : lookupFusion(a, b);
          if (!pair) continue;
          if (strong(pair)) results.add(pair);
          for (const [k, c] of cards.entries()) {
            if (k === i || k === j) continue;
            const chain = lookupFusion(pair, c);
            if (chain && strong(chain)) results.add(chain);
          }
        }
      }
      expect([1, 2], id).toContain(results.size);
    }
  });

  it('meets every rival once on the way up', () => {
    expect([...RIVAL_LADDER].sort()).toEqual(STARTER_DECKS.map(({ id }) => id).sort());
  });

  it('gives every rival its bosses, only the first one early, and never to a person', () => {
    for (const { id, bosses } of STARTER_DECKS) {
      const seat = { id: 'x', name: 'X', deckId: id };
      const { players } = createGame({ mode: 'ai', player0: seat, player1: seat });
      const [person, rival] = players.map(({ deck, hand }) => [...hand, ...[...deck].reverse()]);
      expect(rival).toHaveLength(person.length);
      expect(rival.slice(5, 10)).toContain(bosses[0]);
      for (const boss of bosses) expect(rival).toContain(boss);
      expect([...person].sort()).toEqual([...STARTER_DECKS.find((d) => d.id === id)!.cards].sort());
    }
  });

  it('AI hides the monsters it plays on their own, like the original rivals', () => {
    const state = makeDuel();
    state.players[0].hand = [3, 26, 14, 27, 64]; // Beast-Warriors that do not fuse with each other
    const play = chooseAiPlay(state, 0);
    expect(play.handIndices).toHaveLength(1);
    expect(play.faceUp).toBe(false);
  });

  it('makes every turn cost a card before attacking or ending it', () => {
    const state = makeDuel();
    state.players[0].monsters[0] = makeMonster(1);
    state.turnNumber = 3;
    expect(() => endTurn(state, 0)).toThrow(/play a card/);
    expect(() => attack(state, 0, 0, 'direct')).toThrow(/play a card/);
    playFromHand(state, 0, chooseForcedPlay(state, 0));
    endTurn(state, 0);
    expect(state.activeSeat).toBe(1);
  });

  it('always finds a legal forced play, even with every zone taken', () => {
    const fullBoard = [2, 5, 26, 30, 35].map((id) => makeMonster(id));
    for (const hand of [[1, 1, 1, 1, 1], [337, 337, 337, 337, 337], [301, 686, 721, 330, 348]]) {
      const state = makeDuel();
      const [player] = state.players;
      player.hand = [...hand];
      player.monsters = structuredClone(fullBoard);
      player.magicTraps = [0, 1, 2, 3, 4].map((i) => ({ uid: `t${i}`, cardId: 686, faceUp: false }));
      playFromHand(state, 0, chooseForcedPlay(state, 0));
      expect(player.hand).toHaveLength(4);
      endTurn(state, 0);
      expect(state.activeSeat).toBe(1);
    }
  });

  it('gives the turn clock more time the more there is to watch', () => {
    const state = makeDuel();
    playFromHand(state, 0, { handIndices: [0, 1, 2], targetSlot: 2, mode: 'atk' });
    const fusion = animationMs(drainBeats(state));
    endTurn(state, 0);
    expect(fusion).toBeGreaterThan(animationMs(drainBeats(state)));
  });
});

describe('Dark Hole', () => {
  it('swallows every card on the board, spells and traps included, in a single sweep', () => {
    const state = makeDuel();
    state.players[0].hand[0] = 336;
    state.players[0].monsters[1] = makeMonster(1);
    state.players[1].monsters[2] = makeMonster(4);
    state.players[0].magicTraps[0] = { uid: 'a', cardId: 686, faceUp: false };
    state.players[1].magicTraps[3] = { uid: 'b', cardId: 337, faceUp: false };
    drainBeats(state);
    playFromHand(state, 0, { handIndices: [0], mode: 'atk', faceUp: true });
    for (const player of state.players) {
      expect([...player.monsters, ...player.magicTraps].every((card) => card === null)).toBe(true);
    }
    expect(drainBeats(state).map((b) => b.event.kind)).toEqual(['pick', 'spell', 'destroy']);
  });
});

describe('Hints about the rival hand', () => {
  it('tells monsters from the rest, and nothing else', () => {
    const state = makeDuel();
    state.players[1].hand = [1, 337, 686, 4, 657];
    const rival = sanitizeForPlayer(state, 0, ROOM).players[1];
    expect(rival.hand).toBeNull();
    expect(rival.handMonsters).toEqual([true, false, false, true, false]);
  });
});

describe('Two Dian Keto', () => {
  it('become a Megamorph', () => {
    expect(resolveCombination([342, 342]).cardId).toBe(657);
  });
});

describe('Monsters that already attacked', () => {
  const DARK_MAGIC_RITUAL = 721;
  const TRIBUTES = [7, 35, 417];

  const readyForRitual = (attacked: number[], extra: number[] = []) => {
    const state = makeDuel();
    [...TRIBUTES, ...extra].forEach(
      (id, slot) => (state.players[0].monsters[slot] = makeMonster(id, { attackedThisTurn: attacked.includes(slot) }))
    );
    state.players[0].magicTraps[0] = { uid: 'set', cardId: DARK_MAGIC_RITUAL, faceUp: false };
    state.playedThisTurn = true;
    state.turnNumber = 3;
    return state;
  };

  it('still serve as tributes, but the ritual monster does not attack again', () => {
    const state = readyForRitual([1]);
    activateSetSpell(state, 0, 0);
    expect(state.players[0].monsters[0]).toMatchObject({ cardId: 722, attackedThisTurn: true });
    expect(() => attack(state, 0, 0, 'direct')).toThrow('already attacked');
    skipTurn(state, 0);
    skipTurn(state, 1);
    state.playedThisTurn = true;
    expect(() => attack(state, 0, 0, 'direct')).not.toThrow();
  });

  it('a ritual monster made of rested tributes attacks at once', () => {
    const state = readyForRitual([]);
    activateSetSpell(state, 0, 0);
    expect(() => attack(state, 0, 0, 'direct')).not.toThrow();
  });

  it('the ritual takes the rested copy when there are two', () => {
    const state = readyForRitual([0], [TRIBUTES[0]]);
    activateSetSpell(state, 0, 0);
    expect(state.players[0].monsters[0]).toMatchObject({ cardId: TRIBUTES[0], attackedThisTurn: true });
    expect(state.players[0].monsters[3]).toMatchObject({ cardId: 722, attackedThisTurn: false });
  });

  it('accept hidden and defending monsters as tributes too', () => {
    const state = readyForRitual([]);
    Object.assign(state.players[0].monsters[0]!, { faceUp: false });
    Object.assign(state.players[0].monsters[1]!, { mode: 'def' });
    activateSetSpell(state, 0, 0);
    expect(state.players[0].monsters.filter(Boolean)).toHaveLength(1);
  });

  it('cannot hide in defense', () => {
    const state = readyForRitual([0]);
    expect(() => toggleMonsterPosition(state, 0, 0)).toThrow('already attacked');
  });

  it('never attack more times than monsters there were, whatever is activated in between', () => {
    const spells = [DARK_MAGIC_RITUAL, 657, 318, 323, 337, 336, 348, 350, 320, 655, 661, 672];
    const any = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
    for (let round = 0; round < 400; round++) {
      const state = readyForRitual([], [62, any([1, 4, 62])]);
      state.players[1].lp = state.players[0].lp = 1_000_000;
      state.players[0].magicTraps = [DARK_MAGIC_RITUAL, 318, 657, any(spells), any(spells)].map((cardId, i) => ({ uid: `s${i}`, cardId, faceUp: false }));
      let attacks = 0;
      for (let move = 0; move < 25; move++) {
        const slot = Math.floor(Math.random() * 5);
        const before = JSON.stringify(state);
        try {
          if (Math.random() < 0.5) {
            attack(state, 0, slot, 'direct');
            attacks++;
          } else if (Math.random() < 0.7) activateSetSpell(state, 0, slot, { targetSlot: Math.floor(Math.random() * 5) });
          else toggleMonsterPosition(state, 0, slot);
        } catch {
          // A refused move costs nothing
          expect(JSON.stringify(state)).toBe(before);
        }
      }
      expect(attacks).toBeLessThanOrEqual(5);
    }
  });
});

describe('Playing on top of my own monster', () => {
  it('a second copy replaces it instead of silently taking its equipment away', () => {
    const state = makeDuel();
    state.players[0].monsters[2] = makeMonster(4, { uid: 'old', equipBonus: 500 });
    state.players[0].hand[0] = 4;
    playFromHand(state, 0, { handIndices: [0], targetSlot: 2, mode: 'atk' });
    expect(state.players[0].monsters[2]).toMatchObject({ cardId: 4, equipBonus: 0 });
    expect(state.players[0].monsters[2]!.uid).not.toBe('old');
    expect(drainBeats(state).map((b) => b.event.kind)).toEqual(['pick', 'combine', 'summon']);
  });
});
