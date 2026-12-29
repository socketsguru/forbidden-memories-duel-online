<script lang="ts">
  import { computeStats, getCard, isMonster, starBeatenBy } from '@shared/catalog';
  import { TURN_DURATION_MS } from '@shared/pacing';
  import type { ClientMessage } from '@shared/protocol';
  import type { PlayerView, SanitizedMagicTrapSlot, SanitizedMonsterSlot } from '@shared/types';
  import { type Director, slotKey } from '../lib/director.svelte';
  import { canActivateSet, findFusable, forecastBattle, missingTributes, monsterStats } from '../lib/duel-helpers';
  import { cardName, describeEffect, describeTerrain, starName, terrainName, typeName } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import { playSound, soundSettings, toggleMuted } from '../lib/sound.svelte';
  import CardView from './CardView.svelte';
  import FieldFx from './FieldFx.svelte';
  import EndScreen from './EndScreen.svelte';
  import LightSwords from './LightSwords.svelte';
  import LpMeter from './LpMeter.svelte';
  import Stage from './Stage.svelte';
  import StarIcon from './StarIcon.svelte';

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
  const SOFT_AUTO_END_MS = 8000;
  const CLOCK_URGENT_SECONDS = 10;
  const DRAG_START_PX = 9;
  const HOLD_TO_VIEW_MS = 450;
  const SPIN_MS = 1200;
  const SWORDS_ID = 348;

  type Zone = 'monsters' | 'magicTraps';

  let selectedHand = $state<number[]>([]);
  /** Where the selected card was put, while the player decides which side faces up. */
  let placing = $state<{ zone: Zone; slot: number } | null>(null);
  let drag = $state<{ idx: number; startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);
  /** My card on the board that is showing its options. */
  let focus = $state<{ zone: Zone; slot: number } | null>(null);
  /** Every touch restarts the countdown that ends an idle turn. */
  let touches = $state(0);
  let viewedId = $state<number | null>(null);
  let hoveredId = $state<number | null>(null);
  let arenaEl = $state<HTMLElement>();
  let boardEl = $state<HTMLElement>();
  let confirmingExit = $state(false);
  let now = $state(Date.now());

  const me = $derived(view.players[view.yourSeat]);
  const oppSeat = $derived<0 | 1>(view.yourSeat === 0 ? 1 : 0);
  const opp = $derived(view.players[oppSeat]);
  const myTurn = $derived(view.status === 'active' && view.activeSeat === view.yourSeat);
  const canAct = $derived(myTurn && !director.busy && !awaitingServer);
  const playStep = $derived(view.phase === 'play' && !view.playedThisTurn);
  const canPlay = $derived(canAct && playStep);
  const canBattle = $derived(view.turnNumber > 1 && me.remainingTurnsNoAttack === 0);
  const handIsLive = $derived(canPlay && placing === null);
  const oppIsOpen = $derived(opp.monsters.every((m) => m === null));

  $effect(() => {
    void view.gameId;
    void view.turnNumber;
    focus = null;
  });

  $effect(() => {
    void view.turnNumber;
    void view.playedThisTurn;
    void view.gameId;
    selectedHand = [];
    placing = null;
    drag = null;
  });

  $effect(() => {
    document.body.dataset.terrain = view.terrain;
    return () => {
      document.body.dataset.terrain = 'normal';
    };
  });

  // --- The table turns half a circle with every turn, so whoever plays always has their cards in front ---
  const turned = $derived(view.activeSeat !== view.yourSeat);
  let wasTurned: boolean | null = null;
  $effect(() => {
    const changed = wasTurned !== null && wasTurned !== turned;
    wasTurned = turned;
    if (!changed || !boardEl || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The rows have already swapped places: starting half a circle back looks exactly like before the swap
    const tilt = getComputedStyle(boardEl).getPropertyValue('--tilt');
    const timing = { duration: SPIN_MS, easing: 'cubic-bezier(0.5, 0, 0.25, 1)' };
    boardEl.animate(
      [
        { transform: `rotateX(${tilt}) rotateZ(180deg) scale(1)` },
        { transform: `rotateX(calc(${tilt} + 14deg)) rotateZ(90deg) scale(0.66)` },
        { transform: `rotateX(${tilt}) rotateZ(0deg) scale(1)` },
      ],
      timing
    );
    // Cards turn the other way at the same pace, so they can be read all along
    for (const el of boardEl.querySelectorAll('.field-card, .spot, .middle > *')) {
      el.animate({ rotate: ['-180deg', '0deg'] }, timing);
    }
  });

  $effect(() => {
    if (director.shakes === 0) return;
    arenaEl?.animate(
      { transform: ['none', 'translate(-9px, 4px)', 'translate(8px, -5px)', 'translate(-6px, 3px)', 'none'] },
      { duration: 380, easing: 'ease-out' }
    );
  });

  // --- Turn clock ---
  $effect(() => {
    if (turnEndsAt === null) return;
    now = Date.now();
    const id = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(id);
  });
  // The deadline already includes the animations still to be shown, hence the upper limit
  const clampSeconds = (seconds: number) => Math.max(0, Math.min(TURN_DURATION_MS / 1000, Math.ceil(seconds)));
  const secondsLeft = $derived(turnEndsAt === null ? null : clampSeconds((turnEndsAt - now) / 1000));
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

  // --- Step 1: choose cards, put them on the board, and only then decide which side faces up ---
  const selectedIds = $derived(selectedHand.map((i) => hand[i]?.cardId).filter((id) => id !== undefined));
  const fusable = $derived(findFusable(hand.map((h) => h.cardId), me));
  const hasSelection = $derived(canPlay && selectedIds.length > 0);
  const bringsMonster = $derived(selectedIds.some(isMonster));
  const mtFull = $derived(me.magicTraps.every((m) => m !== null));
  const single = $derived(selectedIds.length === 1 ? getCard(selectedIds[0]) : null);
  const missing = $derived(single?.category === 'ritual' ? missingTributes(single.id, me) : []);

  function canPlace(zone: Zone, slot: number): boolean {
    if (!hasSelection) return false;
    // Own monsters accept any card: that is how fusions and equips on the board work
    if (zone === 'monsters') return bringsMonster || me.monsters[slot] !== null;
    return !bringsMonster && (mtFull || me.magicTraps[slot] === null);
  }

  function selectHandCard(idx: number) {
    if (!canPlay) return;
    focus = null;
    placing = null;
    const isSelected = selectedHand.includes(idx);
    playSound(isSelected ? 'untap' : 'tap');
    selectedHand = isSelected ? selectedHand.filter((i) => i !== idx) : [...selectedHand, idx];
  }

  function place(zone: Zone, slot: number) {
    if (!canPlace(zone, slot)) return;
    playSound('set');
    placing = { zone, slot };
    const joinsMonster = zone === 'monsters' && me.monsters[slot] !== null;
    // Fusions are always seen, and traps and equips can only wait face down
    if (joinsMonster || !single) confirmPlacement(bringsMonster || joinsMonster);
    else if (single.category === 'trap' || single.category === 'equip') confirmPlacement(false);
  }

  function confirmPlacement(faceUp: boolean) {
    if (!canPlay || !placing) return;
    const { zone, slot } = placing;
    onSend({
      type: 'play',
      handIndices: selectedHand,
      targetSlot: zone === 'monsters' ? slot : null,
      mtSlot: zone === 'magicTraps' ? slot : null,
      mode: (zone === 'monsters' && me.monsters[slot]?.mode) || 'atk',
      faceUp,
    });
    placing = null;
  }

  // --- Dragging a hand card onto the board does the same as tapping card and slot ---
  function startDrag(event: PointerEvent, idx: number) {
    if (!handIsLive || event.button !== 0) return;
    drag = { idx, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false };
  }

  function moveDrag(event: PointerEvent) {
    if (!drag) return;
    const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_START_PX;
    if (moved) clearTimeout(holdTimer);
    if (moved && !drag.moved && !selectedHand.includes(drag.idx)) selectHandCard(drag.idx);
    drag = { ...drag, x: event.clientX, y: event.clientY, moved };
  }

  /** A drag also ends in a click on the same card; that one must not deselect it. */
  let dragJustEnded = false;
  function tapHandCard(idx: number) {
    if (!dragJustEnded) selectHandCard(idx);
  }

  function endDrag(event: PointerEvent) {
    clearTimeout(holdTimer);
    if (!drag) return;
    const { moved, idx } = drag;
    drag = null;
    if (!moved) return;
    dragJustEnded = true;
    setTimeout(() => (dragJustEnded = false));
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const cell = target?.closest<HTMLElement>('[data-cell]')?.dataset.cell?.split('-');
    if (cell && Number(cell[1]) === view.yourSeat && canPlace(cell[0] as Zone, Number(cell[2]))) {
      place(cell[0] as Zone, Number(cell[2]));
    } else if (!target?.closest('.hand')) {
      selectedHand = selectedHand.filter((i) => i !== idx);
    }
  }

  // --- Step 2: battle. The player picks both the attacker and the target ---
  const isReady = (m: SanitizedMonsterSlot | null) => m !== null && m.mode === 'atk' && !m.attackedThisTurn;
  const canAttackNow = $derived(canAct && !playStep && canBattle);
  const readySlots = $derived(canAttackNow ? me.monsters.flatMap((m, slot) => (isReady(m) ? [slot] : [])) : []);
  const attackerSlot = $derived(focus?.zone === 'monsters' && readySlots.includes(focus.slot) ? focus.slot : null);
  const attacker = $derived(attackerSlot === null ? null : me.monsters[attackerSlot]);
  const forecasts = $derived(opp.monsters.map((m) => (attacker && m ? forecastBattle(view, attacker, m) : null)));

  function attackTarget(targetSlot: number | 'direct') {
    if (attackerSlot === null) return;
    onSend({ type: 'attack', attackerSlot, targetSlot });
    focus = null;
  }

  /** A monster that just stood up to fight stays selected, so the next tap is already the target. */
  function togglePosition(slot: number) {
    if (me.monsters[slot]?.mode === 'atk') focus = null;
    onSend({ type: 'toggle_position', slot });
  }

  /** One kind of tap for every card of mine on the board: it opens its options, unless a card from the hand is waiting to join it. */
  function tapOwnCard(zone: Zone, slot: number) {
    if (canPlace(zone, slot)) {
      place(zone, slot);
    } else if (canAct && !hasSelection) {
      playSound('tap');
      focus = focus?.zone === zone && focus.slot === slot ? null : { zone, slot };
    }
  }

  function tapRivalMonster(slot: number) {
    if (attackerSlot === null && readySlots.length === 1) focus = { zone: 'monsters', slot: readySlots[0] };
    else if (attackerSlot !== null) attackTarget(slot);
    else viewedId = opp.monsters[slot]?.cardId ?? null;
  }

  function activateSet(slot: number) {
    focus = null;
    onSend({ type: 'activate_set', mtSlot: slot });
  }

  // --- The guardian star is chosen after seeing the monster, so it never spoils a fusion ---
  const starSlot = $derived(canAct ? me.monsters.findIndex((m) => m?.starOpen) : -1);
  const starMonster = $derived(starSlot === -1 ? null : me.monsters[starSlot]);

  // --- Any card can be seen big: right click, or hold it. Hovering only names it in the guide ---
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  const cardUnder = (event: Event) => (event.target as Element).closest<HTMLElement>('[data-card]')?.dataset;

  function viewCard(id: string | undefined): boolean {
    if (!id) return false;
    clearTimeout(holdTimer);
    drag = null;
    viewedId = Number(id);
    return true;
  }

  function touchArena(event: PointerEvent) {
    touches++;
    clearTimeout(holdTimer);
    const id = cardUnder(event)?.card;
    if (id && event.button === 0) holdTimer = setTimeout(() => viewCard(id), HOLD_TO_VIEW_MS);
    if (focus && !(event.target as Element).closest('.slot, .direct, .guide')) focus = null;
  }

  function hover(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    const card = cardUnder(event);
    hoveredId = card?.card && card.hidden === undefined ? Number(card.card) : null;
  }

  function endTurn() {
    if (canAct) onSend({ type: 'end_turn' });
  }

  // --- Ending the turn by itself when there is nothing left to do ---
  const hasOptionalMoves = $derived(
    me.monsters.some((m) => m && !m.attackedThisTurn) ||
      me.magicTraps.some((mt) => mt?.cardId != null && canActivateSet(mt.cardId, me))
  );
  const autoEndMs = $derived.by(() => {
    if (!canAct || playStep || readySlots.length > 0 || confirmingExit || viewedId !== null) return null;
    return hasOptionalMoves ? SOFT_AUTO_END_MS : AUTO_END_MS;
  });
  $effect(() => {
    void touches;
    if (autoEndMs === null) return;
    const timer = setTimeout(endTurn, autoEndMs);
    return () => clearTimeout(timer);
  });

  // --- The guide always answers "what now?" or "who are we waiting for?" ---
  const guide = $derived.by((): { title: string; detail?: string; waiting?: boolean } => {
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
      // My hidden cards keep their secret; seeing them again is up to me
      const name = attacker.faceUp ? cardName(attacker.cardId!) : null;
      return oppIsOpen
        ? { title: t.guide.openField, detail: name ?? undefined }
        : { title: t.guide.chooseTarget, detail: name === null ? undefined : t.guide.attacksWith(name) };
    }
    if (readySlots.length > 0) return { title: t.guide.chooseAttacker, detail: t.guide.chooseAttackerHint };
    if (starMonster) return { title: t.guide.chooseStar, detail: t.guide.chooseStarHint };
    if (me.remainingTurnsNoAttack > 0) return { title: t.guide.sealed(me.remainingTurnsNoAttack), detail: t.guide.sealedHint };
    if (hasOptionalMoves) return { title: t.guide.endingTurn, detail: t.guide.endingTurnHint };
    if (view.turnNumber === 1) return { title: t.guide.firstTurn };
    return { title: t.guide.endingTurn };
  });

  function playGuide(): { title: string; detail?: string } {
    if (!hasSelection) {
      const hurry = secondsLeft !== null && secondsLeft <= CLOCK_URGENT_SECONDS;
      return { title: t.guide.chooseCard, detail: hurry ? t.guide.chooseCardHurry : t.guide.chooseCardHint };
    }
    if (placing) return { title: t.guide.chooseFace };
    if (!single) return { title: t.guide.placeCards(selectedIds.length), detail: t.guide.placeCardsHint };
    return {
      title: t.guide.placeCard,
      detail: summarize(single.id),
    };
  }

  /** One line with everything the original showed under the hand. */
  function summarize(cardId: number): string {
    const card = getCard(cardId);
    if (card.category !== 'monster') return `${card.name}: ${describeEffect(cardId)}`;
    const { atk, def } = computeStats(view.terrain, cardId);
    return `${card.name} · ${typeName(card.type)} · ⚔ ${atk} 🛡 ${def} · ${card.stars.map(starName).join(' / ')}`;
  }

  const viewed = $derived(viewedId === null ? null : getCard(viewedId));
</script>

{#snippet dropZone(zone: Zone, slot: number)}
  <button class="drop" onclick={() => place(zone, slot)} aria-label={t.actions.placeHere}>
    {#if placing?.zone === zone && placing.slot === slot && single}
      <CardView cardId={single.id} />
    {/if}
  </button>
{/snippet}

{#snippet monster(mon: SanitizedMonsterSlot | null, slot: number, mine: boolean)}
  {@const seat = mine ? view.yourSeat : oppSeat}
  {@const cell = slotKey({ seat, slot })}
  {@const forecast = mine ? null : forecasts[slot]}
  {@const focused = mine && canAct && focus?.zone === 'monsters' && focus.slot === slot}
  <div class="slot" class:raised={focused} data-cell={cell}>
    {#if mon}
      {@const stats = mon.faceUp ? monsterStats(view.terrain, mon) : null}
      {@const inDefense = mon.mode === 'def'}
      {#key mon.uid}
        <button
          class="field-card {director.slotFx[cell] ?? ''}"
          class:rival={!mine}
          class:spent={mon.attackedThisTurn && view.activeSeat === seat}
          class:focused
          class:open={mine && hasSelection}
          class:target={forecast !== null}
          data-card={mon.cardId}
          data-hidden={mon.faceUp ? undefined : ''}
          onclick={() => (mine ? tapOwnCard('monsters', slot) : tapRivalMonster(slot))}
        >
          <span class="pose" class:def={inDefense}><CardView cardId={mon.cardId} faceDown={!mon.faceUp} /></span>
          {#if mon.faceUp && mon.guardianStar}<span class="star-tag"><StarIcon star={mon.guardianStar} /></span>{/if}
          {#if stats}
            <span class="stat" class:up={stats.delta > 0} class:down={stats.delta < 0}>
              {inDefense ? '🛡' : '⚔'} {inDefense ? stats.def : stats.atk}
            </span>
          {/if}
          {#if forecast}<span class="badge {forecast.tone}">{forecast.label}</span>{/if}
        </button>
      {/key}
      {#if focused}
        <div class="options">
          {#if !mon.attackedThisTurn}
            <button onclick={() => togglePosition(slot)}>{inDefense ? `⚔ ${t.actions.attack}` : `🛡 ${t.actions.defend}`}</button>
          {/if}
          <button onclick={() => (viewedId = mon.cardId)}>👁 {t.actions.look}</button>
        </div>
      {/if}
    {:else if mine && canPlace('monsters', slot)}
      {@render dropZone('monsters', slot)}
    {/if}
  </div>
{/snippet}

{#snippet magic(card: SanitizedMagicTrapSlot | null, slot: number, mine: boolean)}
  {@const cell = slotKey({ seat: mine ? view.yourSeat : oppSeat, slot }, 'magicTraps')}
  {@const focused = mine && canAct && focus?.zone === 'magicTraps' && focus.slot === slot}
  <div class="slot small" class:raised={focused} data-cell={cell}>
    {#if card}
      {#key card.uid}
        <button
          class="field-card {director.slotFx[cell] ?? ''}"
          class:rival={!mine}
          class:open={mine && canPlace('magicTraps', slot)}
          class:focused
          disabled={!mine}
          data-card={card.cardId}
          data-hidden={card.faceUp ? undefined : ''}
          onclick={() => tapOwnCard('magicTraps', slot)}
        >
          <span class="pose"><CardView cardId={card.cardId} faceDown={!card.faceUp} /></span>
        </button>
      {/key}
      {#if focused && card.cardId !== null}
        <div class="options">
          {#if canActivateSet(card.cardId, me)}
            <button onclick={() => activateSet(slot)}>✨ {t.actions.activate}</button>
          {/if}
          <button onclick={() => (viewedId = card.cardId)}>👁 {t.actions.look}</button>
        </div>
      {/if}
    {:else if mine && canPlace('magicTraps', slot)}
      {@render dropZone('magicTraps', slot)}
    {/if}
  </div>
{/snippet}

<svelte:window
  onkeydown={(e) => e.key === 'Escape' && (viewedId = focus = null)}
  onpointermove={moveDrag}
  onpointerup={endDrag}
  onpointercancel={() => {
    clearTimeout(holdTimer);
    drag = null;
  }}
/>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="arena"
  bind:this={arenaEl}
  onpointerdown={touchArena}
  onpointerover={hover}
  oncontextmenu={(e) => viewCard(cardUnder(e)?.card) && e.preventDefault()}
>
  <header>
    <LpMeter
      player={opp}
      mine={false}
      active={!myTurn && view.status === 'active'}
      connected={view.connected[oppSeat]}
      hurt={director.lpHit?.seat === oppSeat && director.lpHit.delta < 0}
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
    <div class="board" class:turned bind:this={boardEl}>
      <div class="surface">
        {#key view.terrain}
          <div class="ground" style="background-image: url(/terrain/{view.terrain}.webp)"></div>
        {/key}
      </div>
      <div class="edge near"></div>
      <div class="edge far"></div>
      <div class="edge left"></div>
      <div class="edge right"></div>
      <div class="lane">{#each opp.magicTraps as card, i}{@render magic(card, i, false)}{/each}</div>
      <div class="lane" data-cell="side-{oppSeat}">
        {#each opp.monsters as mon, i}{@render monster(mon, i, false)}{/each}
        <LightSwords turns={opp.remainingTurnsNoAttack} />
      </div>
      <div class="middle">
        {#if view.terrain !== 'normal'}
          <span class="terrain"><b>{terrainName(view.terrain)}</b> {describeTerrain(view.terrain)}</span>
        {/if}
        {#each [opp, me].filter((p) => p.remainingTurnsNoAttack > 0) as sealed}
          <span class="terrain"><b>{cardName(SWORDS_ID)}</b> · {t.duel.turnsLeft(sealed.remainingTurnsNoAttack)}</span>
        {/each}
      </div>
      <div class="lane" data-cell="side-{view.yourSeat}">
        {#each me.monsters as mon, i}{@render monster(mon, i, true)}{/each}
        <LightSwords turns={me.remainingTurnsNoAttack} />
      </div>
      <div class="lane">{#each me.magicTraps as card, i}{@render magic(card, i, true)}{/each}</div>
    </div>
    {#if director.lpHit}
      {#key director.lpHit.id}
        <div class="lp-number" class:gain={director.lpHit.delta > 0}>
          {director.lpHit.delta > 0 ? '+' : '−'}{Math.abs(director.lpHit.delta)}
        </div>
      {/key}
    {/if}
    {#if attacker && oppIsOpen}
      <button class="direct" onclick={() => attackTarget('direct')}>
        ⚔ {t.actions.directAttack} <b>−{monsterStats(view.terrain, attacker)!.atk}</b>
      </button>
    {/if}
    {#if placing && single && canPlay}
      {@const isMon = isMonster(single.id)}
      <button class="veil" onclick={() => (placing = null)} aria-label={t.common.cancel}></button>
      <div class="faces" role="dialog" aria-label={t.guide.chooseFace}>
        <button disabled={missing.length > 0} onclick={() => confirmPlacement(true)}>
          <span class="face"><CardView cardId={single.id} /></span>
          <strong>{t.actions.faceUp}</strong>
          <small>
            {#if missing.length > 0}{t.guide.missingTributes(missing.join(', '))}
            {:else}{isMon ? t.actions.rivalSees : t.actions.activatesNow}{/if}
          </small>
        </button>
        <button onclick={() => confirmPlacement(false)}>
          <span class="face"><CardView cardId={null} /></span>
          <strong>{t.actions.faceDown}</strong>
          <small>{isMon ? t.actions.rivalDoesNotSee : t.actions.savedForLater}</small>
        </button>
      </div>
    {/if}
  </main>

  <section class="dock">
    <LpMeter
      player={me}
      mine
      active={myTurn}
      connected={view.connected[view.yourSeat]}
      hurt={director.lpHit?.seat === view.yourSeat && director.lpHit.delta < 0}
    />

    <div class="guide" class:mine={myTurn}>
      <div class="guide-text" aria-live="polite">
        <strong>{guide.title}{#if guide.waiting}<span class="dots"><i></i><i></i><i></i></span>{/if}</strong>
        {#if hoveredId !== null}<span>{summarize(hoveredId)}</span>
        {:else if guide.detail}<span>{guide.detail}</span>{/if}
      </div>

      <div class="actions">
        {#if secondsLeft !== null && view.status === 'active'}
          <span
            class="clock"
            class:urgent={secondsLeft <= CLOCK_URGENT_SECONDS}
            style="--left: {(secondsLeft * 1000) / TURN_DURATION_MS}"
            title={t.guide.timeLeft}
          >
            <b>{secondsLeft}</b>
          </span>
        {/if}
        {#if starMonster?.cardId != null && !attacker}
          <div class="stars" role="group" aria-label={t.guide.chooseStar}>
            {#each getCard(starMonster.cardId).stars as star}
              <button
                class:chosen={star === starMonster.guardianStar}
                onclick={() => onSend({ type: 'choose_star', slot: starSlot, star })}
              >
                <StarIcon {star} /> {starName(star)}
                <small>{t.actions.starBeats(starName(starBeatenBy(star)))}</small>
              </button>
            {/each}
          </div>
        {/if}
        {#if canAct && !playStep}
          <button
            class="act end"
            class:main={readySlots.length === 0}
            class:ghost={readySlots.length > 0}
            onclick={endTurn}
          >
            {t.actions.endTurn}
            {#if autoEndMs !== null}
              {#key touches}<i class="countdown" style="--auto: {autoEndMs}ms"></i>{/key}
            {/if}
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
          class:fusable={canPlay && fusable[idx]}
          class:dragging={drag?.moved && drag.idx === idx}
          style="--i: {idx}"
          onpointerdown={(e) => startDrag(e, idx)}
          onclick={() => tapHandCard(idx)}
          data-card={cardId}
        >
          <CardView {cardId} />
          {#if order >= 0 && selectedHand.length > 1}<span class="order">{order + 1}</span>{/if}
          <span class="hand-stat" class:up={stats && stats.delta > 0} class:down={stats && stats.delta < 0}>
            {#if stats}{stats.atk}<small>/{stats.def}</small>
            {:else if card.category !== 'monster'}{t.categories[card.category]}{/if}
          </span>
        </button>
      {/each}
    </div>
  </section>

  {#if drag?.moved && hand[drag.idx]}
    <div class="drag-ghost" style="left: {drag.x}px; top: {drag.y}px"><CardView cardId={hand[drag.idx].cardId} /></div>
  {/if}

  {#if viewed}
    <button class="viewer" onclick={() => (viewedId = null)} aria-label={t.duel.closeCard}>
      <span class="view-card"><CardView cardId={viewed.id} size="large" /></span>
      <strong>{cardName(viewed.id)}</strong>
      {#if viewed.category === 'monster'}
        {@const stats = computeStats(view.terrain, viewed.id)}
        <span>{typeName(viewed.type)} &nbsp; <b>⚔ {stats.atk} &nbsp; 🛡 {stats.def}</b></span>
        <span class="view-stars">
          {#each viewed.stars as star}<span><StarIcon {star} /> {starName(star)}</span>{/each}
        </span>
      {:else}
        <span>{describeEffect(viewed.id)}</span>
      {/if}
    </button>
  {/if}

  <FieldFx scene={director.fieldFx} />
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
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
    grid-template-areas: 'head' 'main' 'dock';
    gap: 8px;
    padding: 10px;
    overflow: hidden;
  }

  /* A card seen big, only when the player asks for it */
  .viewer {
    position: fixed;
    inset: 0;
    z-index: 58;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border: 0;
    background: rgba(4, 3, 8, 0.88);
    color: var(--text);
    font-size: 17px;
    cursor: pointer;
    animation: appear 0.15s ease-out;
  }
  .viewer strong {
    font-size: 24px;
    color: var(--gold);
  }
  .view-card {
    --vh: min(66vh, 118vw);
    height: var(--vh);
    width: calc(var(--vh) * 0.686);
    margin-bottom: 10px;
    animation: turn-over 0.35s cubic-bezier(0.2, 0.8, 0.3, 1);
  }
  .view-stars {
    display: flex;
    gap: 16px;
    color: #ffe08a;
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
    width: 22px;
    height: 32px;
    margin-right: -6px;
    border-radius: 2px;
    background: url(/card-back.webp) center / cover;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.6);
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
    display: grid;
    place-items: center;
    perspective: 1150px;
    perspective-origin: 50% 22%;
  }
  /* A thick slab seen from above, like the original table. Everything on it lives in the same 3D space */
  .board {
    --tilt: 30deg;
    --ch: min(27cqh, 17.4cqw);
    --cw: calc(var(--ch) * 0.686);
    --thick: calc(var(--ch) * 0.42);
    position: relative;
    width: min(94cqw, calc(var(--ch) * 6.5));
    height: 103cqh;
    margin-top: -13cqh;
    padding-block: calc(var(--ch) * 0.08);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    transform-style: preserve-3d;
    transform: rotateX(var(--tilt));
    /* The slab and the zones share one plane, where the browser cannot tell which is on top: only cards react */
    pointer-events: none;
  }
  .field-card,
  .drop,
  .options {
    pointer-events: auto;
  }
  .turned {
    flex-direction: column-reverse;
  }
  .turned .lane {
    flex-direction: row-reverse;
  }
  .turned .ground {
    rotate: 180deg;
  }
  .surface {
    position: absolute;
    inset: 0;
    overflow: hidden;
    border: 2px solid var(--slot-border);
    background: var(--mat-bg);
    box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.45), 0 0 60px var(--terrain-glow);
  }
  .edge {
    position: absolute;
    inset: 100% 0 auto;
    height: var(--thick);
    transform-origin: top;
    transform: rotateX(-90deg);
    border: 2px solid rgba(0, 0, 0, 0.5);
    border-top-color: var(--accent);
    background:
      linear-gradient(180deg, rgba(255, 255, 255, 0.16), transparent 22%, rgba(0, 0, 0, 0.55)),
      repeating-linear-gradient(90deg, transparent 0 calc(10% - 3px), rgba(0, 0, 0, 0.5) calc(10% - 3px) 10%),
      color-mix(in srgb, var(--accent) 38%, #1a130d);
  }
  .near {
    box-shadow: 0 30px 60px 20px rgba(0, 0, 0, 0.6);
  }
  .far {
    inset: 0 0 auto;
  }
  .left,
  .right {
    inset: 0 auto 0 0;
    width: var(--thick);
    height: auto;
    transform-origin: left;
    transform: rotateY(90deg);
    background: color-mix(in srgb, var(--accent) 22%, #120d09);
  }
  .right {
    left: 100%;
  }
  .ground {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center;
    filter: brightness(1.45) saturate(1.1);
    animation: spread 1.1s ease-out;
  }
  .lane {
    position: relative;
    display: flex;
    justify-content: center;
    gap: calc(var(--ch) * 0.5);
    transform-style: preserve-3d;
  }
  .slot {
    position: relative;
    width: var(--cw);
    height: var(--ch);
    border-radius: 6px;
    border: 1.5px solid var(--slot-border);
    background: var(--slot-bg);
    box-shadow: inset 0 3px 10px rgba(0, 0, 0, 0.6);
    transform-style: preserve-3d;
  }
  .slot.small {
    width: calc(var(--cw) * 0.62);
    height: calc(var(--ch) * 0.62);
    margin-inline: calc(var(--cw) * 0.19);
  }
  .middle {
    position: relative;
    width: 88%;
    min-height: 2px;
    background: linear-gradient(90deg, transparent, var(--accent), transparent);
    display: flex;
    gap: 10px;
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

  /* Cards float a little over the slab: the gap and the shadow give them weight */
  .field-card {
    position: absolute;
    inset: 0;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    color: #fff;
    cursor: pointer;
    transform-style: preserve-3d;
    transform: translateZ(6px);
    transition: transform 0.22s ease-out;
    animation: land 0.6s cubic-bezier(0.3, 0.9, 0.4, 1) backwards;
  }
  .field-card:disabled {
    cursor: default;
  }
  .field-card.rival {
    --spin: -180deg;
  }
  .pose {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 5% / 3.5%;
    box-shadow: 0 2px 0 #7d6a48, 0 4px 0 #3c3122, 0 13px 14px rgba(0, 0, 0, 0.75);
    transition: transform 0.35s, filter 0.3s;
  }
  .pose.def {
    transform: rotate(90deg) scale(0.86);
    box-shadow: 2px 0 0 #7d6a48, 4px 0 0 #3c3122, 13px 0 14px rgba(0, 0, 0, 0.75);
  }
  .spent .pose {
    filter: brightness(0.55) saturate(0.6);
  }
  .stat,
  .badge {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    border-radius: 7px;
  }
  .stat,
  .badge,
  .star-tag {
    pointer-events: none;
  }
  .stat {
    bottom: -9px;
    z-index: 2;
    padding: 3px 8px;
    background: #0a0810;
    border: 1px solid rgba(255, 255, 255, 0.3);
    color: #fff;
    font-size: clamp(11px, 2.6cqh, 15px);
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .star-tag {
    position: absolute;
    top: -7px;
    left: -7px;
    display: grid;
    place-items: center;
    width: 1.75em;
    height: 1.75em;
    border-radius: 50%;
    background: #14101c;
    border: 1px solid var(--gold);
    color: #ffe08a;
    font-size: clamp(10px, 2.4cqh, 14px);
  }
  .up {
    color: var(--buff) !important;
  }
  .down {
    color: var(--debuff) !important;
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
  .focused {
    transform: translateZ(calc(var(--ch) * 0.28));
  }
  .focused .pose {
    outline: 3px solid #ffd35c;
    outline-offset: 1px;
  }
  .raised {
    z-index: 5;
  }
  /* The options lie right on the card they belong to */
  .options {
    position: absolute;
    left: 50%;
    top: 50%;
    z-index: 6;
    display: flex;
    flex-direction: column;
    gap: 6px;
    transform: translate(-50%, -50%) translateZ(calc(var(--ch) * 0.4));
    animation: appear 0.14s ease-out;
  }
  .options button {
    min-height: 40px;
    padding: 0 15px;
    border: 2px solid #ffe7ae;
    border-radius: 10px;
    background: #1c1428;
    color: #fff;
    font-size: 15.5px;
    font-weight: 800;
    white-space: nowrap;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.75);
    cursor: pointer;
  }
  .options button:first-child:not(:only-child) {
    background: linear-gradient(180deg, #f6d27a, #cb932e);
    color: #1b1204;
  }
  .options button:hover {
    filter: brightness(1.15);
  }
  .target {
    box-shadow: 0 0 0 2px #fb7185;
  }
  .open {
    box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
  }
  .drop {
    position: absolute;
    inset: 0;
    padding: 0;
    border: 2px solid rgba(255, 255, 255, 0.55);
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.12);
    cursor: pointer;
  }
  .drop:hover {
    background: rgba(255, 255, 255, 0.28);
  }

  /* Face up or face down, once the card is on the board */
  .veil {
    position: absolute;
    inset: 0;
    z-index: 8;
    border: 0;
    border-radius: 18px;
    background: rgba(5, 3, 10, 0.6);
  }
  .faces {
    position: absolute;
    left: 50%;
    top: 50%;
    z-index: 9;
    display: flex;
    gap: 14px;
    transform: translate(-50%, -50%);
  }
  .faces button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    width: min(168px, 43cqw);
    padding: 12px 10px;
    border: 2px solid var(--gold-dim);
    border-radius: 14px;
    background: #16111f;
    color: var(--text);
    cursor: pointer;
  }
  .faces button:hover:not(:disabled) {
    border-color: var(--gold);
  }
  .faces button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .faces small {
    color: #d8ccba;
    font-size: 12.5px;
  }
  .face {
    --fh: min(150px, 44cqh);
    height: var(--fh);
    width: calc(var(--fh) * 0.686);
    margin-bottom: 6px;
  }
  .stars {
    display: flex;
    gap: 6px;
  }
  .stars button {
    padding: 4px 12px;
    border: 1.5px solid rgba(255, 255, 255, 0.2);
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.06);
    color: var(--text);
    font-size: 15px;
    font-weight: 800;
    white-space: nowrap;
    cursor: pointer;
  }
  .stars small {
    display: block;
    font-size: 11.5px;
    font-weight: 600;
    opacity: 0.8;
  }
  .stars .chosen {
    border-color: var(--gold);
    background: rgba(228, 181, 82, 0.28);
    color: #ffe08a;
  }
  .drag-ghost {
    position: fixed;
    z-index: 50;
    width: 92px;
    height: 134px;
    margin: -67px 0 0 -46px;
    pointer-events: none;
    filter: drop-shadow(0 14px 20px rgba(0, 0, 0, 0.8));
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
  .lp-number {
    position: absolute;
    left: 50%;
    top: 42%;
    z-index: 57;
    font-size: clamp(56px, 13vmin, 130px);
    font-weight: 900;
    line-height: 1;
    white-space: nowrap;
    color: #ffe45c;
    -webkit-text-stroke: 2px #3a1500;
    text-shadow: 0 5px 0 #6b2a00, 0 0 34px rgba(255, 90, 0, 0.9);
    pointer-events: none;
    animation: lp-number 1.05s ease-out both;
  }
  .lp-number.gain {
    color: #a7ff9e;
    -webkit-text-stroke-color: #06310c;
    text-shadow: 0 5px 0 #0d5a1c, 0 0 34px rgba(90, 255, 120, 0.8);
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
  }

  /* Dock: my life, the guide and my hand */
  .dock {
    grid-area: dock;
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
    gap: 8px 10px;
  }
  .guide {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 68px;
    padding: 7px 10px 7px 16px;
    border-radius: 12px;
    border: 1.5px solid rgba(255, 255, 255, 0.12);
    background: var(--panel);
  }
  .guide.mine {
    border-color: var(--gold);
    background: linear-gradient(90deg, rgba(228, 181, 82, 0.24), var(--panel) 70%);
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
  /* One line only: a guide that grew while hovering would move the whole board */
  .guide-text > span {
    overflow: hidden;
    font-size: 13.5px;
    color: #d8ccba;
    text-overflow: ellipsis;
    white-space: nowrap;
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
  .countdown {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.28);
    pointer-events: none;
    transform-origin: left;
    animation: fill var(--auto) linear both;
  }
  .clock {
    --ring: var(--gold);
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 50px;
    height: 50px;
    border-radius: 50%;
    background: conic-gradient(var(--ring) calc(var(--left) * 360deg), rgba(255, 255, 255, 0.14) 0);
    font-size: 18px;
    font-variant-numeric: tabular-nums;
  }
  .clock b {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #14101c;
  }
  .clock.urgent {
    --ring: #fb3b5c;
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
    touch-action: none;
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
  /* Keeps the pointer inside when the card rises, or it would drop and rise again without end */
  .hand-card::after {
    content: '';
    position: absolute;
    inset: 0 0 -18px;
  }
  .hand:not(.idle) .hand-card:hover {
    transform: translateY(-8px);
  }
  .hand:not(.idle) .hand-card.selected {
    transform: translateY(-14px);
    box-shadow: 0 0 0 3px #ffd35c, 0 0 24px rgba(255, 190, 40, 0.7);
  }
  .hand-card.fusable:not(.selected) {
    box-shadow: 0 0 0 2px rgba(74, 222, 128, 0.75), 0 0 12px rgba(74, 222, 128, 0.35);
  }
  .hand-card.dragging {
    opacity: 0.35;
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
      padding: 8px;
      gap: 7px;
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
      --tilt: 20deg;
      --ch: min(25.5cqh, 23.5cqw);
      width: 95cqw;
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
    .guide-text > span {
      white-space: normal;
    }
    .guide-text strong {
      font-size: 16px;
    }
    .actions {
      justify-content: center;
    }
    .stars button {
      padding: 4px 8px;
      font-size: 13px;
    }
    .act {
      flex: 1 1 auto;
      padding: 0 6px;
      line-height: 1.15;
      white-space: normal;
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
    .hand {
      --hh: min(21vh, calc((100vw - 48px) / 5 / 0.686));
    }
  }

  @keyframes land {
    from { opacity: 0; transform: translateZ(420px) rotateY(var(--spin, 180deg)) rotateX(-50deg); }
    72% { opacity: 1; transform: translateZ(0); }
  }
  @keyframes appear {
    from { opacity: 0; }
  }
  @keyframes turn-over {
    from { transform: perspective(900px) rotateY(80deg) scale(0.8); }
  }
  @keyframes deal {
    from { opacity: 0; transform: translate(40vw, -20vh) rotate(24deg); }
  }
  @keyframes spread {
    from { clip-path: circle(0 at 50% 50%); }
    to { clip-path: circle(75% at 50% 50%); }
  }
  @keyframes shatter {
    25% { filter: brightness(4); transform: scale(1.08); }
    100% { opacity: 0; filter: brightness(2) blur(8px); transform: scale(1.4) rotate(9deg); }
  }
  @keyframes flip {
    from { transform: translateZ(6px) rotateY(180deg); }
    50% { transform: translateZ(90px) rotateY(80deg); }
  }
  @keyframes pulse-fx {
    30% { filter: brightness(1.9); transform: scale(1.14); box-shadow: 0 0 0 4px var(--fx), 0 0 44px var(--fx); }
  }
  @keyframes lp-number {
    from { opacity: 0; transform: translate(-50%, -50%) scale(2.6); }
    18% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    78% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    to { opacity: 0; transform: translate(-50%, -80%) scale(0.9); }
  }
  @keyframes dot {
    50% { opacity: 0.25; }
  }
  @keyframes fill {
    from { transform: scaleX(0); }
  }
</style>
