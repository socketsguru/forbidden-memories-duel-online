import { DurableObject } from 'cloudflare:workers';
import type { ClientMessage, ServerMessage } from '../../../shared/protocol';
import type { AiDifficulty, GameMode, GameState } from '../../../shared/types';
import { chooseAiAttack, chooseAiPlay } from '../engine/ai';
import {
  activateSetSpell,
  attack,
  createGame,
  endTurn,
  playFromHand,
  sanitizeForPlayer,
  startOpeningHands,
  surrender,
  toggleMonsterPosition,
} from '../engine/rules';

const TURN_DURATION_MS = 60_000;
const AI_STEP_DELAY_MS = 650;

export interface RoomInitConfig {
  roomCode: string;
  mode: GameMode;
  aiDifficulty: AiDifficulty;
  player0: { id: string; token: string; name: string; deckId: string };
  player1?: { id: string; token: string; name: string; deckId: string };
}

interface StoredRoom {
  roomCode: string;
  tokens: [string, string | null];
  state: GameState;
  turnDeadlineMs: number | null;
  aiPhase: 'idle' | 'play' | 'attack';
}

interface WsAttachment {
  seat: 0 | 1;
  token: string;
}

export class DuelRoom extends DurableObject<Env> {
  private room: StoredRoom | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS kv (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        )
      `);
      this.loadRoom();
    });
  }

  private loadRoom(): StoredRoom | null {
    if (this.room) return this.room;
    const rows = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv WHERE k = ?', 'room')
      .toArray();
    if (rows.length > 0) {
      this.room = JSON.parse(rows[0].v) as StoredRoom;
    }
    return this.room;
  }

  private saveRoom(room: StoredRoom): void {
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)',
      'room',
      JSON.stringify(room)
    );
    this.room = room;
  }

  async initRoom(config: RoomInitConfig): Promise<{ ok: true }> {
    const state = createGame({
      mode: config.mode,
      aiDifficulty: config.aiDifficulty,
      player0: { id: config.player0.id, name: config.player0.name, deckId: config.player0.deckId },
      player1: config.player1
        ? { id: config.player1.id, name: config.player1.name, deckId: config.player1.deckId }
        : undefined,
    });
    const turnDeadlineMs =
      state.status === 'active' && state.mode === 'pvp' ? Date.now() + TURN_DURATION_MS : null;
    const stored: StoredRoom = {
      roomCode: config.roomCode,
      tokens: [config.player0.token, config.player1?.token ?? null],
      state,
      turnDeadlineMs,
      aiPhase: 'idle',
    };
    this.saveRoom(stored);
    if (turnDeadlineMs) {
      await this.ctx.storage.setAlarm(turnDeadlineMs);
    }
    return { ok: true };
  }

  async joinSeatTwo(player1: { id: string; token: string; name: string; deckId: string }): Promise<
    { ok: true; seat: 1; playerToken: string } | { ok: false; error: string }
  > {
    const room = this.loadRoom();
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.state.mode !== 'pvp') return { ok: false, error: 'Cannot join an AI room' };
    if (room.tokens[1] !== null) return { ok: false, error: 'Room is already full' };

    room.tokens[1] = player1.token;
    room.state.players[1].id = player1.id;
    room.state.players[1].name = player1.name.trim() || 'Duelist 2';
    room.state.players[1].deckId = player1.deckId;

    const fresh = createGame({
      mode: 'pvp',
      player0: {
        id: room.state.players[0].id,
        name: room.state.players[0].name,
        deckId: room.state.players[0].deckId,
      },
      player1: {
        id: room.state.players[1].id,
        name: room.state.players[1].name,
        deckId: room.state.players[1].deckId,
      },
    });
    room.state = fresh;
    room.turnDeadlineMs = Date.now() + TURN_DURATION_MS;
    this.saveRoom(room);
    await this.ctx.storage.setAlarm(room.turnDeadlineMs);
    this.broadcastState();
    return { ok: true, seat: 1, playerToken: player1.token };
  }

  async getSummary(): Promise<{ exists: boolean; status?: string; mode?: string; full?: boolean }> {
    const room = this.loadRoom();
    if (!room) return { exists: false };
    return {
      exists: true,
      status: room.state.status,
      mode: room.state.mode,
      full: room.tokens[1] !== null || room.state.mode === 'ai',
    };
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const room = this.loadRoom();
    if (!room) {
      return new Response('Room not found', { status: 404 });
    }
    const url = new URL(request.url);
    const token = url.searchParams.get('token') ?? '';
    const seat: 0 | 1 | -1 = token && room.tokens[0] === token ? 0 : token && room.tokens[1] === token ? 1 : -1;
    if (seat === -1) {
      return new Response('Unauthorized token for this room', { status: 403 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const attachment: WsAttachment = { seat, token };
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);

    // Send initial state immediately
    this.sendToSocket(server, {
      type: 'state',
      view: sanitizeForPlayer(
        room.state,
        room.roomCode,
        seat,
        this.getConnectedFlags(room),
        room.turnDeadlineMs
      ),
    });
    // Notify the other player that opponent connected
    this.broadcastState();

    return new Response(null, { status: 101, webSocket: client });
  }

  private getConnectedFlags(room: StoredRoom): [boolean, boolean] {
    const flags: [boolean, boolean] = [false, room.state.mode === 'ai'];
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (att) flags[att.seat] = true;
    }
    return flags;
  }

  private sendToSocket(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket already closed
    }
  }

  private broadcastState(): void {
    const room = this.loadRoom();
    if (!room) return;
    const connected = this.getConnectedFlags(room);
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att) continue;
      this.sendToSocket(ws, {
        type: 'state',
        view: sanitizeForPlayer(room.state, room.roomCode, att.seat, connected, room.turnDeadlineMs),
      });
    }
  }

  private async scheduleNextAlarm(room: StoredRoom): Promise<void> {
    if (room.state.status !== 'active') {
      room.turnDeadlineMs = null;
      room.aiPhase = 'idle';
      this.saveRoom(room);
      await this.ctx.storage.deleteAlarm();
      return;
    }
    if (room.state.mode === 'ai' && room.state.activeSeat === 1) {
      room.turnDeadlineMs = null;
      if (room.aiPhase === 'idle') room.aiPhase = 'play';
      this.saveRoom(room);
      await this.ctx.storage.setAlarm(Date.now() + AI_STEP_DELAY_MS);
    } else if (room.state.mode === 'pvp') {
      room.turnDeadlineMs = Date.now() + TURN_DURATION_MS;
      room.aiPhase = 'idle';
      this.saveRoom(room);
      await this.ctx.storage.setAlarm(room.turnDeadlineMs);
    } else {
      room.turnDeadlineMs = null;
      room.aiPhase = 'idle';
      this.saveRoom(room);
      await this.ctx.storage.deleteAlarm();
    }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = this.loadRoom();
    if (!room) return;
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att) return;

    let msg: ClientMessage;
    try {
      const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
      msg = JSON.parse(text) as ClientMessage;
    } catch {
      this.sendToSocket(ws, { type: 'error', message: 'Invalid JSON payload' });
      return;
    }

    if (msg.type === 'ping') {
      this.sendToSocket(ws, { type: 'pong' });
      return;
    }

    try {
      switch (msg.type) {
        case 'play':
          playFromHand(room.state, att.seat, {
            handIndices: msg.handIndices,
            targetSlot: msg.targetSlot,
            mode: msg.mode,
            guardianStar: msg.guardianStar,
            faceUp: msg.faceUp,
          });
          break;
        case 'activate_set':
          activateSetSpell(room.state, att.seat, msg.mtSlot, {
            mode: msg.mode,
            guardianStar: msg.guardianStar,
          });
          break;
        case 'toggle_position':
          toggleMonsterPosition(room.state, att.seat, msg.slot);
          break;
        case 'attack':
          attack(room.state, att.seat, msg.attackerSlot, msg.targetSlot);
          break;
        case 'end_turn':
          endTurn(room.state, att.seat);
          break;
        case 'surrender':
          surrender(room.state, att.seat);
          break;
        case 'rematch': {
          const fresh = createGame({
            mode: room.state.mode,
            aiDifficulty: room.state.aiDifficulty,
            player0: {
              id: room.state.players[0].id,
              name: room.state.players[0].name,
              deckId: room.state.players[0].deckId,
            },
            player1: {
              id: room.state.players[1].id,
              name: room.state.players[1].name,
              deckId: room.state.players[1].deckId,
            },
          });
          room.state = fresh;
          if (room.state.status === 'waiting') startOpeningHands(room.state);
          break;
        }
        default:
          throw new Error('Unknown command');
      }
      this.saveRoom(room);
      await this.scheduleNextAlarm(room);
      this.broadcastState();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Action rejected';
      this.sendToSocket(ws, { type: 'error', message });
    }
  }

  async alarm(): Promise<void> {
    const room = this.loadRoom();
    if (!room || room.state.status !== 'active') return;

    if (room.state.mode === 'ai' && room.state.activeSeat === 1) {
      if (room.aiPhase === 'play' && !room.state.playedThisTurn) {
        const play = chooseAiPlay(room.state, 1);
        playFromHand(room.state, 1, play);
        room.aiPhase = 'attack';
        this.saveRoom(room);
        this.broadcastState();
        if (room.state.status === 'active') {
          await this.ctx.storage.setAlarm(Date.now() + AI_STEP_DELAY_MS);
        }
        return;
      }
      const atk = chooseAiAttack(room.state, 1);
      if (atk) {
        attack(room.state, 1, atk.attackerSlot, atk.targetSlot);
        this.saveRoom(room);
        this.broadcastState();
        if (room.state.status === 'active') {
          await this.ctx.storage.setAlarm(Date.now() + AI_STEP_DELAY_MS);
        }
        return;
      }
      if (room.state.status === 'active') {
        endTurn(room.state, 1);
        room.aiPhase = 'idle';
        this.saveRoom(room);
        this.broadcastState();
      }
      return;
    }

    // PvP turn timeout
    if (room.state.mode === 'pvp' && room.turnDeadlineMs && Date.now() >= room.turnDeadlineMs - 500) {
      endTurn(room.state, room.state.activeSeat);
      await this.scheduleNextAlarm(room);
      this.broadcastState();
    }
  }

  async webSocketClose(): Promise<void> {
    this.broadcastState();
  }
}
