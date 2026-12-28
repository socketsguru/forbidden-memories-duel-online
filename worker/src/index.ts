import { DECK_BY_ID, getDeckSummaries } from '../../shared/decks';
import type { CreateRoomRequest, CreateRoomResponse, JoinRoomRequest, JoinRoomResponse } from '../../shared/protocol';
import { getCardCount } from './engine/catalog';
import { DuelRoom } from './durable/duel-room';
import { Matchmaker } from './durable/matchmaker';

export { DuelRoom, Matchmaker };

function generateRoomCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (const b of bytes) {
    code += alphabet[b % alphabet.length];
  }
  return `DUEL-${code}`;
}

function generateToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function pickRandomAiDeck(playerDeckId: string): string {
  const ids = Array.from(DECK_BY_ID.keys()).filter((id) => id !== playerDeckId);
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return ids[arr[0] % ids.length] ?? 'insects';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/health') {
      return Response.json({ ok: true, cards: getCardCount(), mod: 'mod15-beta' });
    }

    if (pathname === '/api/decks' && request.method === 'GET') {
      return Response.json({ decks: getDeckSummaries() });
    }

    if (pathname === '/api/rooms' && request.method === 'POST') {
      let body: CreateRoomRequest;
      try {
        body = (await request.json()) as CreateRoomRequest;
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
      const mode = body.mode === 'pvp' ? 'pvp' : 'ai';
      const deckId = DECK_BY_ID.has(body.deckId) ? body.deckId : 'dragons';
      const name = (body.name ?? 'Duelist').trim().slice(0, 24) || 'Duelist';
      const aiDifficulty = body.aiDifficulty ?? 'medium';
      const roomCode = generateRoomCode();
      const playerToken = generateToken();

      const stub = env.DUEL_ROOM.getByName(roomCode);
      await stub.initRoom({
        roomCode,
        mode,
        aiDifficulty,
        player0: { id: crypto.randomUUID(), token: playerToken, name, deckId },
        player1:
          mode === 'ai'
            ? { id: 'ai-bot', token: 'ai-internal', name: `Robot IA (${aiDifficulty})`, deckId: pickRandomAiDeck(deckId) }
            : undefined,
      });

      const res: CreateRoomResponse = {
        roomCode,
        playerToken,
        seat: 0,
        shareUrl: `${url.origin}/room/${roomCode}`,
        mode,
      };
      return Response.json(res, { status: 201 });
    }

    const joinMatch = pathname.match(/^\/api\/rooms\/(DUEL-[A-Z0-9]{4})\/join$/i);
    if (joinMatch && request.method === 'POST') {
      const roomCode = joinMatch[1].toUpperCase();
      let body: JoinRoomRequest;
      try {
        body = (await request.json()) as JoinRoomRequest;
      } catch {
        return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
      }
      const deckId = DECK_BY_ID.has(body.deckId) ? body.deckId : 'dragons';
      const name = (body.name ?? 'Duelist 2').trim().slice(0, 24) || 'Duelist 2';
      const stub = env.DUEL_ROOM.getByName(roomCode);
      const token = generateToken();
      const result = await stub.joinSeatTwo({ id: crypto.randomUUID(), token, name, deckId });
      if (!result.ok) {
        return Response.json({ error: result.error }, { status: 409 });
      }
      const res: JoinRoomResponse = { roomCode, playerToken: result.playerToken, seat: 1 };
      return Response.json(res);
    }

    const roomWsMatch = pathname.match(/^\/ws\/room\/(DUEL-[A-Z0-9]{4})$/i);
    if (roomWsMatch) {
      const roomCode = roomWsMatch[1].toUpperCase();
      const stub = env.DUEL_ROOM.getByName(roomCode);
      return stub.fetch(request);
    }

    if (pathname === '/ws/matchmaking') {
      const stub = env.MATCHMAKER.getByName('global-queue');
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
