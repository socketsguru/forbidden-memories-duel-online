import { getCardCount } from '../../shared/catalog';
import { DECK_BY_ID, getDeckSummaries } from '../../shared/decks';
import type {
  CreateRoomRequest,
  CreateRoomResponse,
  InvitationResponse,
  JoinRoomRequest,
  JoinRoomResponse,
  RoomErrorCode,
  VisitRequest,
} from '../../shared/protocol';
import { serveAdmin } from './admin/access';
import { DuelRoom } from './durable/duel-room';
import { Matchmaker } from './durable/matchmaker';
import { cleanVisitor, recordVisit } from './metrics';
import { generateToken, openRoom } from './rooms';

export { DuelRoom, Matchmaker };

const ART_ORIGIN = 'https://images.ygoprodeck.com/images';
const ART_TTL_SECONDS = 60 * 60 * 24 * 30;

function pickRandomAiDeck(playerDeckId: string): string {
  const ids = Array.from(DECK_BY_ID.keys()).filter((id) => id !== playerDeckId);
  const arr = crypto.getRandomValues(new Uint32Array(1));
  return ids[arr[0] % ids.length] ?? 'insects';
}

function cleanName(raw: unknown): string {
  return (typeof raw === 'string' ? raw : '').trim().slice(0, 24) || 'Duelista';
}

function cleanDeck(raw: unknown): string {
  return typeof raw === 'string' && DECK_BY_ID.has(raw) ? raw : 'dragons';
}

function errorResponse(error: RoomErrorCode, status: number): Response {
  return Response.json({ error }, { status });
}

async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/** Serves card art from the edge cache; the art provider asks sites not to hotlink its images. */
async function serveCardArt(size: string, file: string): Promise<Response> {
  const folder = size === 'small' ? 'cards_small' : 'cards';
  const upstream = await fetch(`${ART_ORIGIN}/${folder}/${file}`, {
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ART_TTL_SECONDS, '400-599': 0 } },
  });
  if (!upstream.ok) return new Response('Art not found', { status: 404 });
  return new Response(upstream.body, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': `public, max-age=${ART_TTL_SECONDS}, immutable` },
  });
}

async function createRoom(request: Request, env: Env, origin: string): Promise<Response> {
  const body = await readJson<CreateRoomRequest>(request);
  if (!body) return errorResponse('bad_request', 400);

  const mode = body.mode === 'pvp' ? 'pvp' : 'ai';
  const deckId = cleanDeck(body.deckId);
  const aiDeckId = DECK_BY_ID.has(body.rivalDeckId ?? '') ? body.rivalDeckId! : pickRandomAiDeck(deckId);
  const playerToken = generateToken();
  const roomCode = await openRoom(env, {
    mode,
    player0: { id: crypto.randomUUID(), token: playerToken, name: cleanName(body.name), deckId, visitor: cleanVisitor(body.visitor) },
    player1:
      mode === 'ai'
        ? {
            id: 'ai-bot',
            token: generateToken(),
            name: DECK_BY_ID.get(aiDeckId)?.rivalName ?? 'Robot',
            deckId: aiDeckId,
            visitor: null,
          }
        : undefined,
  });
  if (!roomCode) return errorResponse('server_busy', 503);

  const res: CreateRoomResponse = {
    roomCode,
    playerToken,
    seat: 0,
    shareUrl: `${origin}/room/${roomCode}`,
    mode,
  };
  return Response.json(res, { status: 201 });
}

async function showInvitation(env: Env, roomCode: string): Promise<Response> {
  const result = await env.DUEL_ROOM.getByName(roomCode).invitation();
  if ('error' in result) return errorResponse(result.error, result.error === 'room_not_found' ? 404 : 409);
  return Response.json(result satisfies InvitationResponse);
}

async function joinRoom(request: Request, env: Env, roomCode: string): Promise<Response> {
  const body = await readJson<JoinRoomRequest>(request);
  if (!body) return errorResponse('bad_request', 400);

  const token = generateToken();
  const result = await env.DUEL_ROOM.getByName(roomCode).joinSeatTwo({
    id: crypto.randomUUID(),
    token,
    name: cleanName(body.name),
    deckId: cleanDeck(body.deckId),
    visitor: cleanVisitor(body.visitor),
  });
  if (!result.ok) return errorResponse(result.error, result.error === 'room_not_found' ? 404 : 409);
  const res: JoinRoomResponse = { roomCode, playerToken: token, seat: 1 };
  return Response.json(res);
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/health') {
      return Response.json({ ok: true, cards: getCardCount(), mod: 'mod15-beta' });
    }

    if (pathname === '/api/decks' && request.method === 'GET') {
      return Response.json({ decks: getDeckSummaries() });
    }

    if (pathname === '/admin') return serveAdmin(request, env);

    if (pathname === '/api/visit' && request.method === 'POST') {
      const body = await readJson<VisitRequest>(request);
      const visitor = cleanVisitor(body?.visitor);
      if (visitor) ctx.waitUntil(recordVisit(env.DB, visitor, body?.mobile === true));
      return new Response(null, { status: 204 });
    }

    if (pathname === '/api/rooms' && request.method === 'POST') {
      return createRoom(request, env, url.origin);
    }

    const roomMatch = pathname.match(/^\/api\/rooms\/(DUEL-[A-Z0-9]{4})$/i);
    if (roomMatch && request.method === 'GET') {
      return showInvitation(env, roomMatch[1].toUpperCase());
    }

    const joinMatch = pathname.match(/^\/api\/rooms\/(DUEL-[A-Z0-9]{4})\/join$/i);
    if (joinMatch && request.method === 'POST') {
      return joinRoom(request, env, joinMatch[1].toUpperCase());
    }

    const artMatch = pathname.match(/^\/art\/(small|large)\/(\d+\.jpg)$/);
    if (artMatch) {
      return serveCardArt(artMatch[1], artMatch[2]);
    }

    const roomWsMatch = pathname.match(/^\/ws\/room\/(DUEL-[A-Z0-9]{4})$/i);
    if (roomWsMatch) {
      return env.DUEL_ROOM.getByName(roomWsMatch[1].toUpperCase()).fetch(request);
    }

    if (pathname === '/ws/matchmaking') {
      url.searchParams.set('name', cleanName(url.searchParams.get('name')));
      url.searchParams.set('deckId', cleanDeck(url.searchParams.get('deckId')));
      return env.MATCHMAKER.getByName('global-queue').fetch(new Request(url, request));
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
