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

export type AiDifficulty = 'easy' | 'medium' | 'hard';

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

export interface LogEntry {
  turn: number;
  actor: 0 | 1 | null;
  text: string;
  kind: 'info' | 'fusion' | 'battle' | 'spell' | 'trap' | 'ritual' | 'win';
}

export interface GameState {
  status: GameStatus;
  mode: GameMode;
  aiDifficulty: AiDifficulty;
  turnNumber: number;
  activeSeat: 0 | 1;
  phase: TurnPhase;
  playedThisTurn: boolean;
  terrain: Terrain;
  players: [PlayerState, PlayerState];
  winnerSeat: 0 | 1 | null;
  winReason: WinReason | null;
  log: LogEntry[];
  lastActionId: number;
}

export interface SanitizedMonsterSlot {
  uid: string;
  cardId: number | null;
  mode: BattleMode;
  faceUp: boolean;
  guardianStar: string | null;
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
  monsters: (SanitizedMonsterSlot | null)[];
  magicTraps: (SanitizedMagicTrapSlot | null)[];
  graveyardCount: number;
  remainingTurnsNoAttack: number;
  isAi: boolean;
}

export interface PlayerView {
  roomCode: string;
  status: GameStatus;
  mode: GameMode;
  aiDifficulty: AiDifficulty;
  yourSeat: 0 | 1;
  turnNumber: number;
  activeSeat: 0 | 1;
  phase: TurnPhase;
  playedThisTurn: boolean;
  terrain: Terrain;
  players: [SanitizedPlayerView, SanitizedPlayerView];
  winnerSeat: 0 | 1 | null;
  winReason: WinReason | null;
  log: LogEntry[];
  turnDeadlineMs: number | null;
  connected: [boolean, boolean];
  lastActionId: number;
}

export interface DeckDefinition {
  id: string;
  name: string;
  character: string;
  theme: string;
  description: string;
  color: string;
  cards: number[];
}

export interface DeckSummary {
  id: string;
  name: string;
  character: string;
  theme: string;
  description: string;
  color: string;
  cardCount: number;
}

export interface PlayPayload {
  handIndices: number[];
  targetSlot?: number | null;
  mode: BattleMode;
  guardianStar?: string;
  faceUp?: boolean;
}
