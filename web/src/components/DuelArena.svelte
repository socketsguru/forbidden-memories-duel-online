<script lang="ts">
  import {
    SLOT_FILL_ORDER,
    canEquip,
    computeStats,
    getCard,
    getRitual,
    pickGuardianStar,
  } from '@shared/catalog';
  import { resolveCombination } from '@shared/combination';
  import type { ClientMessage } from '@shared/protocol';
  import type { BattleMode, PlayerView, SanitizedMagicTrapSlot, SanitizedMonsterSlot } from '@shared/types';
  import { type Director, slotKey } from '../lib/director.svelte';
  import {
    canActivateSet,
    combinesWith,
    findBestFusion,
    forecastBattle,
    missingTributes,
    monsterStats,
  } from '../lib/duel-helpers';
  import { cardName, describeEffect, describeTerrain, starName, terrainName, typeName } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import { playSound, soundSettings, toggleMuted } from '../lib/sound.svelte';
  import CardView from './CardView.svelte';
  import EndScreen from './EndScreen.svelte';
  import LpMeter from './LpMeter.svelte';
  import Stage from './Stage.svelte';

  let {
    director,
    view,
    turnEndsAt,
    awaitingServer,
    onSend,
    onLeave,
  }: {
    director: Director;
    view: PlayerView;
    turnEndsAt: number | null;
    awaitingServer: boolean;
    onSend: (msg: ClientMessage) => void;
    onLeave: () => void;
  } = $props();

  const AUTO_END_MS = 700;
  const SOFT_AUTO_END_MS = 3000;
  const CLOCK_VISIBLE_SECONDS = 30;
  const CLOCK_URGENT_SECONDS = 10;

  let selectedHand = $state<number[]>([]);
  let preferredStar = $state<string | null>(null);
  let focusedSlot = $state<number | null>(null);
  let skippedPlay = $state(false);
  let keepTurnOpen = $state(false);
  let inspectedId = $state<number | null>(null);
  let zoomed = $state(false);
  let confirmingExit = $state(false);
  let now = $state(Date.now());

  const me = $derived(view.players[view.yourSeat]);
  const oppSeat = $derived<0 | 1>(view.yourSeat === 0 ? 1 : 0);
  const opp = $derived(view.players[oppSeat]);
  const myTurn = $derived(view.status === 'active' && view.activeSeat === view.yourSeat);
  const canAct = $derived(myTurn && !director.busy && !awaitingServer);
  const playStep = $derived(view.phase === 'play' && !view.playedThisTurn && !skippedPlay);
  const canPlay = $derived(canAct && playStep);
  const canBattle = $derived(view.turnNumber > 1 && me.remainingTurnsNoAttack === 0);
  const oppIsOpen = $derived(opp.monsters.every((m) => m === null));

  $effect(() => {
    void view.gameId;
    void view.turnNumber;
    skippedPlay = false;
    keepTurnOpen = false;
    focusedSlot = null;
  });

  $effect(() => {
    void view.turnNumber;
    void view.playedThisTurn;
    void view.gameId;
    selectedHand = [];
    preferredStar = null;
  });

  $effect(() => {
    document.body.dataset.terrain = view.terrain;
    return () => {
      document.body.dataset.terrain = 'normal';
    };
  });

  // --- Turn clock (PvP only) ---
  $effect(() => {
    if (turnEndsAt === null) return;
    now = Date.now();
    const id = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(id);
  });
  const secondsLeft = $derived(turnEndsAt === null ? null : Math.max(0, Math.ceil((turnEndsAt - now) / 1000)));
  $effect(() => {
    if (myTurn && secondsLeft !== null && secondsLeft > 0 && secondsLeft <= CLOCK_URGENT_SECONDS) playSound('tick');
  });

  // --- Hand: stable keys, so only new cards animate in ---
  let handKeys: { key: number; cardId: number }[] = [];
  let nextHandKey = 0;
  const hand = $derived.by(() => {
    let cursor = 0;
    handKeys = (me.hand ?? []).map((cardId) => {
      const found = handKeys.findIndex((item, i) => i >= cursor && item.cardId === cardId);
      if (found === -1) return { key: nextHandKey++, cardId };
      cursor = found + 1;
      return handKeys[found];
    });
    return handKeys;
  });

  // --- Step 1: play cards ---
  const selectedIds = $derived(selectedHand.map((i) => hand[i]?.cardId).filter((id) => id !== undefined));
  const combo = $derived(selectedIds.length > 0 ? resolveCombination(selectedIds) : null);
  const comboCard = $derived(combo ? getCard(combo.cardId) : null);
  const freeSlot = $derived(SLOT_FILL_ORDER.find((slot) => me.monsters[slot] === null) ?? null);
  const boardFull = $derived(freeSlot === null);
  const mtFull = $derived(me.magicTraps.every((m) => m !== null));
  const fusionHint = $derived(canPlay ? findBestFusion(hand.map((h) => h.cardId), view.terrain) : null);

  const rivalStar = $derived.by(() => {
    const strongest = opp.monsters
      .filter((m): m is SanitizedMonsterSlot => m !== null && m.faceUp)
      .sort((a, b) => monsterStats(view.terrain, b)!.atk - monsterStats(view.terrain, a)!.atk)[0];
    return strongest?.guardianStar ?? null;
  });
  const summonStars = $derived.by(() => {
    if (!combo || !comboCard) return [];
    const ritual = getRitual(combo.cardId);
    return ritual ? getCard(ritual.result).stars : comboCard.stars;
  });
  const chosenStar = $derived(
    preferredStar && summonStars.includes(preferredStar) ? preferredStar : pickGuardianStar(summonStars, rivalStar)
  );

  /** Own monsters the current selection can be dropped on, with the resulting card. */
  const boardTargets = $derived(
    me.monsters.map((mon) => {
      if (!canPlay || !mon || mon.cardId === null || selectedIds.length === 0) return null;
      const result = resolveCombination([mon.cardId, ...selectedIds], mon.equipBonus, mon.debuffPenalty);
      const stats = computeStats(view.terrain, result.cardId, result.equipBonus, result.debuffPenalty);
      if (result.steps[0].outcome === 'fusion') return { label: `⚡ ${cardName(result.cardId)} ${stats.atk}` };
      if (result.steps[0].outcome === 'equip') return { label: `⚔ ${stats.atk}` };
      return boardFull && comboCard?.category === 'monster' ? { label: t.actions.replace } : null;
    })
  );

  function selectHandCard(idx: number) {
    inspectedId = hand[idx].cardId;
    if (!canPlay) return;
    focusedSlot = null;
    const isSelected = selectedHand.includes(idx);
    playSound(isSelected ? 'untap' : 'tap');
    selectedHand = isSelected ? selectedHand.filter((i) => i !== idx) : [...selectedHand, idx];
    preferredStar = null;
  }

  function useFusionHint() {
    if (!fusionHint) return;
    playSound('tap');
    selectedHand = fusionHint.handIndices;
    inspectedId = fusionHint.cardId;
  }

  function play(options: { mode?: BattleMode; targetSlot?: number; faceUp?: boolean } = {}) {
    if (!canPlay || selectedHand.length === 0) return;
    onSend({
      type: 'play',
      handIndices: selectedHand,
      targetSlot: options.targetSlot ?? freeSlot,
      mode: options.mode ?? 'atk',
      guardianStar: chosenStar,
      faceUp: options.faceUp ?? true,
    });
  }

  /** A single defender enters hidden; a fusion was already seen by the rival. */
  function defend() {
    play({ mode: 'def', faceUp: selectedHand.length > 1 });
  }

  // --- Step 2: battle ---
  const isReady = (m: SanitizedMonsterSlot | null) => m !== null && m.mode === 'atk' && !m.attackedThisTurn;
  /** The strongest ready monster is preselected, so an attack is a single tap on the target. */
  const attackerSlot = $derived.by(() => {
    if (!canAct || playStep || !canBattle) return null;
    if (focusedSlot !== null && isReady(me.monsters[focusedSlot])) return focusedSlot;
    const ready = me.monsters.flatMap((m, slot) => (m && isReady(m) ? [{ m, slot }] : []));
    ready.sort((a, b) => monsterStats(view.terrain, b.m)!.atk - monsterStats(view.terrain, a.m)!.atk);
    return ready[0]?.slot ?? null;
  });
  const attacker = $derived(attackerSlot === null ? null : me.monsters[attackerSlot]);
  const forecasts = $derived(opp.monsters.map((m) => (attacker && m ? forecastBattle(view, attacker, m) : null)));
  const hasGoodAttack = $derived(attacker !== null && (oppIsOpen || forecasts.some((f) => f && f.tone !== 'bad')));

  function attackTarget(targetSlot: number | 'direct') {
    if (attackerSlot === null) return;
    onSend({ type: 'attack', attackerSlot, targetSlot });
    focusedSlot = null;
  }

  function tapOwnMonster(slot: number) {
    const mon = me.monsters[slot];
    if (!mon) return;
    if (boardTargets[slot]) {
      play({ targetSlot: slot, mode: mon.mode });
      return;
    }
    inspect(mon.cardId, !canAct);
    if (!canAct || mon.attackedThisTurn) return;
    playSound('tap');
    selectedHand = [];
    focusedSlot = focusedSlot === slot ? null : slot;
  }

  function tapRivalMonster(slot: number) {
    if (attackerSlot !== null) attackTarget(slot);
    else inspect(opp.monsters[slot]?.cardId ?? null, true);
  }

  function tapOwnMagic(slot: number) {
    const card = me.magicTraps[slot];
    if (!card || card.cardId === null) return;
    if (canAct && canActivateSet(card.cardId, me)) onSend({ type: 'activate_set', mtSlot: slot });
    else inspect(card.cardId, true);
  }

  function inspect(cardId: number | null, zoom = false) {
    if (cardId === null) return;
    inspectedId = cardId;
    zoomed = zoom;
  }

  function endTurn() {
    if (canAct) onSend({ type: 'end_turn' });
  }

  // --- Ending the turn by itself when there is nothing left to do ---
  const hasOptionalMoves = $derived(
    (canBattle && me.monsters.some((m) => m && m.mode === 'def' && !m.attackedThisTurn)) ||
      me.magicTraps.some((mt) => mt?.cardId != null && canActivateSet(mt.cardId, me))
  );
  const autoEndMs = $derived.by(() => {
    if (!canAct || playStep || attackerSlot !== null || confirmingExit) return null;
    if (!hasOptionalMoves) return AUTO_END_MS;
    return keepTurnOpen ? null : SOFT_AUTO_END_MS;
  });
  $effect(() => {
    if (autoEndMs === null) return;
    const timer = setTimeout(endTurn, autoEndMs);
    return () => clearTimeout(timer);
  });

  // --- The guide always answers "what now?" or "who are we waiting for?" ---
  const guide = $derived.by((): { title: string; detail?: string; waiting?: boolean; warn?: boolean } => {
    if (view.status === 'finished') return { title: t.guide.finished };
    if (!myTurn) {
      if (!view.connected[oppSeat]) {
        return { title: t.guide.rivalGone(opp.name), detail: t.guide.rivalGoneHint(secondsLeft ?? 30), waiting: true };
      }
      return { title: t.guide.rivalTurn(opp.name), detail: opp.isAi ? t.guide.aiThinking : t.guide.rivalChoosing, waiting: true };
    }
    if (!canAct) return { title: t.guide.yourTurn };
    if (playStep) return playGuide();
    if (attacker) {
      const name = cardName(attacker.cardId!);
      return oppIsOpen
        ? { title: t.guide.openField, detail: name }
        : { title: t.guide.chooseTarget, detail: t.guide.attacksWith(name) };
    }
    if (hasOptionalMoves) return { title: t.guide.endingTurn, detail: t.guide.endingTurnHint };
    if (view.turnNumber === 1) return { title: t.guide.firstTurn };
    return { title: t.guide.endingTurn };
  });

  function playGuide(): { title: string; detail?: string; warn?: boolean } {
    if (!combo || !comboCard) {
      return fusionHint
        ? { title: t.guide.fusionReady, detail: t.guide.fusionReadyHint }
        : { title: t.guide.chooseCard, detail: t.guide.chooseCardHint };
    }
    const name = cardName(comboCard.id);
    if (comboCard.category === 'monster') {
      if (boardFull) return { title: t.guide.boardFull, detail: t.guide.boardFullHint };
      if (combo.fusedCount > 0) return { title: `⚡ ${t.guide.fusion(name)}` };
      if (combo.equipCount > 0) return { title: `${name} +${combo.equipBonus}` };
      if (selectedIds.length > 1) return { title: t.guide.noMatch, detail: t.guide.noMatchHint(name), warn: true };
      return { title: name, detail: typeName(comboCard.type) };
    }
    const detail = describeEffect(comboCard.id);
    if (selectedIds.length > 1) return { title: t.guide.noMatch, detail: t.guide.noMatchHint(name), warn: true };
    if (comboCard.category === 'equip') {
      return me.monsters.some((m) => m?.cardId != null && canEquip(comboCard.id, m.cardId))
        ? { title: name, detail: t.guide.equipHint }
        : { title: name, detail: t.guide.equipNobody };
    }
    if (comboCard.category === 'ritual') {
      const missing = missingTributes(comboCard.id, me);
      if (missing.length > 0) return { title: name, detail: t.guide.missingTributes(missing.join(', ')) };
      return { title: name, detail: t.guide.ritualReady(cardName(getRitual(comboCard.id)!.result)) };
    }
    return { title: name, detail };
  }

  const canCast = $derived(
    comboCard?.category === 'magic' ||
      (comboCard?.category === 'ritual' && missingTributes(comboCard.id, me).length === 0)
  );
  const comboStats = $derived(
    combo && comboCard?.category === 'monster'
      ? computeStats(view.terrain, combo.cardId, combo.equipBonus, combo.debuffPenalty)
      : null
  );
  const inspected = $derived.by(() => {
    const id = selectedIds.length > 1 ? combo!.cardId : (inspectedId ?? hand[0]?.cardId ?? null);
    return id === null ? null : getCard(id);
  });
</script>

{#snippet monster(mon: SanitizedMonsterSlot | null, slot: number, mine: boolean)}
  {@const seat = mine ? view.yourSeat : oppSeat}
  {@const fx = director.slotFx[slotKey({ seat, slot })]}
  {@const target = mine ? boardTargets[slot] : null}
  {@const forecast = mine ? null : forecasts[slot]}
  <div class="slot" class:busy-slot={mon !== null}>
    {#if mon}
      {@const stats = monsterStats(view.terrain, mon)}
      {#key mon.uid}
        <button
          class="field-card {fx ?? ''}"
          class:rival={!mine}
          class:spent={mon.attackedThisTurn && view.activeSeat === seat}
          class:attacker={mine && attackerSlot === slot}
          class:droppable={target !== null}
          class:target={forecast !== null}
          onclick={() => (mine ? tapOwnMonster(slot) : tapRivalMonster(slot))}
          onmouseenter={() => inspect(mon.cardId)}
        >
          <span class="pose" class:def={mon.mode === 'def'}>
            <CardView cardId={mon.cardId} faceDown={!mon.faceUp && !mine} />
          </span>
          {#if mine && !mon.faceUp}<span class="hidden-tag">{t.duel.hidden}</span>{/if}
          {#if stats}
            <span class="stat" class:up={stats.delta > 0} class:down={stats.delta < 0}>
              {mon.mode === 'def' ? '🛡' : '⚔'} {mon.mode === 'def' ? stats.def : stats.atk}
            </span>
          {/if}
          {#if target}<span class="badge good">{target.label}</span>{/if}
          {#if forecast}<span class="badge {forecast.tone}">{forecast.label}</span>{/if}
        </button>
      {/key}
      {#if mine && focusedSlot === slot && canAct && !mon.attackedThisTurn}
        <button class="pose-btn" onclick={() => onSend({ type: 'toggle_position', slot })}>
          {mon.mode === 'atk' ? `🛡 ${t.actions.switchToDefense}` : `⚔ ${t.actions.switchToAttack}`}
        </button>
      {/if}
    {/if}
  </div>
{/snippet}

{#snippet magic(card: SanitizedMagicTrapSlot | null, slot: number, mine: boolean)}
  {@const seat = mine ? view.yourSeat : oppSeat}
  {@const usable = mine && canAct && card?.cardId != null && canActivateSet(card.cardId, me)}
  <div class="slot small">
    {#if card}
      {#key card.uid}
        <button
          class="field-card {director.slotFx[slotKey({ seat, slot }, 'magicTraps')] ?? ''}"
          class:rival={!mine}
          class:droppable={usable}
          disabled={!mine}
          onclick={() => tapOwnMagic(slot)}
          onmouseenter={() => inspect(card.cardId)}
        >
          <CardView cardId={card.cardId} faceDown={!mine && !card.faceUp} />
          {#if usable}<span class="badge good">{t.actions.activate}</span>{/if}
        </button>
      {/key}
    {/if}
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="arena" class:shake={director.shaking} onpointerdown={() => (keepTurnOpen = true)}>
  <aside class:zoomed>
    {#if inspected}
      <button class="ins-card" onclick={() => (zoomed = false)} aria-label={t.duel.closeCard}>
        <CardView cardId={inspected.id} size="large" />
      </button>
      <div class="ins-text">
        <strong>{cardName(inspected.id)}</strong>
        {#if inspected.category === 'monster'}
          {@const stats = computeStats(view.terrain, inspected.id)}
          <span>{typeName(inspected.type)}</span>
          <span class="ins-stats">⚔ {stats.atk} &nbsp; 🛡 {stats.def}</span>
        {:else}
          <span>{describeEffect(inspected.id)}</span>
        {/if}
      </div>
    {/if}
  </aside>

  <header>
    <LpMeter
      player={opp}
      mine={false}
      active={!myTurn && view.status === 'active'}
      connected={view.connected[oppSeat]}
      hit={director.lpHit?.seat === oppSeat ? director.lpHit : null}
    />
    <div class="rival-hand" title={t.duel.rivalHand}>
      {#each { length: opp.handCount } as _, i (i)}<i></i>{/each}
    </div>
    <div class="tools">
      <button class="icon-btn" onclick={toggleMuted} aria-label={soundSettings.muted ? t.duel.unmute : t.duel.mute}>
        {soundSettings.muted ? '🔇' : '🔊'}
      </button>
      <button
        class="icon-btn"
        onclick={() => (view.status === 'active' ? (confirmingExit = true) : onLeave())}
        aria-label={t.duel.leave}
      >
        ✕
      </button>
    </div>
  </header>

  <main>
    <div class="board">
      <div class="lane">{#each opp.magicTraps as card, i}{@render magic(card, i, false)}{/each}</div>
      <div class="lane">{#each opp.monsters as mon, i}{@render monster(mon, i, false)}{/each}</div>
      <div class="middle">
        {#if view.terrain !== 'normal'}
          <span class="terrain"><b>{terrainName(view.terrain)}</b> {describeTerrain(view.terrain)}</span>
        {/if}
      </div>
      <div class="lane">{#each me.monsters as mon, i}{@render monster(mon, i, true)}{/each}</div>
      <div class="lane">{#each me.magicTraps as card, i}{@render magic(card, i, true)}{/each}</div>
    </div>
    {#if attacker && oppIsOpen}
      <button class="direct" onclick={() => attackTarget('direct')}>
        ⚔ {t.actions.directAttack} <b>−{monsterStats(view.terrain, attacker)!.atk}</b>
      </button>
    {/if}
  </main>

  <section class="dock">
    <LpMeter
      player={me}
      mine
      active={myTurn}
      connected={view.connected[view.yourSeat]}
      hit={director.lpHit?.seat === view.yourSeat ? director.lpHit : null}
    />

    <div class="guide" class:mine={myTurn} class:warn={guide.warn}>
      <div class="guide-text" aria-live="polite">
        <strong>{guide.title}{#if guide.waiting}<span class="dots"><i></i><i></i><i></i></span>{/if}</strong>
        {#if guide.detail}<span>{guide.detail}</span>{/if}
      </div>

      <div class="actions">
        {#if secondsLeft !== null && secondsLeft <= CLOCK_VISIBLE_SECONDS && view.status === 'active'}
          <span class="clock" class:urgent={secondsLeft <= CLOCK_URGENT_SECONDS}>{secondsLeft}</span>
        {/if}
        {#if canPlay && combo && comboCard}
          {#if summonStars.length === 2 && (canCast || (comboStats && !boardFull))}
            <button
              class="act ghost"
              title={t.actions.starHint}
              onclick={() => (preferredStar = summonStars.find((s) => s !== chosenStar) ?? null)}
            >
              ★ {starName(chosenStar)} ⇄
            </button>
          {/if}
          {#if comboStats && !boardFull}
            <button class="act main" onclick={() => play({ mode: 'atk' })}>
              ⚔ {t.actions.attack}<small>{t.actions.attackHint(comboStats.atk)}</small>
            </button>
            <button class="act def" onclick={defend}>
              🛡 {t.actions.defend}<small>{t.actions.defendHint(comboStats.def)}</small>
            </button>
          {:else if canCast}
            <button class="act main" onclick={() => play()}>✦ {t.actions.activate}</button>
          {/if}
          {#if !comboStats}
            <button
              class="act"
              class:main={comboCard.category === 'trap'}
              class:ghost={comboCard.category !== 'trap'}
              disabled={mtFull}
              onclick={() => play({ faceUp: false })}
            >
              {mtFull ? t.actions.noSpace : comboCard.category === 'trap' ? t.actions.setTrap : t.actions.keep}
            </button>
          {/if}
        {:else if canPlay}
          {#if fusionHint}
            <button class="act main" onclick={useFusionHint}>
              ⚡ {t.actions.fuse(fusionHint.handIndices.length)}
              <small>{t.actions.fuseHint(cardName(fusionHint.cardId), fusionHint.atk)}</small>
            </button>
          {/if}
          <button class="act ghost" onclick={() => (skippedPlay = true)}>{t.actions.pass}</button>
        {:else if canAct}
          <button
            class="act end"
            class:main={!hasGoodAttack}
            class:ghost={hasGoodAttack}
            class:counting={autoEndMs !== null}
            style="--auto: {autoEndMs ?? 0}ms"
            onclick={endTurn}
          >
            {t.actions.endTurn}
          </button>
        {/if}
      </div>
    </div>

    <div class="hand" class:idle={!canPlay}>
      {#each hand as { key, cardId }, idx (key)}
        {@const card = getCard(cardId)}
        {@const order = selectedHand.indexOf(idx)}
        {@const stats = card.category === 'monster' ? computeStats(view.terrain, cardId) : null}
        <button
          class="hand-card"
          class:selected={order >= 0}
          class:combines={canPlay &&
            (selectedIds.length === 0
              ? fusionHint?.handIndices.includes(idx)
              : order < 0 && combinesWith(selectedIds, cardId))}
          style="--i: {idx}"
          onclick={() => selectHandCard(idx)}
          onmouseenter={() => inspect(cardId)}
        >
          <CardView {cardId} />
          {#if order >= 0 && selectedHand.length > 1}<span class="order">{order + 1}</span>{/if}
          <span class="spark">⚡</span>
          <span class="hand-stat" class:up={stats && stats.delta > 0} class:down={stats && stats.delta < 0}>
            {#if stats}{stats.atk}<small>/{stats.def}</small>
            {:else if card.category !== 'monster'}{t.categories[card.category]}{/if}
          </span>
        </button>
      {/each}
    </div>
  </section>

  <Stage scene={director.scene} banner={director.banner} onSkip={() => director.skip()} />

  {#if view.status === 'finished'}
    <EndScreen {view} onRematch={() => onSend({ type: 'rematch' })} {onLeave} />
  {/if}

  {#if confirmingExit}
    <div class="modal">
      <div class="modal-card" role="alertdialog" aria-label={t.exit.title}>
        <h2>{t.exit.title}</h2>
        <p>{t.exit.detail}</p>
        <button class="btn btn-gold" onclick={() => (confirmingExit = false)}>{t.exit.stay}</button>
        <button class="btn btn-danger" onclick={onLeave}>{t.exit.leave}</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .arena {
    height: 100dvh;
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / 250px minmax(0, 1fr);
    grid-template-areas: 'side head' 'side main' 'side dock';
    gap: 8px;
    padding: 10px;
    overflow: hidden;
  }
  .shake {
    animation: shake 0.4s ease-out;
  }

  /* Card detail: fixed panel on wide screens, tap-to-zoom on small ones */
  aside {
    grid-area: side;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
    min-height: 0;
  }
  .ins-card {
    width: 100%;
    aspect-ratio: 0.686;
    padding: 0;
    border: 0;
    background: none;
    filter: drop-shadow(0 12px 22px rgba(0, 0, 0, 0.7));
  }
  .ins-text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 92px;
    text-align: center;
    font-size: 14px;
    color: var(--muted);
  }
  .ins-text strong {
    font-size: 17px;
    color: var(--gold);
  }
  .ins-stats {
    font-size: 18px;
    font-weight: 800;
    color: var(--text);
  }

  header {
    grid-area: head;
    display: grid;
    grid-template-columns: minmax(0, 340px) 1fr auto;
    align-items: center;
    gap: 12px;
  }
  .rival-hand {
    display: flex;
  }
  .rival-hand i {
    width: 20px;
    height: 29px;
    margin-right: -6px;
    border-radius: 3px;
    border: 1px solid #c59b43;
    background: radial-gradient(ellipse at center, #0a060b 0 30%, #7c4720 60%);
  }
  .tools {
    display: flex;
    gap: 6px;
  }
  .icon-btn {
    width: 42px;
    height: 42px;
    border-radius: 11px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: var(--panel);
    color: var(--text);
    font-size: 17px;
    cursor: pointer;
  }

  /* Board */
  main {
    grid-area: main;
    position: relative;
    container-type: size;
    perspective: 1300px;
  }
  .board {
    --ch: min(26.5cqh, 25.5cqw);
    --cw: calc(var(--ch) * 0.686);
    height: 100%;
    margin-inline: 1.6%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    border-radius: 18px;
    border: 1.5px solid var(--slot-border);
    background: var(--mat-bg);
    box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.5), 0 0 34px var(--terrain-glow);
    transform: rotateX(9deg);
    transition: background 0.6s;
  }
  .lane {
    display: flex;
    justify-content: center;
    gap: clamp(var(--ch) * 0.24, 4.6cqw, var(--ch) * 0.6);
  }
  .slot {
    position: relative;
    width: var(--cw);
    height: var(--ch);
    border-radius: 6px;
    border: 1.5px solid var(--slot-border);
    background: var(--slot-bg);
  }
  .slot.small {
    width: calc(var(--cw) * 0.62);
    height: calc(var(--ch) * 0.62);
    margin-inline: calc(var(--cw) * 0.19);
    opacity: 0.9;
  }
  .middle {
    width: 88%;
    min-height: 2px;
    background: linear-gradient(90deg, transparent, var(--accent), transparent);
    display: flex;
    justify-content: center;
    align-items: center;
  }
  .terrain {
    padding: 1px 14px;
    border-radius: 99px;
    background: #0c0911;
    border: 1px solid var(--accent);
    font-size: 12px;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .terrain b {
    color: var(--accent);
  }

  .field-card {
    position: absolute;
    inset: 0;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    color: #fff;
    cursor: pointer;
    animation: land 0.5s cubic-bezier(0.3, 1.3, 0.5, 1) both;
  }
  .field-card:disabled {
    cursor: default;
  }
  .field-card.rival {
    --from: -60vh;
  }
  .pose {
    display: block;
    width: 100%;
    height: 100%;
    transition: transform 0.3s, filter 0.3s;
  }
  .pose.def {
    transform: rotate(90deg) scale(0.86);
  }
  .spent .pose {
    filter: brightness(0.55) saturate(0.6);
  }
  .stat,
  .badge,
  .hidden-tag {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    border-radius: 7px;
    pointer-events: none;
  }
  .stat {
    bottom: -7px;
    padding: 1px 7px;
    background: #0a0810;
    border: 1px solid rgba(255, 255, 255, 0.3);
    font-size: clamp(11px, 2.6cqh, 15px);
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .up {
    color: var(--buff) !important;
  }
  .down {
    color: var(--debuff) !important;
  }
  .hidden-tag {
    top: 38%;
    padding: 1px 6px;
    background: rgba(0, 0, 0, 0.8);
    font-size: 11px;
  }
  .badge {
    top: 32%;
    z-index: 3;
    padding: 4px 9px;
    font-size: clamp(11px, 2.5cqh, 14px);
    font-weight: 900;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.7);
  }
  .badge.good {
    background: #22c55e;
    color: #052e12;
  }
  .badge.bad {
    background: #b91c3c;
  }
  .badge.even {
    background: #facc15;
    color: #2b2100;
  }
  .badge.unknown {
    background: #7c3aed;
    font-size: 18px;
  }
  .attacker {
    transform: translateY(-7px);
    box-shadow: 0 0 0 3px #ffd35c, 0 0 26px #ffb800;
  }
  .droppable,
  .target {
    animation: beckon 1.1s ease-in-out infinite;
  }
  .droppable {
    --glow: #4ade80;
  }
  .target {
    --glow: #fb7185;
  }
  .pose-btn {
    position: absolute;
    z-index: 6;
    left: 50%;
    bottom: calc(100% + 10px);
    transform: translateX(-50%);
    padding: 9px 13px;
    border: 0;
    border-radius: 10px;
    background: #f5efe4;
    color: #14101c;
    font-size: 13px;
    font-weight: 800;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.7);
  }
  .field-card.dying {
    animation: shatter 0.56s ease-in both;
  }
  .field-card.flip {
    animation: flip 0.48s ease-out both;
  }
  .field-card.buff {
    --fx: #38d399;
    animation: pulse-fx 0.75s ease-out;
  }
  .field-card.debuff {
    --fx: #fb3b5c;
    animation: pulse-fx 0.75s ease-out;
  }
  .direct {
    position: absolute;
    left: 50%;
    top: 27%;
    transform: translate(-50%, -50%);
    padding: 16px 28px;
    border: 2px solid #ffd9df;
    border-radius: 16px;
    background: linear-gradient(180deg, #fb4b67, #a80f30);
    color: #fff;
    font-size: clamp(17px, 2.6vw, 25px);
    font-weight: 900;
    white-space: nowrap;
    cursor: pointer;
    --glow: #fb7185;
    animation: beckon 1.1s ease-in-out infinite;
  }

  /* Dock: my life, the guide and my hand */
  .dock {
    grid-area: dock;
    display: grid;
    grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
    gap: 8px 10px;
  }
  .guide {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 62px;
    padding: 7px 10px 7px 16px;
    border-radius: 12px;
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    background: var(--panel);
  }
  .guide.mine {
    border-color: var(--gold);
    background: linear-gradient(90deg, rgba(228, 181, 82, 0.24), var(--panel) 70%);
  }
  .guide.warn {
    border-color: #fb923c;
  }
  .guide-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .guide-text strong {
    font-size: 18px;
    line-height: 1.2;
  }
  .guide-text > span {
    font-size: 13.5px;
    color: #d8ccba;
  }
  .dots i {
    display: inline-block;
    width: 5px;
    height: 5px;
    margin-left: 4px;
    border-radius: 50%;
    background: currentColor;
    animation: dot 1s infinite;
  }
  .dots i:nth-child(2) {
    animation-delay: 0.15s;
  }
  .dots i:nth-child(3) {
    animation-delay: 0.3s;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-shrink: 0;
  }
  .act {
    position: relative;
    overflow: hidden;
    min-height: 46px;
    padding: 0 17px;
    border-radius: 11px;
    border: 1.5px solid rgba(255, 255, 255, 0.2);
    background: rgba(255, 255, 255, 0.07);
    color: var(--text);
    font-size: 15px;
    font-weight: 800;
    white-space: nowrap;
    cursor: pointer;
    transition: filter 0.15s, transform 0.1s;
  }
  .act small {
    display: block;
    max-width: 250px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    font-weight: 600;
    opacity: 0.85;
  }
  .act:hover:not(:disabled) {
    filter: brightness(1.12);
  }
  .act:active:not(:disabled) {
    transform: scale(0.96);
  }
  .act:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .act.main {
    border-color: #fde9a9;
    background: linear-gradient(180deg, #f6d27a, #cb932e);
    color: #1b1204;
  }
  .act.def {
    border-color: #93c5fd;
    background: linear-gradient(180deg, #4a8fe8, #1f4fa8);
  }
  .act.counting::after {
    content: '';
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.28);
    transform-origin: left;
    animation: fill var(--auto) linear both;
  }
  .clock {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    border: 3px solid var(--muted);
    font-size: 17px;
    font-weight: 900;
  }
  .clock.urgent {
    border-color: #fb3b5c;
    color: #fda4af;
    animation: dot 1s infinite;
  }

  .hand {
    --hh: clamp(104px, 21vh, 190px);
    grid-column: 1 / -1;
    display: flex;
    justify-content: center;
    gap: clamp(6px, 1.2vw, 16px);
    min-height: var(--hh);
    padding-top: 14px;
    transition: filter 0.3s;
  }
  .hand.idle {
    filter: brightness(0.6) saturate(0.7);
  }
  .hand-card {
    position: relative;
    flex-shrink: 0;
    height: var(--hh);
    width: calc(var(--hh) * 0.686);
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: none;
    color: #fff;
    cursor: pointer;
    transition: transform 0.16s, box-shadow 0.16s;
    animation: deal 0.4s calc(var(--i) * 45ms) cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
  }
  .hand:not(.idle) .hand-card:hover {
    transform: translateY(-8px);
  }
  .hand:not(.idle) .hand-card.selected {
    transform: translateY(-14px);
    box-shadow: 0 0 0 3px #ffd35c, 0 0 24px rgba(255, 190, 40, 0.7);
  }
  .hand-card.combines {
    box-shadow: 0 0 0 3px #4ade80, 0 0 20px rgba(74, 222, 128, 0.7);
  }
  .spark {
    display: none;
    position: absolute;
    top: -9px;
    right: -7px;
    width: 27px;
    height: 27px;
    border-radius: 50%;
    background: #4ade80;
    font-size: 15px;
    line-height: 27px;
  }
  .combines .spark {
    display: block;
  }
  .order {
    position: absolute;
    top: -10px;
    left: 50%;
    width: 26px;
    height: 26px;
    margin-left: -13px;
    border-radius: 50%;
    background: #ffd35c;
    color: #1b1204;
    font-weight: 900;
    line-height: 26px;
  }
  .hand-stat {
    position: absolute;
    left: 50%;
    bottom: -3px;
    transform: translateX(-50%);
    padding: 2px 8px;
    border-radius: 7px;
    background: #0a0810;
    border: 1px solid rgba(255, 255, 255, 0.26);
    font-size: clamp(11px, 1.9vh, 15px);
    font-weight: 900;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .hand-stat small {
    font-size: 0.78em;
    opacity: 0.7;
  }

  @media (max-width: 1000px) {
    .arena {
      grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
      grid-template-areas: 'head' 'main' 'dock';
      padding: 8px;
      gap: 7px;
    }
    aside {
      display: none;
    }
    aside.zoomed {
      position: fixed;
      inset: 0;
      z-index: 58;
      display: flex;
      align-items: center;
      background: rgba(4, 3, 8, 0.92);
    }
    aside.zoomed .ins-card {
      width: min(74vw, 46vh);
    }
  }
  @media (max-width: 640px) {
    header {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .rival-hand {
      display: none;
    }
    .board {
      --ch: min(26.5cqh, 24cqw);
      margin-inline: 0;
      transform: none;
    }
    .lane {
      gap: calc(var(--ch) * 0.1);
    }
    .pose.def {
      transform: rotate(90deg) scale(0.68);
    }
    .dock {
      grid-template-columns: minmax(0, 1fr);
    }
    .guide {
      flex-direction: column;
      align-items: stretch;
      min-height: 108px;
      padding: 8px 10px;
    }
    .guide-text {
      align-items: center;
      text-align: center;
    }
    .guide-text strong {
      font-size: 16px;
    }
    .actions {
      justify-content: center;
    }
    .act {
      flex: 1 1 auto;
      padding: 0 6px;
      font-size: 13.5px;
    }
    .terrain {
      border-radius: 10px;
      font-size: 11px;
      text-align: center;
      white-space: normal;
    }
    .hand-stat {
      padding: 2px 6px;
    }
    .hand-stat small {
      display: none;
    }
    .clock {
      flex-shrink: 0;
    }
    .hand {
      --hh: min(21vh, calc((100vw - 48px) / 5 / 0.686));
    }
  }

  @keyframes land {
    from { opacity: 0; transform: translateY(var(--from, 50vh)) scale(1.7); }
    70% { transform: translateY(0) scale(0.95); }
  }
  @keyframes deal {
    from { opacity: 0; transform: translate(40vw, -20vh) rotate(24deg); }
  }
  @keyframes beckon {
    50% { box-shadow: 0 0 0 3px var(--glow), 0 0 26px var(--glow); }
  }
  @keyframes shatter {
    25% { filter: brightness(4); transform: scale(1.08); }
    100% { opacity: 0; filter: brightness(2) blur(8px); transform: scale(1.4) rotate(9deg); }
  }
  @keyframes flip {
    from { transform: rotateY(180deg) scale(1.15); }
  }
  @keyframes pulse-fx {
    30% { filter: brightness(1.9); transform: scale(1.14); box-shadow: 0 0 0 4px var(--fx), 0 0 44px var(--fx); }
  }
  @keyframes shake {
    20% { transform: translate(-9px, 4px); }
    40% { transform: translate(8px, -5px); }
    60% { transform: translate(-6px, 3px); }
    80% { transform: translate(4px, -2px); }
  }
  @keyframes dot {
    50% { opacity: 0.25; }
  }
  @keyframes fill {
    from { transform: scaleX(0); }
  }
</style>
