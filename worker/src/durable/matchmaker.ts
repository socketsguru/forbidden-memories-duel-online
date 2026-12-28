import { DurableObject } from 'cloudflare:workers';
import type { ServerMessage } from '../../../shared/protocol';

interface QueueAttachment {
  id: string;
  name: string;
  deckId: string;
  joinedAt: number;
}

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

export class Matchmaker extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const url = new URL(request.url);
    const name = (url.searchParams.get('name') ?? 'Duelist').trim().slice(0, 24) || 'Duelist';
    const deckId = (url.searchParams.get('deckId') ?? 'dragons').trim();

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const attachment: QueueAttachment = {
      id: crypto.randomUUID(),
      name,
      deckId,
      joinedAt: Date.now(),
    };
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    await this.tryMatchPlayers();
    return new Response(null, { status: 101, webSocket: client });
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Closed
    }
  }

  private async tryMatchPlayers(): Promise<void> {
    const sockets = this.ctx
      .getWebSockets()
      .map((ws) => ({ ws, att: ws.deserializeAttachment() as QueueAttachment | null }))
      .filter((x): x is { ws: WebSocket; att: QueueAttachment } => x.att !== null)
      .sort((a, b) => a.att.joinedAt - b.att.joinedAt);

    if (sockets.length >= 2) {
      const p0 = sockets[0];
      const p1 = sockets[1];
      const roomCode = generateRoomCode();
      const token0 = generateToken();
      const token1 = generateToken();

      const stub = this.env.DUEL_ROOM.getByName(roomCode);
      await stub.initRoom({
        roomCode,
        mode: 'pvp',
        aiDifficulty: 'medium',
        player0: { id: p0.att.id, token: token0, name: p0.att.name, deckId: p0.att.deckId },
        player1: { id: p1.att.id, token: token1, name: p1.att.name, deckId: p1.att.deckId },
      });

      this.send(p0.ws, { type: 'matched', roomCode, playerToken: token0, seat: 0 });
      this.send(p1.ws, { type: 'matched', roomCode, playerToken: token1, seat: 1 });
      p0.ws.close(1000, 'matched');
      p1.ws.close(1000, 'matched');
    } else {
      for (const s of sockets) {
        this.send(s.ws, { type: 'queue_status', waiting: sockets.length });
      }
    }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw === 'string' && raw.includes('ping')) {
      this.send(ws, { type: 'pong' });
    }
  }

  async webSocketClose(): Promise<void> {
    const remaining = this.ctx.getWebSockets().length;
    for (const ws of this.ctx.getWebSockets()) {
      this.send(ws, { type: 'queue_status', waiting: remaining });
    }
  }
}
