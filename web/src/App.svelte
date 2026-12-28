<script lang="ts">
  import { getDeckSummaries } from '@shared/decks';
  import type {
    ClientMessage,
    CreateRoomResponse,
    JoinRoomResponse,
    RoomErrorCode,
    ServerMessage,
  } from '@shared/protocol';
  import type { AiDifficulty, GameMode } from '@shared/types';
  import DuelArena from './components/DuelArena.svelte';
  import Lobby from './components/Lobby.svelte';
  import WaitingRoom from './components/WaitingRoom.svelte';
  import { Director } from './lib/director.svelte';
  import { t } from './lib/i18n';
  import { type ConnectionStatus, RoomConnection, wsBase } from './lib/room-connection';
  import { playSound, unlockAudio } from './lib/sound.svelte';

  const REJECTED_NOTICE_MS = 1800;

  const decks = getDeckSummaries();
  const seatKey = (roomCode: string) => `fm_seat_${roomCode}`;

  let director = $state.raw(new Director());
  let connection: RoomConnection | null = null;
  let connectionStatus = $state<ConnectionStatus>('online');
  let inRoom = $state(false);
  let awaitingServer = $state(false);
  let turnEndsAt = $state<number | null>(null);
  let rejected = $state(false);
  let rejectedTimer: ReturnType<typeof setTimeout> | undefined;

  let queueSocket: WebSocket | null = null;
  let searching = $state(false);
  let errorMsg = $state('');
  let busy = $state(false);
  let invitedTo = $state<string | null>(null);

  const view = $derived(director.view);

  // A room link either resumes our own seat (page reload) or is an invitation
  const linkedRoom = window.location.pathname.match(/^\/room\/(DUEL-[A-Z0-9]{4})$/i)?.[1].toUpperCase();
  if (linkedRoom) {
    const token = sessionStorage.getItem(seatKey(linkedRoom));
    if (token) enterRoom(linkedRoom, token);
    else invitedTo = linkedRoom;
  }

  function enterRoom(roomCode: string, token: string) {
    leaveRoom();
    sessionStorage.setItem(seatKey(roomCode), token);
    window.history.replaceState({}, '', `/room/${roomCode}`);
    invitedTo = null;
    errorMsg = '';
    inRoom = true;
    connection = new RoomConnection(roomCode, token, handleMessage, (status) => {
      connectionStatus = status;
      if (status !== 'online') awaitingServer = false;
      if (status === 'lost') {
        sessionStorage.removeItem(seatKey(roomCode));
        leaveRoom();
        errorMsg = t.connection.lost;
      }
    });
  }

  function leaveRoom() {
    connection?.close();
    connection = null;
    director.stop();
    director = new Director();
    inRoom = false;
    awaitingServer = false;
    turnEndsAt = null;
    connectionStatus = 'online';
    window.history.replaceState({}, '', '/');
  }

  function handleMessage(msg: ServerMessage) {
    if (msg.type === 'state') {
      awaitingServer = false;
      turnEndsAt = msg.view.turnMsLeft === null ? null : Date.now() + msg.view.turnMsLeft;
      director.push(msg);
    } else if (msg.type === 'error') {
      awaitingServer = false;
      console.warn('Action rejected:', msg.message);
      playSound('error');
      rejected = true;
      clearTimeout(rejectedTimer);
      rejectedTimer = setTimeout(() => (rejected = false), REJECTED_NOTICE_MS);
    }
  }

  function send(msg: ClientMessage) {
    if (connection?.send(msg)) awaitingServer = true;
  }

  function quitDuel() {
    if (view?.status === 'active') connection?.send({ type: 'surrender' });
    if (view) sessionStorage.removeItem(seatKey(view.roomCode));
    leaveRoom();
  }

  async function requestRoom(url: string, body: object) {
    errorMsg = '';
    busy = true;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as (CreateRoomResponse | JoinRoomResponse) & { error?: RoomErrorCode };
      if (data.error) {
        errorMsg = t.errors[data.error] ?? t.errors.bad_request;
        if (data.error !== 'server_busy') declineInvite();
      } else {
        enterRoom(data.roomCode, data.playerToken);
      }
    } catch {
      errorMsg = t.connection.offline;
    } finally {
      busy = false;
    }
  }

  function createRoom(mode: GameMode, name: string, deckId: string, aiDifficulty?: AiDifficulty) {
    return requestRoom('/api/rooms', { mode, name, deckId, aiDifficulty });
  }

  function declineInvite() {
    invitedTo = null;
    window.history.replaceState({}, '', '/');
  }

  function startSearch(name: string, deckId: string) {
    errorMsg = '';
    searching = true;
    const params = new URLSearchParams({ name, deckId });
    const ws = new WebSocket(`${wsBase()}/ws/matchmaking?${params}`);
    queueSocket = ws;
    ws.onmessage = (evt) => {
      const msg = JSON.parse(evt.data as string) as ServerMessage;
      if (msg.type !== 'matched' || queueSocket !== ws) return;
      cancelSearch();
      enterRoom(msg.roomCode, msg.playerToken);
    };
    ws.onclose = () => {
      if (queueSocket !== ws) return;
      cancelSearch();
      errorMsg = t.connection.offline;
    };
  }

  function cancelSearch() {
    const ws = queueSocket;
    queueSocket = null;
    searching = false;
    ws?.close();
  }
</script>

<svelte:window onpointerdown={unlockAudio} onkeydown={unlockAudio} />

{#if !inRoom}
  <Lobby
    {decks}
    {invitedTo}
    {searching}
    {errorMsg}
    {busy}
    onPlayAi={(name, deckId, difficulty) => createRoom('ai', name, deckId, difficulty)}
    onCreatePrivate={(name, deckId) => createRoom('pvp', name, deckId)}
    onJoinPrivate={(roomCode, name, deckId) => requestRoom(`/api/rooms/${roomCode}/join`, { name, deckId })}
    onSearch={startSearch}
    onCancelSearch={cancelSearch}
    onDeclineInvite={declineInvite}
  />
{:else if !view}
  <div class="connecting">{t.connection.entering}</div>
{:else if view.status === 'waiting'}
  <WaitingRoom roomCode={view.roomCode} onLeave={quitDuel} />
{:else}
  <DuelArena {director} {view} {turnEndsAt} {awaitingServer} onSend={send} onLeave={quitDuel} />
{/if}

{#if inRoom && connectionStatus === 'reconnecting'}
  <div class="notice" role="status">{t.connection.reconnecting}</div>
{:else if rejected}
  <div class="notice" role="status">{t.connection.rejected}</div>
{/if}

<style>
  .connecting {
    height: 100dvh;
    display: grid;
    place-items: center;
    font-size: 21px;
    font-weight: 700;
  }
  .notice {
    position: fixed;
    top: 14px;
    left: 50%;
    z-index: 90;
    transform: translateX(-50%);
    width: max-content;
    max-width: 92vw;
    padding: 12px 20px;
    border-radius: 12px;
    background: #b91c3c;
    font-weight: 700;
    text-align: center;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
  }
</style>
