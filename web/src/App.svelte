<script lang="ts">
  import { getDeckSummaries } from '@shared/decks';
  import type {
    ClientMessage,
    CreateRoomResponse,
    JoinRoomResponse,
    ServerMessage,
  } from '@shared/protocol';
  import type { AiDifficulty, DeckSummary, PlayerView } from '@shared/types';
  import DuelArena from './components/DuelArena.svelte';
  import Lobby from './components/Lobby.svelte';

  const decks: DeckSummary[] = getDeckSummaries();

  let screen = $state<'lobby' | 'duel'>('lobby');
  let view = $state<PlayerView | null>(null);
  let shareUrl = $state('');
  let roomSocket: WebSocket | null = null;
  let queueSocket: WebSocket | null = null;
  let queueWaiting = $state(false);
  let queueCount = $state(0);
  let errorMsg = $state('');
  let toastError = $state('');
  let busy = $state(false);

  // Deep-link /room/DUEL-XXXX support
  const initialRoomMatch =
    typeof window !== 'undefined'
      ? window.location.pathname.match(/^\/room\/(DUEL-[A-Z0-9]{4})$/i)
      : null;
  let pendingRoomCode = $state<string | null>(initialRoomMatch ? initialRoomMatch[1].toUpperCase() : null);

  function wsBase(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }

  function showToast(msg: string) {
    toastError = msg;
    setTimeout(() => {
      if (toastError === msg) toastError = '';
    }, 3200);
  }

  function connectRoom(roomCode: string, token: string) {
    roomSocket?.close();
    shareUrl = `${window.location.origin}/room/${roomCode}`;
    const ws = new WebSocket(`${wsBase()}/ws/room/${roomCode}?token=${encodeURIComponent(token)}`);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as ServerMessage;
        if (msg.type === 'state') {
          view = msg.view;
          screen = 'duel';
          pendingRoomCode = null;
          if (window.location.pathname !== `/room/${roomCode}`) {
            window.history.replaceState({}, '', `/room/${roomCode}`);
          }
        } else if (msg.type === 'error') {
          showToast(msg.message);
        }
      } catch {
        // Ignore malformed
      }
    };
    ws.onclose = () => {
      if (roomSocket === ws) roomSocket = null;
    };
    roomSocket = ws;
  }

  function sendMsg(msg: ClientMessage) {
    if (roomSocket && roomSocket.readyState === WebSocket.OPEN) {
      roomSocket.send(JSON.stringify(msg));
    }
  }

  async function handlePlayAi(name: string, deckId: string, difficulty: AiDifficulty) {
    errorMsg = '';
    busy = true;
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'ai', name, deckId, aiDifficulty: difficulty }),
      });
      const data = (await res.json()) as CreateRoomResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'No se pudo crear la sala');
      connectRoom(data.roomCode, data.playerToken);
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : 'Error de conexión';
    } finally {
      busy = false;
    }
  }

  async function handleCreatePrivate(name: string, deckId: string) {
    errorMsg = '';
    busy = true;
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'pvp', name, deckId }),
      });
      const data = (await res.json()) as CreateRoomResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'No se pudo crear la sala');
      connectRoom(data.roomCode, data.playerToken);
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : 'Error de conexión';
    } finally {
      busy = false;
    }
  }

  async function handleJoinPrivate(roomCode: string, name: string, deckId: string) {
    errorMsg = '';
    busy = true;
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, deckId }),
      });
      const data = (await res.json()) as JoinRoomResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'No se pudo unir a la sala');
      connectRoom(data.roomCode, data.playerToken);
    } catch (e) {
      errorMsg = e instanceof Error ? e.message : 'Error al unirse';
    } finally {
      busy = false;
    }
  }

  function handleToggleQueue(name: string, deckId: string) {
    errorMsg = '';
    if (queueSocket) {
      queueSocket.close();
      queueSocket = null;
      queueWaiting = false;
      queueCount = 0;
      return;
    }
    queueWaiting = true;
    const ws = new WebSocket(
      `${wsBase()}/ws/matchmaking?name=${encodeURIComponent(name)}&deckId=${encodeURIComponent(deckId)}`
    );
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as ServerMessage;
        if (msg.type === 'queue_status') {
          queueCount = msg.waiting;
        } else if (msg.type === 'matched') {
          queueWaiting = false;
          queueSocket = null;
          connectRoom(msg.roomCode, msg.playerToken);
        }
      } catch {
        // Ignore
      }
    };
    ws.onclose = () => {
      if (queueSocket === ws) {
        queueSocket = null;
        queueWaiting = false;
      }
    };
    queueSocket = ws;
  }

  function handleLeave() {
    roomSocket?.close();
    roomSocket = null;
    view = null;
    screen = 'lobby';
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
  }
</script>

{#if screen === 'duel' && view}
  <DuelArena
    {view}
    {shareUrl}
    {toastError}
    onSend={sendMsg}
    onLeave={handleLeave}
  />
{:else}
  <Lobby
    {decks}
    {pendingRoomCode}
    {queueWaiting}
    {queueCount}
    {errorMsg}
    {busy}
    onPlayAi={handlePlayAi}
    onCreatePrivate={handleCreatePrivate}
    onJoinPrivate={handleJoinPrivate}
    onToggleQueue={handleToggleQueue}
  />
{/if}
