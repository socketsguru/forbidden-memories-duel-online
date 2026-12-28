import type { RoomInitConfig } from './durable/duel-room';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CODE_ATTEMPTS = 5;

function generateRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `DUEL-${Array.from(bytes, (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('')}`;
}

export function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Opens a room under an unused code, so a new duel never overwrites a running one. */
export async function openRoom(env: Env, config: Omit<RoomInitConfig, 'roomCode'>): Promise<string | null> {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const roomCode = generateRoomCode();
    const { ok } = await env.DUEL_ROOM.getByName(roomCode).initRoom({ ...config, roomCode });
    if (ok) return roomCode;
  }
  return null;
}
