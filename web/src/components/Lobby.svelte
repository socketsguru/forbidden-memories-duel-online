<script lang="ts">
  import type { AiDifficulty, DeckSummary } from '@shared/types';
  import { t } from '../lib/i18n';
  import CardView from './CardView.svelte';

  let {
    decks,
    invitedTo,
    searching,
    errorMsg,
    busy,
    onPlayAi,
    onCreatePrivate,
    onJoinPrivate,
    onSearch,
    onCancelSearch,
    onDeclineInvite,
  }: {
    decks: DeckSummary[];
    invitedTo: string | null;
    searching: boolean;
    errorMsg: string;
    busy: boolean;
    onPlayAi: (name: string, deckId: string, difficulty: AiDifficulty) => void;
    onCreatePrivate: (name: string, deckId: string) => void;
    onJoinPrivate: (roomCode: string, name: string, deckId: string) => void;
    onSearch: (name: string, deckId: string) => void;
    onCancelSearch: () => void;
    onDeclineInvite: () => void;
  } = $props();

  const LEVELS: AiDifficulty[] = ['easy', 'medium', 'hard'];
  const ROOM_CODE = /^DUEL-[A-Z0-9]{4}$/;

  let name = $state(localStorage.getItem('fm_name') ?? '');
  let deckId = $state(localStorage.getItem('fm_deck') ?? 'dragons');
  let difficulty = $state((localStorage.getItem('fm_level') as AiDifficulty | null) ?? 'easy');
  let friendOpen = $state(false);
  let typedCode = $state('');
  let searchSeconds = $state(0);

  const roomCode = $derived.by(() => {
    const code = typedCode.trim().toUpperCase();
    return code.startsWith('DUEL-') ? code : `DUEL-${code}`;
  });
  const player = $derived(name.trim() || t.common.defaultName);

  $effect(() => {
    localStorage.setItem('fm_name', name.trim());
    localStorage.setItem('fm_deck', deckId);
    localStorage.setItem('fm_level', difficulty);
  });

  $effect(() => {
    if (!searching) return;
    searchSeconds = 0;
    const id = setInterval(() => searchSeconds++, 1000);
    return () => clearInterval(id);
  });
</script>

<div class="lobby">
  <header>
    <h1>Forbidden Memories <span>Online</span></h1>
    <input type="text" maxlength="24" placeholder={t.lobby.yourName} aria-label={t.lobby.yourName} bind:value={name} />
  </header>

  {#if errorMsg}<div class="error" role="alert">{errorMsg}</div>{/if}

  <h2>{t.lobby.chooseDeck}</h2>
  <div class="decks">
    {#each decks as deck (deck.id)}
      <button
        class="deck"
        class:selected={deckId === deck.id}
        style="--tone: {deck.color}"
        aria-pressed={deckId === deck.id}
        onclick={() => (deckId = deck.id)}
      >
        <span class="art"><CardView cardId={deck.coverCardId} size="large" /></span>
        <strong>{t.decks[deck.id]}</strong>
      </button>
    {/each}
  </div>

  {#if invitedTo}
    <section class="modes single">
      <button class="mode gold" disabled={busy} onclick={() => onJoinPrivate(invitedTo, player, deckId)}>
        <strong>⚔ {t.lobby.joinDuel}</strong>
        <span>{t.lobby.invitedTo(invitedTo)}</span>
      </button>
      <button class="btn" onclick={onDeclineInvite}>{t.lobby.notNow}</button>
    </section>
  {:else}
    <section class="modes">
      <div class="mode-col">
        <button class="mode gold" disabled={busy} onclick={() => onPlayAi(player, deckId, difficulty)}>
          <strong>🤖 {t.lobby.vsAi}</strong>
          <span>{t.lobby.vsAiHint}</span>
        </button>
        <div class="levels">
          {#each LEVELS as level}
            <button class:active={difficulty === level} onclick={() => (difficulty = level)}>{t.lobby.levels[level]}</button>
          {/each}
        </div>
      </div>
      <div class="mode-col">
        <button class="mode" disabled={busy} onclick={() => onSearch(player, deckId)}>
          <strong>🌐 {t.lobby.vsOnline}</strong>
          <span>{t.lobby.vsOnlineHint}</span>
        </button>
      </div>
      <div class="mode-col">
        <button class="mode" disabled={busy} onclick={() => (friendOpen = !friendOpen)}>
          <strong>👥 {t.lobby.vsFriend}</strong>
          <span>{t.lobby.vsFriendHint}</span>
        </button>
        {#if friendOpen}
          <div class="friend">
            <button class="btn btn-gold" disabled={busy} onclick={() => onCreatePrivate(player, deckId)}>{t.lobby.createRoom}</button>
            <form
              onsubmit={(e) => {
                e.preventDefault();
                if (ROOM_CODE.test(roomCode)) onJoinPrivate(roomCode, player, deckId);
              }}
            >
              <input type="text" maxlength="9" placeholder={t.lobby.codePlaceholder} aria-label={t.lobby.codeLabel} bind:value={typedCode} />
              <button class="btn" disabled={busy || !ROOM_CODE.test(roomCode)}>{t.lobby.enter}</button>
            </form>
          </div>
        {/if}
      </div>
    </section>
  {/if}
</div>

{#if searching}
  <div class="modal">
    <div class="modal-card">
      <div class="radar"></div>
      <h2>{t.lobby.searching}</h2>
      <p>{t.lobby.searchingTime(searchSeconds)}</p>
      {#if searchSeconds >= 15}
        <button
          class="btn btn-gold"
          onclick={() => {
            onCancelSearch();
            onPlayAi(player, deckId, difficulty);
          }}
        >
          {t.lobby.nobodyOnline}
        </button>
      {/if}
      <button class="btn" onclick={onCancelSearch}>{t.common.cancel}</button>
    </div>
  </div>
{/if}

<style>
  .lobby {
    height: 100dvh;
    max-width: 1180px;
    margin: 0 auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    justify-content: safe center;
    gap: 18px;
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  h1 {
    font-size: clamp(24px, 4vw, 40px);
    font-weight: 900;
    line-height: 1.05;
    letter-spacing: -0.02em;
  }
  h1 span {
    color: var(--gold);
  }
  h2 {
    font-size: 19px;
  }
  input {
    min-width: 0;
    padding: 11px 14px;
    border-radius: 10px;
    border: 1px solid var(--gold-dim);
    background: rgba(8, 6, 12, 0.85);
    color: var(--text);
    font-size: 16px;
    font-weight: 600;
  }
  header input {
    width: 190px;
  }
  .error {
    padding: 11px 15px;
    border-radius: 10px;
    border: 1px solid #f87171;
    background: rgba(185, 28, 60, 0.35);
    font-weight: 600;
  }

  .decks {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 12px;
  }
  .deck {
    padding: 0 0 11px;
    border-radius: 14px;
    border: 2px solid rgba(255, 255, 255, 0.12);
    background: var(--panel);
    color: var(--text);
    font-size: 15px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.18s, border-color 0.18s, box-shadow 0.18s;
  }
  .deck:hover {
    transform: translateY(-4px);
  }
  .deck.selected {
    border-color: var(--tone);
    box-shadow: 0 0 28px color-mix(in srgb, var(--tone) 55%, transparent);
    background: color-mix(in srgb, var(--tone) 26%, #120e18);
  }
  /* Shows just the illustration of the card, not its frame */
  .art {
    display: block;
    position: relative;
    aspect-ratio: 1;
    margin-bottom: 10px;
    overflow: hidden;
  }
  .art :global(.card) {
    position: absolute;
    left: -15.5%;
    top: -35%;
    width: 131%;
    height: auto;
    aspect-ratio: 0.686;
    border-radius: 0;
  }

  .modes {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: start;
    gap: 14px;
    min-height: 156px;
  }
  .modes.single {
    grid-template-columns: minmax(0, 460px);
    justify-content: center;
  }
  .mode-col {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .mode {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 100%;
    padding: 18px;
    border-radius: 14px;
    border: 1.5px solid var(--gold-dim);
    background: var(--panel);
    color: var(--text);
    text-align: left;
    cursor: pointer;
    transition: transform 0.15s, filter 0.15s;
  }
  .mode:hover:not(:disabled) {
    transform: translateY(-2px);
    filter: brightness(1.12);
  }
  .mode:disabled {
    opacity: 0.6;
  }
  .mode strong {
    font-size: 20px;
  }
  .mode span {
    font-size: 14px;
    opacity: 0.8;
  }
  .mode.gold {
    border-color: #fde9a9;
    background: linear-gradient(180deg, #f6d27a, #cb932e);
    color: #1b1204;
  }
  .levels {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .levels button {
    padding: 9px;
    border-radius: 9px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.05);
    color: var(--muted);
    font-weight: 700;
    cursor: pointer;
  }
  .levels .active {
    border-color: var(--gold);
    background: rgba(228, 181, 82, 0.2);
    color: var(--gold);
  }
  .friend {
    display: flex;
    gap: 8px;
  }
  .friend form {
    display: flex;
    flex: 1;
    gap: 6px;
    min-width: 0;
  }
  .friend input {
    flex: 1;
    width: 0;
    padding: 8px 10px;
    text-transform: uppercase;
  }
  .friend input::placeholder {
    text-transform: none;
  }
  .radar {
    width: 74px;
    height: 74px;
    margin: 0 auto 6px;
    border-radius: 50%;
    border: 4px solid var(--gold-dim);
    border-top-color: var(--gold);
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (max-width: 760px) {
    .lobby {
      padding: 14px;
      gap: 13px;
      justify-content: flex-start;
    }
    header input {
      width: 136px;
      padding-inline: 11px;
    }
    .decks {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .deck {
      font-size: 13px;
      padding-bottom: 8px;
    }
    .art {
      margin-bottom: 7px;
    }
    .modes,
    .modes.single {
      grid-template-columns: minmax(0, 1fr);
      gap: 9px;
    }
    .mode {
      padding: 13px 16px;
    }
  }
</style>
