import type { BattleMode, GameMode, PlayerView, ViewBeat } from './types';

export type ClientMessage =
  | { type: 'ping' }
  | {
      type: 'play';
      handIndices: number[];
      targetSlot?: number | null;
      mtSlot?: number | null;
      mode: BattleMode;
      guardianStar?: string;
      faceUp?: boolean;
    }
  | {
      type: 'activate_set';
      mtSlot: number;
      /** Monster that receives an equip card; the strongest that can use it by default. */
      targetSlot?: number;
      mode?: BattleMode;
      guardianStar?: string;
    }
  | {
      type: 'toggle_position';
      slot: number;
    }
  | {
      type: 'choose_star';
      slot: number;
      star: string;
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
  | { type: 'state'; view: PlayerView; beats: ViewBeat[] }
  | { type: 'error'; message: string }
  | { type: 'matched'; roomCode: string; playerToken: string; seat: 0 | 1 }
  | { type: 'queue_status'; waiting: number };

export type RoomErrorCode = 'bad_request' | 'room_not_found' | 'room_full' | 'server_busy';

export interface CreateRoomRequest {
  mode: GameMode;
  name: string;
  deckId: string;
  /** Deck of the machine; any other one when missing. */
  rivalDeckId?: string;
  /** Anonymous id for the usage metrics. */
  visitor?: string | null;
}

export interface CreateRoomResponse {
  roomCode: string;
  playerToken: string;
  seat: 0 | 1;
  shareUrl: string;
  mode: GameMode;
}

export interface VisitRequest {
  visitor: string;
  mobile: boolean;
}

export interface JoinRoomRequest {
  name: string;
  deckId: string;
  visitor?: string | null;
}

/** Who waits in a room, for the person they challenged. */
export interface InvitationResponse {
  host: string;
}

export interface JoinRoomResponse {
  roomCode: string;
  playerToken: string;
  seat: 0 | 1;
}
