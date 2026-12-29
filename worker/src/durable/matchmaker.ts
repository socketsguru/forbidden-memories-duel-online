import { DurableObject } from 'cloudflare:workers';
import type { ServerMessage } from '../../../shared/protocol';
import { cleanVisitor } from '../metrics';
import { generateToken, openRoom } from '../rooms';

interface QueueAttachment {
  id: string;
  name: string;
  deckId: string;
  visitor: string | null;
  joinedAt: number;
  matched?: boolean;
}

export class Matchmaker extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const url = new URL(request.url);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const attachment: QueueAttachment = {
      id: crypto.randomUUID(),
      name: url.searchParams.get('name') ?? '',
      deckId: url.searchParams.get('deckId') ?? '',
      visitor: cleanVisitor(url.searchParams.get('visitor')),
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

  private waitingPlayers(except?: WebSocket): { ws: WebSocket; att: QueueAttachment }[] {
    return this.ctx
      .getWebSockets()
      .filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, att: ws.deserializeAttachment() as QueueAttachment }))
      .filter(({ att }) => !att.matched)
      .sort((a, b) => a.att.joinedAt - b.att.joinedAt);
  }

  private notifyQueue(except?: WebSocket): void {
    const waiting = this.waitingPlayers(except);
    for (const { ws } of waiting) {
      this.send(ws, { type: 'queue_status', waiting: waiting.length });
    }
  }

  private async tryMatchPlayers(): Promise<void> {
    const pair = this.waitingPlayers().slice(0, 2);
    if (pair.length < 2) {
      this.notifyQueue();
      return;
    }

    // Leave the queue before any await, so a third player cannot grab the same rival
    for (const { ws, att } of pair) {
      ws.serializeAttachment({ ...att, matched: true });
    }
    const [p0, p1] = pair.map(({ ws, att }) => ({ ws, seat: { ...att, token: generateToken() } }));
    const roomCode = await openRoom(this.env, {
      mode: 'pvp',
      aiDifficulty: 'medium',
      player0: p0.seat,
      player1: p1.seat,
    });
    if (roomCode) {
      this.send(p0.ws, { type: 'matched', roomCode, playerToken: p0.seat.token, seat: 0 });
      this.send(p1.ws, { type: 'matched', roomCode, playerToken: p1.seat.token, seat: 1 });
    }
    p0.ws.close(1000, 'matched');
    p1.ws.close(1000, 'matched');
  }

  async webSocketMessage(): Promise<void> {
    // The queue is server-driven; clients have nothing to say
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    this.notifyQueue(ws);
  }
}
