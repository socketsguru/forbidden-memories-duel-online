<script lang="ts">
  import type { DeckSummary } from '@shared/types';
  import { t } from '../lib/i18n';
  import { soundSettings, toggleMuted } from '../lib/sound.svelte';
  import CardView from './CardView.svelte';
  import RivalStrip from './RivalStrip.svelte';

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
    onPlayAi: (name: string, deckId: string) => void;
    onCreatePrivate: (name: string, deckId: string) => void;
    onJoinPrivate: (roomCode: string, name: string, deckId: string) => void;
    onSearch: (name: string, deckId: string) => void;
    onCancelSearch: () => void;
    onDeclineInvite: () => void;
  } = $props();

  const pick = (words: string[]) => words[Math.floor(Math.random() * words.length)];
  const randomName = () => t.randomName.join(pick(t.randomName.adjectives), pick(t.randomName.nouns));
  const fallbackName = randomName();
  const DECKS_OFFERED = 5;
  const ROOM_CODE = /^DUEL-[A-Z0-9]{4}$/;

  // 'Duelista' was the shared default before usernames were random
  const savedName = localStorage.getItem('fm_name')?.replace(/^Duelista( \d+)?$/, '');

  let name = $state(savedName || randomName());
  /** Every visit deals a different handful of decks: you play with what luck gives you. */
  const offered = decks
    .map((deck) => ({ deck, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, DECKS_OFFERED)
    .map(({ deck }) => deck);
  let deckId = $state<string | null>(null);
  let modesEl = $state<HTMLElement>();

  function chooseDeck(id: string) {
    deckId = id;
    // On a phone the second step may be waiting below the edge of the screen
    modesEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  const notReady = $derived(busy || deckId === null);
  let friendOpen = $state(false);
  let typedCode = $state('');
  let searchSeconds = $state(0);

  const roomCode = $derived.by(() => {
    const code = typedCode.trim().toUpperCase();
    return code.startsWith('DUEL-') ? code : `DUEL-${code}`;
  });
  const player = $derived(name.trim() || fallbackName);

  $effect(() => {
    localStorage.setItem('fm_name', player);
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
    <div class="username">
      <label for="duelist">{t.lobby.username}</label>
      <div class="name-row">
        <input
          id="duelist"
          data-1p-ignore
          data-lpignore="true"
          type="text"
          maxlength="24"
          autocomplete="off"
          placeholder={fallbackName}
          title={t.lobby.usernameHint}
          onfocus={(e) => e.currentTarget.select()}
          bind:value={name}
        />
        <button class="btn" onclick={() => (name = randomName())} aria-label={t.lobby.rerollName} title={t.lobby.rerollName}>
          🎲
        </button>
        <button class="btn" onclick={toggleMuted} aria-label={soundSettings.muted ? t.duel.unmute : t.duel.mute}>
          {soundSettings.muted ? '🔇' : '🔊'}
        </button>
      </div>
    </div>
  </header>

  {#if errorMsg}<div class="error" role="alert">{errorMsg}</div>{/if}

  <h2 class:done={deckId !== null}><b>1</b> {t.lobby.chooseDeck}</h2>
  <div class="decks">
    {#each offered as deck, i (deck.id)}
      <button
        class="deck"
        class:selected={deckId === deck.id}
        style="--tone: {deck.color}; --i: {i}"
        aria-pressed={deckId === deck.id}
        onclick={() => chooseDeck(deck.id)}
      >
        <span class="art"><CardView cardId={deck.coverCardId} size="large" /></span>
        <strong>{t.decks[deck.id]}</strong>
      </button>
    {/each}
  </div>

  <h2 class:off={deckId === null}><b>2</b> {t.lobby.chooseMode}</h2>
  {#if invitedTo}
    <section class="modes single" bind:this={modesEl}>
      <button class="mode" class:gold={deckId !== null} disabled={notReady} onclick={() => onJoinPrivate(invitedTo, player, deckId!)}>
        <strong>⚔ {t.lobby.joinDuel}</strong>
        <span>{t.lobby.invitedTo(invitedTo)}</span>
      </button>
      <button class="btn" onclick={onDeclineInvite}>{t.lobby.notNow}</button>
    </section>
  {:else}
    <section class="modes" bind:this={modesEl}>
      <div class="mode-col">
        <button class="mode" class:gold={deckId !== null} disabled={notReady} onclick={() => onPlayAi(player, deckId!)}>
          <strong>🤖 {t.lobby.vsAi}</strong>
          <span>{t.lobby.vsAiHint}</span>
        </button>
      </div>
      <div class="mode-col">
        <button class="mode" disabled={notReady} onclick={() => onSearch(player, deckId!)}>
          <strong>🌐 {t.lobby.vsOnline}</strong>
          <span>{t.lobby.vsOnlineHint}</span>
        </button>
      </div>
      <div class="mode-col">
        <button class="mode" disabled={notReady} onclick={() => (friendOpen = !friendOpen)}>
          <strong>👥 {t.lobby.vsFriend}</strong>
          <span>{t.lobby.vsFriendHint}</span>
        </button>
        {#if friendOpen}
          <div class="friend">
            <button class="btn btn-gold" disabled={notReady} onclick={() => onCreatePrivate(player, deckId!)}>{t.lobby.createRoom}</button>
            <form
              onsubmit={(e) => {
                e.preventDefault();
                if (ROOM_CODE.test(roomCode)) onJoinPrivate(roomCode, player, deckId!);
              }}
            >
              <input type="text" maxlength="9" placeholder={t.lobby.codePlaceholder} aria-label={t.lobby.codeLabel} bind:value={typedCode} />
              <button class="btn" disabled={notReady || !ROOM_CODE.test(roomCode)}>{t.lobby.enter}</button>
            </form>
          </div>
        {/if}
      </div>
    </section>
    <RivalStrip {decks} />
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
            onPlayAi(player, deckId!);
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
  .lobby > :global(*) {
    flex-shrink: 0;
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
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 19px;
    transition: opacity 0.25s;
  }
  h2 b {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--gold);
    color: #1b1204;
    font-size: 17px;
  }
  h2.off,
  h2.done {
    opacity: 0.5;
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
  .username {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .username label {
    font-size: 13px;
    font-weight: 700;
    color: var(--muted);
  }
  .name-row {
    display: flex;
    gap: 7px;
  }
  .name-row input {
    width: 240px;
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
    grid-template-columns: repeat(5, minmax(0, 1fr));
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
    animation: deal 0.45s calc(var(--i) * 80ms) cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
  }
  .deck strong {
    display: block;
    font-size: 17px;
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
    min-height: 118px;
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
    opacity: 0.4;
    cursor: not-allowed;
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
  @keyframes deal {
    from { opacity: 0; transform: translateY(40px) rotateY(90deg); }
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
    header {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    .name-row input {
      flex: 1;
      width: 0;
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
