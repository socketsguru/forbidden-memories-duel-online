/** Run with vite-node scripts/simulate-duels.ts [duels per pairing] [1|2|3|pvp] [rival ids...]. */
import { RIVAL_LADDER, STARTER_DECKS } from '../shared/decks';
import { chooseAiAttack, chooseAiPlay, chooseAiToggle } from '../worker/src/engine/ai';
import { attack, createGame, drainBeats, endTurn, playFromHand, toggleMonsterPosition } from '../worker/src/engine/rules';

function duel(playerDeck: string, rivalDeck: string, firstSeat: 0 | 1) {
  const state = createGame({
    mode: pvp ? 'pvp' : 'ai',
    firstSeat,
    player0: { id: 'player', name: 'Player', deckId: playerDeck },
    player1: { id: 'rival', name: 'Rival', deckId: rivalDeck },
  });
  for (let step = 0; state.status === 'active'; step++) {
    if (step > 2000) throw new Error(`Stuck duel ${playerDeck} vs ${rivalDeck}`);
    const seat = state.activeSeat;
    if (!state.playedThisTurn) {
      playFromHand(state, seat, chooseAiPlay(state, seat, seat === 0 || pvp ? maxChain : undefined));
    } else {
      const slot = chooseAiToggle(state, seat);
      const hit = slot === null ? chooseAiAttack(state, seat) : null;
      if (slot !== null) toggleMonsterPosition(state, seat, slot);
      else if (hit) attack(state, seat, hit.attackerSlot, hit.targetSlot);
      else endTurn(state, seat);
    }
    drainBeats(state);
  }
  return state.winnerSeat === 0;
}

const [count = '100', strategy = '3', ...rivals] = process.argv.slice(2);
const pvp = strategy === 'pvp';
const maxChain = pvp ? 3 : Number(strategy);
const rounds = Number(count);
if (![1, 2, 3].includes(maxChain)) throw new Error('Expected a chain length of 1, 2, 3 or pvp');
if (!Number.isInteger(rounds) || rounds < 1) throw new Error('Expected a positive number of duels per pairing');
if (pvp && rounds % 2) throw new Error('Use even rounds so both sides start equally often');
for (const deck of rivals.length ? rivals : RIVAL_LADDER) {
  let wins = 0;
  let total = 0;
  for (const { id } of STARTER_DECKS) {
    if (pvp && id === deck) continue;
    for (let i = 0; i < rounds; i++) {
      const won = pvp ? duel(deck, id, i % 2 ? 1 : 0) : duel(id, deck, 0);
      if (won) wins++;
      total++;
    }
  }
  console.log(strategy, deck, wins, '/', total, (100 * wins / total).toFixed(2) + '%');
}
