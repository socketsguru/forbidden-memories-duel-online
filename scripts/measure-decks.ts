/**
 * Plays thousands of duels between machines: `npm run measure`.
 * First table: how even the starter decks are. Second: how hard each rival is with its bosses, which is the order of RIVAL_LADDER.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';

const DUELS_PER_PAIR = 60;
const MAX_STEPS = 2000;

// The engine imports without extensions, as the worker does, so it is bundled before running it here
const bundle = join(tmpdir(), 'yugi-measure');
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    outDir: bundle,
    emptyOutDir: true,
    ssr: true,
    rollupOptions: {
      input: { rules: 'worker/src/engine/rules.ts', ai: 'worker/src/engine/ai.ts', decks: 'shared/decks.ts' },
      output: { entryFileNames: '[name].mjs' },
    },
  },
});
const load = (name: string) => import(join(bundle, `${name}.mjs`));
const [rules, ai, { STARTER_DECKS }] = await Promise.all([load('rules'), load('ai'), load('decks')]);
const ids: string[] = STARTER_DECKS.map(({ id }: { id: string }) => id);

/** The seat that wins, or null when the duel never ends. */
function duel(mode: 'pvp' | 'ai', deck0: string, deck1: string, firstSeat: number): number | null {
  const player = (deckId: string) => ({ id: deckId, name: deckId, deckId });
  const state = rules.createGame({ mode, firstSeat, player0: player(deck0), player1: player(deck1) });
  for (let step = 0; step < MAX_STEPS && state.status === 'active'; step++) {
    rules.drainBeats(state);
    const seat = state.activeSeat;
    if (!state.playedThisTurn) {
      rules.playFromHand(state, seat, ai.chooseAiPlay(state, seat));
      continue;
    }
    const slot = ai.chooseAiToggle(state, seat);
    const blow = slot === null ? ai.chooseAiAttack(state, seat) : null;
    if (slot !== null) rules.toggleMonsterPosition(state, seat, slot);
    else if (blow) rules.attack(state, seat, blow.attackerSlot, blow.targetSlot);
    else rules.endTurn(state, seat);
  }
  return state.winnerSeat;
}

/** Percentage of duels each deck wins from the second seat against all the others. */
function winRates(mode: 'pvp' | 'ai') {
  return ids
    .map((deck) => {
      const rivals = ids.filter((id) => id !== deck);
      let wins = 0;
      for (const rival of rivals) {
        // The player always starts against the machine; between players it is a coin toss
        for (let i = 0; i < DUELS_PER_PAIR; i++) if (duel(mode, rival, deck, mode === 'ai' ? 0 : i % 2) === 1) wins++;
      }
      return { deck, wins: `${((wins / (rivals.length * DUELS_PER_PAIR)) * 100).toFixed(1)} %` };
    })
    .sort((a, b) => parseFloat(a.wins) - parseFloat(b.wins));
}

console.log('Starter decks against each other');
console.table(winRates('pvp'));
console.log('Rivals with their bosses');
console.table(winRates('ai'));
