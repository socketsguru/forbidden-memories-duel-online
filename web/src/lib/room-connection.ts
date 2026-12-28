import type { ClientMessage, ServerMessage } from '@shared/protocol';

export type ConnectionStatus = 'online' | 'reconnecting' | 'lost';

const HEARTBEAT_MS = 20_000;
const PONG_TIMEOUT_MS = 8_000;
const MAX_RETRY_DELAY_MS = 4_000;
const MAX_RETRIES = 12;
/** A room that never answered is gone (or was never ours): give up early. */
const MAX_RETRIES_BEFORE_FIRST_OPEN = 2;

export function wsBase(): string {
  return `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;
}

/** Keeps one seat connected to its room, reconnecting by itself when the network drops. */
export class RoomConnection {
  private socket: WebSocket | null = null;
  private retries = 0;
  private everOpened = false;
  private closed = false;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pongTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly heartbeat: ReturnType<typeof setInterval>;

  constructor(
    private readonly roomCode: string,
    private readonly token: string,
    private readonly onMessage: (msg: ServerMessage) => void,
    private readonly onStatus: (status: ConnectionStatus) => void
  ) {
    this.heartbeat = setInterval(() => this.ping(), HEARTBEAT_MS);
    this.open();
  }

  send(msg: ClientMessage): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(msg));
    return true;
  }

  close(): void {
    this.closed = true;
    clearInterval(this.heartbeat);
    clearTimeout(this.retryTimer);
    clearTimeout(this.pongTimer);
    this.socket?.close();
  }

  private open(): void {
    const ws = new WebSocket(`${wsBase()}/ws/room/${this.roomCode}?token=${encodeURIComponent(this.token)}`);
    this.socket = ws;
    ws.onopen = () => {
      this.everOpened = true;
      this.retries = 0;
      this.onStatus('online');
    };
    ws.onmessage = (evt) => {
      if (this.socket !== ws || this.closed) return;
      const msg = JSON.parse(evt.data as string) as ServerMessage;
      if (msg.type === 'pong') clearTimeout(this.pongTimer);
      else this.onMessage(msg);
    };
    ws.onclose = () => {
      if (this.socket === ws) this.retry();
    };
  }

  private ping(): void {
    if (!this.send({ type: 'ping' })) return;
    clearTimeout(this.pongTimer);
    this.pongTimer = setTimeout(() => {
      // Half-open socket: the close event may never arrive, so move on without it
      const stale = this.socket;
      this.socket = null;
      stale?.close();
      this.retry();
    }, PONG_TIMEOUT_MS);
  }

  private retry(): void {
    if (this.closed) return;
    clearTimeout(this.pongTimer);
    this.retries++;
    if (this.retries > (this.everOpened ? MAX_RETRIES : MAX_RETRIES_BEFORE_FIRST_OPEN)) {
      this.close();
      this.onStatus('lost');
      return;
    }
    this.onStatus('reconnecting');
    this.retryTimer = setTimeout(() => this.open(), Math.min(300 * 2 ** this.retries, MAX_RETRY_DELAY_MS));
  }
}
