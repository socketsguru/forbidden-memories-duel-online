export type CardCategory = 'monster' | 'magic' | 'trap' | 'equip' | 'ritual';

export type Terrain =
  | 'normal'
  | 'forest'
  | 'wasteland'
  | 'mountain'
  | 'sogen'
  | 'umi'
  | 'yami';

export type TurnPhase = 'play' | 'battle' | 'ended';

export type BattleMode = 'atk' | 'def';


export type GameMode = 'pvp' | 'ai';

export interface CardTemplate {
  id: number;
  name: string;
  type: string;
  level: number;
  atk: number | null;
  def: number | null;
  stars: string[];
  category: CardCategory;
}

export interface MonsterSlot {
  uid: string;
  cardId: number;
  mode: BattleMode;
  faceUp: boolean;
  guardianStar: string;
  /** The owner may still pick the other star: same turn it was summoned, before attacking. */
  starOpen: boolean;
  equipBonus: number;
  debuffPenalty: number;
  attackedThisTurn: boolean;
}

export interface MagicTrapSlot {
  uid: string;
  cardId: number;
  faceUp: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  deckId: string;
  lp: number;
  deck: number[];
  hand: number[];
  monsters: (MonsterSlot | null)[];
  magicTraps: (MagicTrapSlot | null)[];
  graveyard: number[];
  remainingTurnsNoAttack: number;
  isAi: boolean;
}

export type GameStatus = 'waiting' | 'active' | 'finished';

export type WinReason = 'lp' | 'deckout' | 'exodia' | 'surrender' | 'disconnect';

export interface GameState {
  /** Changes on every new duel, so clients can tell a rematch from a reconnection. */
  gameId: string;
  status: GameStatus;
  mode: GameMode;
  turnNumber: number;
  activeSeat: 0 | 1;
  phase: TurnPhase;
  playedThisTurn: boolean;
  terrain: Terrain;
  players: [PlayerState, PlayerState];
  winnerSeat: 0 | 1 | null;
  winReason: WinReason | null;
  /** Presentation steps produced by the current action; drained after every broadcast. */
  beats: StateBeat[];
}

export interface CombinationStep {
  a: number;
  b: number;
  outcome: 'fusion' | 'equip' | 'fail_keep_first' | 'fail_keep_second';
  resultId: number;
  bonusDelta: number;
  /** Everything its equip cards add up to after this step. */
  equipBonus: number;
  /** Existing penalties and any equipment reversed in this play. */
  debuffPenalty?: number;
}

export interface SlotRef {
  seat: 0 | 1;
  slot: number;
}

export type Zone = 'monsters' | 'magicTraps';

export interface ZoneRef extends SlotRef {
  zone: Zone;
}

/** A monster charges; a trap may still stop it before the clash. */
export interface AttackEvent {
  kind: 'attack';
  seat: 0 | 1;
  attackerSlot: number;
  targetSlot: number | 'direct';
}

export interface ClashEvent {
  kind: 'clash';
  seat: 0 | 1;
  attackerSlot: number;
  targetSlot: number | 'direct';
  attackerCard: number;
  defenderCard: number | null;
  attackerPower: number;
  defenderPower: number;
  /** Actual displayed values before the star, including the 0 and 9999 limits. */
  attackerBase: number;
  defenderBase: number;
  defenderMode: BattleMode | null;
  /** Guardian Star that granted +500 in this battle, if any. */
  attackerStar: string | null;
  defenderStar: string | null;
  destroyed: 'attacker' | 'defender' | 'both' | 'none';
}

/** Facts the client needs to animate one step. They never carry hidden card ids. */
export type DuelEvent =
  | { kind: 'turn'; seat: 0 | 1 }
  | { kind: 'timeout'; seat: 0 | 1 }
  | { kind: 'draw'; seat: 0 | 1; count: number }
  /** The cards that leave a hand to be played, by their place in it and in the order they were chosen. */
  | { kind: 'pick'; seat: 0 | 1; handIndices: number[] }
  | { kind: 'combine'; seat: 0 | 1; steps: CombinationStep[] }
  | { kind: 'summon'; seat: 0 | 1; slot: number }
  | { kind: 'set'; seat: 0 | 1; slot: number }
  | { kind: 'position'; seat: 0 | 1; slot: number }
  | { kind: 'star'; seat: 0 | 1; slot: number }
  | { kind: 'spell'; seat: 0 | 1; cardId: number }
  | { kind: 'trap'; seat: 0 | 1; slot: number; cardId: number }
  | AttackEvent
  | { kind: 'fizzle'; seat: 0 | 1 }
  | { kind: 'terrain'; terrain: Terrain }
  | { kind: 'reveal'; targets: SlotRef[] }
  | { kind: 'stats'; targets: SlotRef[]; delta: number }
  | { kind: 'destroy'; targets: ZoneRef[] }
  | { kind: 'seal'; seat: 0 | 1; turns: number }
  | ClashEvent
  | { kind: 'lp'; seat: 0 | 1; delta: number }
  | { kind: 'end' };

/** An event plus the full state right after it happened. */
export interface StateBeat {
  event: DuelEvent;
  state: GameState;
}

/** The same beat, already filtered for one viewer. */
export interface ViewBeat {
  event: DuelEvent;
  view: PlayerView;
}

export interface SanitizedMonsterSlot {
  uid: string;
  cardId: number | null;
  mode: BattleMode;
  faceUp: boolean;
  guardianStar: string | null;
  starOpen: boolean;
  equipBonus: number;
  debuffPenalty: number;
  attackedThisTurn: boolean;
}

export interface SanitizedMagicTrapSlot {
  uid: string;
  cardId: number | null;
  faceUp: boolean;
}

export interface SanitizedPlayerView {
  name: string;
  deckId: string;
  lp: number;
  deckCount: number;
  handCount: number;
  hand: number[] | null;
  /** Which cards of the hand are monsters: the one hint each player gets about the other's hand. */
  handMonsters: boolean[];
  monsters: (SanitizedMonsterSlot | null)[];
  magicTraps: (SanitizedMagicTrapSlot | null)[];
  graveyardCount: number;
  remainingTurnsNoAttack: number;
  isAi: boolean;
}

export interface PlayerView {
  gameId: string;
  roomCode: string;
  status: GameStatus;
  mode: GameMode;
  yourSeat: 0 | 1;
  turnNumber: number;
  activeSeat: 0 | 1;
  phase: TurnPhase;
  playedThisTurn: boolean;
  terrain: Terrain;
  players: [SanitizedPlayerView, SanitizedPlayerView];
  winnerSeat: 0 | 1 | null;
  winReason: WinReason | null;
  /** Milliseconds left in the turn when the view was sent (immune to client clock skew). */
  turnMsLeft: number | null;
  connected: [boolean, boolean];
  rematchVotes: [boolean, boolean];
}

/** What the lobby needs to show a deck; its name comes from the language catalog. */
export interface DeckSummary {
  id: string;
  color: string;
  coverCardId: number;
  /** Who plays this deck when it belongs to the machine. */
  rivalName: string;
}

export interface DeckDefinition extends DeckSummary {
  cards: number[];
  /** Cards only the machine holds when it plays this deck, instead of its weakest monsters. The first one comes early. */
  bosses: number[];
}

export interface PlayPayload {
  handIndices: number[];
  targetSlot?: number | null;
  /** Magic/Trap zone for cards that are set; an occupied one is replaced. */
  mtSlot?: number | null;
  mode: BattleMode;
  guardianStar?: string;
  faceUp?: boolean;
}
