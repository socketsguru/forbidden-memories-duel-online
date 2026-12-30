import { DurableObject } from 'cloudflare:workers';
import type { ClientMessage, RoomErrorCode, ServerMessage } from '../../../shared/protocol';
import { TURN_DURATION_MS, TURN_GRACE_MS, animationMs } from '../../../shared/pacing';
import type { GameMode, GameState, PlayerView, StateBeat } from '../../../shared/types';
import { chooseAiAttack, chooseAiPlay, chooseAiToggle, chooseForcedPlay } from '../engine/ai';
import { type Visitors, recordDuelEnd, recordDuelStart } from '../metrics';
import {
  activateSetSpell,
  announceTimeout,
  chooseGuardianStar,
  attack,
  createGame,
  drainBeats,
  endTurn,
  forfeit,
  playFromHand,
  sanitizeForPlayer,
  toggleMonsterPosition,
} from '../engine/rules';

type Seat = 0 | 1;

const RECONNECT_GRACE_MS = 30_000;
const AI_STEP_DELAY_MS = 700;
const FINISHED_ROOM_TTL_MS = 60 * 60_000;
const IDLE_ROOM_TTL_MS = 24 * 60 * 60_000;

interface SeatConfig {
  id: string;
  token: string;
  name: string;
  deckId: string;
  /** Anonymous id for the usage metrics; null when this player is not counted. */
  visitor: string | null;
}

export interface RoomInitConfig {
  roomCode: string;
  mode: GameMode;
  player0: SeatConfig;
  player1?: SeatConfig;
}

interface StoredRoom {
  roomCode: string;
  tokens: [string, string | null];
  state: GameState;
  turnStartedAt: number;
  /** When the clients finish showing everything sent so far; a turn's clock waits for it. */
  animationEndsAt: number;
  /** When each seat lost its last socket; null while connected. */
  awaySince: [number | null, number | null];
  rematchVotes: [boolean, boolean];
  visitors: Visitors;
  /** What the metrics already know about the duel being played. */
  recorded: { gameId: string; ended: boolean } | null;
  alarm: { kind: 'ai' | 'turn' | 'cleanup'; at: number } | null;
}

interface WsAttachment {
  seat: Seat;
}

function randomSeat(): Seat {
  return (crypto.getRandomValues(new Uint8Array(1))[0] & 1) as Seat;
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
    // Answer heartbeats without waking up the object
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(JSON.stringify({ type: 'ping' }), JSON.stringify({ type: 'pong' }))
    );
  }

  private loadRoom(): StoredRoom | null {
    if (this.room) return this.room;
    const rows = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv WHERE k = ?', 'room')
      .toArray();
    if (rows.length > 0) {
      const stored = JSON.parse(rows[0].v) as StoredRoom;
      // Rooms saved by an older version cannot be resumed
      if (stored.awaySince && stored.state.gameId) {
        this.room = { ...stored, visitors: stored.visitors ?? [null, null], recorded: stored.recorded ?? null };
      }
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

  async initRoom(config: RoomInitConfig): Promise<{ ok: boolean }> {
    if (this.loadRoom()) return { ok: false };
    const state = createGame({
      mode: config.mode,
      firstSeat: config.mode === 'pvp' ? randomSeat() : 0,
      player0: config.player0,
      player1: config.player1,
    });
    await this.commit({
      roomCode: config.roomCode,
      tokens: [config.player0.token, config.player1?.token ?? null],
      state,
      turnStartedAt: Date.now(),
      animationEndsAt: 0,
      awaySince: [null, null],
      rematchVotes: [false, false],
      visitors: [config.player0.visitor, config.player1?.visitor ?? null],
      recorded: null,
      alarm: null,
    });
    return { ok: true };
  }

  /** Who challenges, or why nobody can join any more. */
  invitation(): { host: string } | { error: RoomErrorCode } {
    const room = this.loadRoom();
    if (!room) return { error: 'room_not_found' };
    if (room.state.mode !== 'pvp' || room.tokens[1] !== null) return { error: 'room_full' };
    return { host: room.state.players[0].name };
  }

  async joinSeatTwo(player1: SeatConfig): Promise<{ ok: true } | { ok: false; error: RoomErrorCode }> {
    const room = this.loadRoom();
    if (!room) return { ok: false, error: 'room_not_found' };
    if (room.state.mode !== 'pvp' || room.tokens[1] !== null) return { ok: false, error: 'room_full' };

    room.tokens[1] = player1.token;
    room.visitors[1] = player1.visitor;
    room.state = createGame({ mode: 'pvp', firstSeat: randomSeat(), player0: room.state.players[0], player1 });
    room.turnStartedAt = Date.now();
    await this.commit(room);
    return { ok: true };
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    const room = this.loadRoom();
    if (!room) {
      return new Response('Room not found', { status: 404 });
    }
    const token = new URL(request.url).searchParams.get('token');
    const seat = room.tokens.findIndex((t) => t !== null && t === token);
    if (seat === -1) {
      return new Response('Unauthorized token for this room', { status: 403 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat } as WsAttachment);

    // Against the machine nobody is waiting, so the clock stops while the player is away
    if (room.state.mode === 'ai' && room.awaySince[seat] !== null) room.turnStartedAt = Date.now();
    room.awaySince[seat] = null;
    await this.commit(room);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Persists the room, schedules whatever must happen next and tells every client about it. */
  private async commit(room: StoredRoom): Promise<void> {
    const beats = drainBeats(room.state);
    room.animationEndsAt = Math.max(Date.now(), room.animationEndsAt) + animationMs(beats);
    room.alarm = this.nextAlarm(room);
    this.recordMetrics(room);
    this.saveRoom(room);
    await this.ctx.storage.setAlarm(room.alarm.at);
    this.broadcast(room, beats);
  }

  private recordMetrics(room: StoredRoom): void {
    const { state, visitors, recorded } = room;
    if (state.status === 'waiting' || visitors.every((visitor) => visitor === null)) return;
    const duelId = `${room.roomCode}-${state.gameId}`;
    const ended = state.status === 'finished';
    if (recorded?.gameId !== state.gameId) this.ctx.waitUntil(recordDuelStart(this.env.DB, duelId, state, visitors));
    else if (ended && !recorded.ended) this.ctx.waitUntil(recordDuelEnd(this.env.DB, duelId, state));
    room.recorded = { gameId: state.gameId, ended };
  }

  private nextAlarm(room: StoredRoom): NonNullable<StoredRoom['alarm']> {
    const { state } = room;
    const now = Date.now();
    if (state.status === 'finished') return { kind: 'cleanup', at: now + FINISHED_ROOM_TTL_MS };
    if (state.status === 'active' && state.players[state.activeSeat].isAi) {
      return { kind: 'ai', at: now + AI_STEP_DELAY_MS };
    }
    if (state.status === 'active' && (state.mode === 'pvp' || room.awaySince[state.activeSeat] === null)) {
      return { kind: 'turn', at: this.turnDeadline(room) + TURN_GRACE_MS };
    }
    return { kind: 'cleanup', at: now + IDLE_ROOM_TTL_MS };
  }

  /** One clock per turn: acting does not extend it, and leaving shortens it. */
  private turnDeadline(room: StoredRoom): number {
    const limit = room.turnStartedAt + TURN_DURATION_MS;
    const away = room.awaySince[room.state.activeSeat];
    return away === null ? limit : Math.min(limit, Math.max(room.turnStartedAt, away) + RECONNECT_GRACE_MS);
  }

  private openSockets(seat?: Seat, except?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => {
      if (ws === except || ws.readyState !== WebSocket.OPEN) return false;
      return seat === undefined || (ws.deserializeAttachment() as WsAttachment).seat === seat;
    });
  }

  private viewFor(room: StoredRoom, seat: Seat, state = room.state): PlayerView {
    return sanitizeForPlayer(state, seat, {
      roomCode: room.roomCode,
      connected: [room.awaySince[0] === null, room.awaySince[1] === null],
      rematchVotes: room.rematchVotes,
      turnMsLeft: room.alarm?.kind === 'turn' ? Math.max(0, room.alarm.at - TURN_GRACE_MS - Date.now()) : null,
    });
  }

  private broadcast(room: StoredRoom, beats: StateBeat[]): void {
    for (const ws of this.openSockets()) {
      const { seat } = ws.deserializeAttachment() as WsAttachment;
      this.send(ws, {
        type: 'state',
        view: this.viewFor(room, seat),
        beats: beats.map(({ event, state }) => ({ event, view: this.viewFor(room, seat, state) })),
      });
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket already closed
    }
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = this.loadRoom();
    if (!room || typeof raw !== 'string') return;
    const { seat } = ws.deserializeAttachment() as WsAttachment;

    // Work on a copy: a rejected action must leave the room untouched
    const draft = structuredClone(room);
    try {
      this.applyMessage(draft, seat, JSON.parse(raw) as ClientMessage);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Action rejected';
      // The screen never offers a move the rules refuse, so every rejection deserves a look in the logs
      console.warn('Action rejected', { message, action: raw.slice(0, 200), seat, turn: room.state.turnNumber });
      this.send(ws, { type: 'error', message });
      return;
    }
    await this.commit(draft);
  }

  private applyMessage(room: StoredRoom, seat: Seat, msg: ClientMessage): void {
    const { state } = room;
    switch (msg.type) {
      case 'play':
        playFromHand(state, seat, msg);
        break;
      case 'activate_set':
        activateSetSpell(state, seat, msg.mtSlot, msg);
        break;
      case 'toggle_position':
        toggleMonsterPosition(state, seat, msg.slot);
        break;
      case 'choose_star':
        chooseGuardianStar(state, seat, msg.slot, msg.star);
        break;
      case 'attack':
        attack(state, seat, msg.attackerSlot, msg.targetSlot);
        break;
      case 'end_turn':
        this.passTurn(room, seat);
        break;
      case 'surrender':
        forfeit(state, seat, 'surrender');
        break;
      case 'rematch':
        this.voteRematch(room, seat);
        break;
      default:
        throw new Error('Unknown command');
    }
  }

  private passTurn(room: StoredRoom, seat: Seat): void {
    endTurn(room.state, seat);
    room.turnStartedAt = Math.max(Date.now(), room.animationEndsAt);
  }

  /** The rematch starts once both players want it; whoever lost goes first. */
  private voteRematch(room: StoredRoom, seat: Seat): void {
    const { state } = room;
    if (state.status !== 'finished') throw new Error('The duel is still running');
    room.rematchVotes[seat] = true;
    if (state.mode === 'pvp' && !(room.rematchVotes[0] && room.rematchVotes[1])) return;

    room.state = createGame({
      mode: state.mode,
      firstSeat: state.winnerSeat === 0 ? 1 : 0,
      player0: state.players[0],
      player1: state.players[1],
    });
    room.rematchVotes = [false, false];
    room.turnStartedAt = Date.now();
  }

  async alarm(): Promise<void> {
    const room = this.loadRoom();
    if (!room?.alarm) {
      this.ctx.storage.sql.exec('DELETE FROM kv');
      return;
    }

    if (room.alarm.kind === 'cleanup') {
      // Idle rooms stay alive while somebody is still looking at them
      if (this.openSockets().length > 0) {
        await this.commit(room);
        return;
      }
      this.ctx.storage.sql.exec('DELETE FROM kv');
      this.room = null;
      return;
    }

    if (room.alarm.kind === 'ai') {
      this.playAiStep(room);
    } else {
      const seat = room.state.activeSeat;
      if (this.openSockets(seat).length === 0) forfeit(room.state, seat, 'disconnect');
      else {
        announceTimeout(room.state, seat);
        this.expireTurn(room, seat);
      }
    }
    await this.commit(room);
  }

  /** Performs a single AI action per alarm, so every step reaches the client on its own. */
  private playAiStep(room: StoredRoom): void {
    const { state } = room;
    const seat = state.activeSeat;
    try {
      if (!state.playedThisTurn) {
        playFromHand(state, seat, chooseAiPlay(state, seat));
        return;
      }
      const toggleSlot = chooseAiToggle(state, seat);
      if (toggleSlot !== null) {
        toggleMonsterPosition(state, seat, toggleSlot);
        return;
      }
      const decision = chooseAiAttack(state, seat);
      if (decision) {
        attack(state, seat, decision.attackerSlot, decision.targetSlot);
        return;
      }
    } catch (err) {
      // A bad AI decision must never freeze the duel
      console.error('AI step failed, ending its turn', err);
    }
    this.expireTurn(room, seat);
  }

  /** Ends a turn from the outside, playing the mandatory card if its owner never did. */
  private expireTurn(room: StoredRoom, seat: Seat): void {
    const { state } = room;
    if (!state.playedThisTurn) playFromHand(state, seat, chooseForcedPlay(state, seat));
    if (state.status === 'active') this.passTurn(room, seat);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleDeparture(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleDeparture(ws);
  }

  private async handleDeparture(ws: WebSocket): Promise<void> {
    const room = this.loadRoom();
    if (!room) return;
    const { seat } = ws.deserializeAttachment() as WsAttachment;
    if (this.openSockets(seat, ws).length > 0) return;
    room.awaySince[seat] = Date.now();
    await this.commit(room);
  }
}
