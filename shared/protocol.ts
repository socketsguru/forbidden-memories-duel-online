import type { AiDifficulty, BattleMode, GameMode, PlayerView } from './types';

export type ClientMessage =
  | { type: 'ping' }
  | {
      type: 'play';
      handIndices: number[];
      targetSlot?: number | null;
      mode: BattleMode;
      guardianStar?: string;
      faceUp?: boolean;
    }
  | {
      type: 'activate_set';
      mtSlot: number;
      mode?: BattleMode;
      guardianStar?: string;
    }
  | {
      type: 'toggle_position';
      slot: number;
    }
  | {
      type: 'attack';
      attackerSlot: number;
      targetSlot: number | 'direct';
    }
  | { type: 'end_turn' }
  | { type: 'surrender' }
  | { type: 'rematch' };

export type ServerMessage =
  | { type: 'pong' }
  | { type: 'state'; view: PlayerView }
  | { type: 'error'; message: string }
  | { type: 'matched'; roomCode: string; playerToken: string; seat: 0 | 1 }
  | { type: 'queue_status'; waiting: number };

export interface CreateRoomRequest {
  mode: GameMode;
  name: string;
  deckId: string;
  aiDifficulty?: AiDifficulty;
}

export interface CreateRoomResponse {
  roomCode: string;
  playerToken: string;
  seat: 0 | 1;
  shareUrl: string;
  mode: GameMode;
}

export interface JoinRoomRequest {
  name: string;
  deckId: string;
}

export interface JoinRoomResponse {
  roomCode: string;
  playerToken: string;
  seat: 0 | 1;
}
