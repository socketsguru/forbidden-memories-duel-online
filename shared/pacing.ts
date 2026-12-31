import type { DuelEvent, StateBeat } from './types';

/** Time each player has to finish a turn. */
export const TURN_DURATION_MS = 60_000;
/** The server waits this much past the clock the player sees, so a move made at the last second still counts. */
export const TURN_GRACE_MS = 1500;

/** Roughly how long the client takes to show each event; the client's Director owns the exact timing. */
const EVENT_MS: Record<Exclude<DuelEvent['kind'], 'combine' | 'pick'>, number> = {
  turn: 1300,
  timeout: 1300,
  draw: 1000,
  summon: 600,
  set: 450,
  position: 350,
  star: 0,
  spell: 1500,
  trap: 2500,
  attack: 650,
  fizzle: 800,
  terrain: 1400,
  reveal: 500,
  stats: 1200,
  destroy: 1800,
  seal: 2900,
  clash: 3900,
  lp: 1400,
  end: 500,
};
/** An attack that fails is stopped before the blow comes back. */
const COUNTER_MS = 840;
/** A rival looks at its hand, and then goes from card to card. */
const PICK_MS = 1400;
const PICK_CARD_MS = 750;
const LINE_UP_MS = 1200;
const COMBINATION_STEP_MS = 2700;

function eventMs(event: DuelEvent): number {
  if (event.kind === 'pick') return PICK_MS + event.handIndices.length * PICK_CARD_MS;
  if (event.kind === 'combine') return LINE_UP_MS + event.steps.length * COMBINATION_STEP_MS;
  if (event.kind === 'clash' && event.attackerPower < event.defenderPower) return EVENT_MS.clash + COUNTER_MS;
  return EVENT_MS[event.kind];
}

export function animationMs(beats: Pick<StateBeat, 'event'>[]): number {
  return beats.reduce((total, { event }) => total + eventMs(event), 0);
}
