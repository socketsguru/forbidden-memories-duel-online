<script lang="ts">
  import type { AiDifficulty, DeckSummary } from '@shared/types';

  let {
    decks,
    pendingRoomCode = null,
    queueWaiting = false,
    queueCount = 0,
    errorMsg = '',
    busy = false,
    onPlayAi,
    onCreatePrivate,
    onJoinPrivate,
    onToggleQueue,
  }: {
    decks: DeckSummary[];
    pendingRoomCode?: string | null;
    queueWaiting?: boolean;
    queueCount?: number;
    errorMsg?: string;
    busy?: boolean;
    onPlayAi: (name: string, deckId: string, difficulty: AiDifficulty) => void;
    onCreatePrivate: (name: string, deckId: string) => void;
    onJoinPrivate: (roomCode: string, name: string, deckId: string) => void;
    onToggleQueue: (name: string, deckId: string) => void;
  } = $props();

  let name = $state(
    (typeof localStorage !== 'undefined' && localStorage.getItem('fm_name')) || ''
  );
  let selectedDeckId = $state(
    (typeof localStorage !== 'undefined' && localStorage.getItem('fm_deck')) || 'dragons'
  );
  let aiDifficulty = $state<AiDifficulty>('medium');
  let joinCode = $state('');

  $effect(() => {
    if (pendingRoomCode && !joinCode) {
      joinCode = pendingRoomCode;
    }
  });

  function savePrefs() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('fm_name', name.trim() || 'Duelista');
      localStorage.setItem('fm_deck', selectedDeckId);
    }
  }

  function effectiveName() {
    savePrefs();
    return name.trim() || 'Duelista';
  }
</script>

<div class="lobby-shell">
  <header class="lobby-head">
    <div class="brand-wrap">
      <div class="eyebrow">MOD 15 BETA · ONLINE · SIN REGISTRO</div>
      <h1>Forbidden Memories <span>Duel Online</span></h1>
      <p class="sub">
        722 cartas · 25,145 fusiones (base + Mod 15) · 24 rituales · 34 equipos · campos y trampas clásicas.
      </p>
    </div>
    <div class="name-box">
      <label for="nick">Tu apodo</label>
      <input
        id="nick"
        type="text"
        maxlength="24"
        placeholder="Ej. KaibaMX"
        bind:value={name}
      />
    </div>
  </header>

  {#if errorMsg}
    <div class="err-bar">{errorMsg}</div>
  {/if}

  {#if pendingRoomCode}
    <div class="invite-banner">
      <div>
        <strong>Te invitaron a la sala <code>{pendingRoomCode}</code></strong>
        <span>Elige tu mazo y entra directo al duelo.</span>
      </div>
      <button
        class="btn btn-gold"
        disabled={busy}
        onclick={() => onJoinPrivate(pendingRoomCode, effectiveName(), selectedDeckId)}
      >
        Unirme a {pendingRoomCode}
      </button>
    </div>
  {/if}

  <main class="lobby-grid">
    <section class="panel decks-panel">
      <div class="p-title">
        <span>1. Elige tu Mazo Temático (40 cartas)</span>
        <span class="badge">MOD 15</span>
      </div>
      <div class="deck-grid">
        {#each decks as d (d.id)}
          <button
            class="deck-card"
            class:selected={selectedDeckId === d.id}
            style="--dcol: {d.color}"
            onclick={() => (selectedDeckId = d.id)}
          >
            <div class="d-top">
              <strong>{d.name}</strong>
              <span class="d-char">{d.character}</span>
            </div>
            <div class="d-theme">{d.theme}</div>
            <p class="d-desc">{d.description}</p>
          </button>
        {/each}
      </div>
    </section>

    <section class="modes-col">
      <div class="panel mode-card">
        <div class="p-title"><span>2. Duelo vs Robot IA</span></div>
        <div class="diff-row">
          {#each ([
            ['easy', 'Fácil'],
            ['medium', 'Medio'],
            ['hard', 'Difícil'],
          ] as const) as [val, label]}
            <button
              class="diff-btn"
              class:active={aiDifficulty === val}
              onclick={() => (aiDifficulty = val)}
            >
              {label}
            </button>
          {/each}
        </div>
        <p class="m-hint">La IA fusiona y usa magias/trampas, pero comete errores humanos según la dificultad.</p>
        <button
          class="btn btn-gold full"
          disabled={busy || queueWaiting}
          onclick={() => onPlayAi(effectiveName(), selectedDeckId, aiDifficulty)}
        >
          Jugar vs Robot IA
        </button>
      </div>

      <div class="panel mode-card">
        <div class="p-title">
          <span>3. Partida Rápida Online</span>
          <span class="dot" class:on={queueWaiting}></span>
        </div>
        <p class="m-hint">
          {#if queueWaiting}
            Buscando rival en línea ({queueCount} en cola)…
          {:else}
            Cola instantánea 1v1 estilo Lichess. Sin cuenta.
          {/if}
        </p>
        <button
          class="btn full"
          class:btn-danger={queueWaiting}
          disabled={busy}
          onclick={() => onToggleQueue(effectiveName(), selectedDeckId)}
        >
          {queueWaiting ? 'Cancelar búsqueda' : 'Buscar Duelo 1v1'}
        </button>
      </div>

      <div class="panel mode-card">
        <div class="p-title"><span>4. Sala Privada (QR / Link)</span></div>
        <button
          class="btn full"
          disabled={busy || queueWaiting}
          onclick={() => onCreatePrivate(effectiveName(), selectedDeckId)}
        >
          Crear sala y mostrar QR
        </button>
        <div class="join-row">
          <input
            type="text"
            placeholder="DUEL-XXXX"
            maxlength="9"
            bind:value={joinCode}
          />
          <button
            class="btn"
            disabled={busy || !joinCode.trim()}
            onclick={() => onJoinPrivate(joinCode.trim().toUpperCase(), effectiveName(), selectedDeckId)}
          >
            Entrar
          </button>
        </div>
      </div>
    </section>
  </main>

  <footer class="lobby-foot">
    <span>yugi.durazno.org · Proyecto comunitario sin fines de lucro (UNLICENSED)</span>
    <a href="https://durazno.org" target="_blank" rel="noreferrer">durazno.org</a>
  </footer>
</div>

<style>
  .lobby-shell {
    height: 100dvh;
    width: 100vw;
    padding: 16px 22px 12px;
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    gap: 12px;
    max-width: 1260px;
    margin: 0 auto;
    overflow: hidden;
  }
  .lobby-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
    flex-wrap: wrap;
    border-bottom: 1px solid var(--gold-dim);
    padding-bottom: 10px;
  }
  .eyebrow {
    font-size: 11px;
    font-weight: 800;
    color: var(--gold);
    letter-spacing: 0.14em;
    margin-bottom: 4px;
  }
  h1 {
    font-size: clamp(22px, 3vw, 32px);
    font-weight: 900;
    letter-spacing: -0.02em;
  }
  h1 span {
    color: var(--gold);
  }
  .sub {
    font-size: 12.5px;
    color: var(--muted);
    margin-top: 3px;
  }
  .name-box {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 210px;
  }
  .name-box label {
    font-size: 11px;
    font-weight: 700;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .name-box input,
  .join-row input {
    padding: 8px 11px;
    border-radius: 8px;
    border: 1px solid var(--gold-dim);
    background: rgba(10, 8, 14, 0.85);
    color: var(--text);
    font-size: 13.5px;
    font-weight: 600;
  }
  .err-bar {
    background: rgba(220, 38, 38, 0.18);
    border: 1px solid rgba(248, 113, 113, 0.55);
    color: #fecaca;
    padding: 7px 12px;
    border-radius: 8px;
    font-size: 12.5px;
  }
  .invite-banner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    border-radius: 10px;
    background: rgba(228, 181, 82, 0.14);
    border: 1.5px solid var(--gold);
    font-size: 13px;
  }
  .invite-banner span {
    display: block;
    font-size: 11.5px;
    color: var(--muted);
  }
  .lobby-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(290px, 0.85fr);
    gap: 14px;
    min-height: 0;
  }
  .panel {
    background: var(--panel);
    border: 1px solid var(--gold-dim);
    border-radius: 12px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  .p-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--gold);
  }
  .badge {
    font-size: 10px;
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid var(--gold-dim);
    color: var(--text);
  }
  .deck-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: 9px;
    flex: 1;
    min-height: 0;
  }
  .deck-card {
    cursor: pointer;
    text-align: left;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.035);
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    color: var(--text);
    display: flex;
    flex-direction: column;
    gap: 4px;
    transition: border-color 0.14s, background 0.14s, transform 0.12s;
    overflow: hidden;
  }
  .deck-card:hover {
    border-color: var(--dcol);
    background: rgba(255, 255, 255, 0.06);
  }
  .deck-card.selected {
    border-color: var(--dcol);
    background: color-mix(in srgb, var(--dcol) 15%, rgba(15, 12, 20, 0.9));
    box-shadow: 0 0 0 1px var(--dcol), 0 8px 20px rgba(0, 0, 0, 0.35);
  }
  .d-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
  }
  .d-top strong {
    font-size: 14.5px;
    color: #fff;
  }
  .d-char {
    font-size: 10.5px;
    font-weight: 800;
    color: var(--dcol);
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.35);
  }
  .d-theme {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .d-desc {
    font-size: 11.5px;
    color: #d6cfc3;
    line-height: 1.3;
  }
  .modes-col {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  .mode-card {
    flex: 1;
    justify-content: space-between;
  }
  .diff-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .diff-btn {
    cursor: pointer;
    padding: 6px;
    border-radius: 7px;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.04);
    color: var(--muted);
    font-size: 12px;
    font-weight: 700;
  }
  .diff-btn.active {
    background: rgba(228, 181, 82, 0.2);
    border-color: var(--gold);
    color: var(--gold);
  }
  .m-hint {
    font-size: 11.5px;
    color: var(--muted);
    line-height: 1.35;
  }
  .full {
    width: 100%;
    padding: 9px 12px;
    font-size: 13px;
  }
  .join-row {
    display: flex;
    gap: 6px;
  }
  .join-row input {
    flex: 1;
    min-width: 0;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-family: ui-monospace, SFMono-Regular, monospace;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #52525b;
  }
  .dot.on {
    background: #4ade80;
    box-shadow: 0 0 8px #4ade80;
  }
  .lobby-foot {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--muted);
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    padding-top: 6px;
  }
  .lobby-foot a {
    color: var(--gold);
    text-decoration: none;
    font-weight: 700;
  }
  @media (max-width: 860px) {
    .lobby-shell {
      height: auto;
      min-height: 100dvh;
      overflow-y: auto;
    }
    .lobby-grid {
      grid-template-columns: 1fr;
    }
    .deck-grid {
      grid-template-columns: 1fr;
      grid-template-rows: auto;
    }
  }
</style>
