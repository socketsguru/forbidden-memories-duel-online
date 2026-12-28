<script lang="ts">
  import { computeStats, getCard, isMonster, starBeatenBy } from '@shared/catalog';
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
  const CLOCK_VISIBLE_SECONDS = 30;
  const CLOCK_URGENT_SECONDS = 10;
  const DRAG_START_PX = 9;

  type Zone = 'monsters' | 'magicTraps';

  let selectedHand = $state<number[]>([]);
  /** Where the selected card was put, while the player decides which side faces up. */
  let placing = $state<{ zone: Zone; slot: number } | null>(null);
  let drag = $state<{ idx: number; startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);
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
  const handIsLive = $derived(canPlay && placing === null);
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
    placing = null;
    drag = null;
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
    inspectedId = hand[idx].cardId;
    if (!canPlay) return;
    focusedSlot = null;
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
    if (moved && !drag.moved && !selectedHand.includes(drag.idx)) selectHandCard(drag.idx);
    drag = { ...drag, x: event.clientX, y: event.clientY, moved };
  }

  /** A drag also ends in a click on the same card; that one must not deselect it. */
  let dragJustEnded = false;
  function tapHandCard(idx: number) {
    if (!dragJustEnded) selectHandCard(idx);
  }

  function endDrag(event: PointerEvent) {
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
  const attackerSlot = $derived(focusedSlot !== null && readySlots.includes(focusedSlot) ? focusedSlot : null);
  const attacker = $derived(attackerSlot === null ? null : me.monsters[attackerSlot]);
  const forecasts = $derived(opp.monsters.map((m) => (attacker && m ? forecastBattle(view, attacker, m) : null)));

  function attackTarget(targetSlot: number | 'direct') {
    if (attackerSlot === null) return;
    onSend({ type: 'attack', attackerSlot, targetSlot });
    focusedSlot = null;
  }

  function togglePosition(slot: number) {
    if (canAct && !me.monsters[slot]?.attackedThisTurn) onSend({ type: 'toggle_position', slot });
  }

  /** With a card in hand it joins the monster; when it can attack it gets ready; otherwise it changes position. */
  function tapOwnMonster(slot: number) {
    const mon = me.monsters[slot];
    if (!mon) return;
    if (hasSelection) {
      place('monsters', slot);
      return;
    }
    inspect(mon.cardId, !canAct);
    if (!canAct || mon.attackedThisTurn) return;
    if (!readySlots.includes(slot)) {
      togglePosition(slot);
      return;
    }
    playSound('tap');
    focusedSlot = focusedSlot === slot ? null : slot;
  }

  function tapRivalMonster(slot: number) {
    if (attackerSlot === null && readySlots.length === 1) focusedSlot = readySlots[0];
    else if (attackerSlot !== null) attackTarget(slot);
    else inspect(opp.monsters[slot]?.cardId ?? null, true);
  }

  // --- The guardian star is chosen after seeing the monster, so it never spoils a fusion ---
  const starSlot = $derived(canAct ? me.monsters.findIndex((m) => m?.starOpen) : -1);
  const starMonster = $derived(starSlot === -1 ? null : me.monsters[starSlot]);

  function tapOwnMagic(slot: number) {
    const card = me.magicTraps[slot];
    if (!card || card.cardId === null) return;
    if (canPlace('magicTraps', slot)) place('magicTraps', slot);
    else if (canAct && !hasSelection && canActivateSet(card.cardId, me)) onSend({ type: 'activate_set', mtSlot: slot });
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
    me.monsters.some((m) => m && !m.attackedThisTurn) ||
      me.magicTraps.some((mt) => mt?.cardId != null && canActivateSet(mt.cardId, me))
  );
  const autoEndMs = $derived.by(() => {
    if (!canAct || playStep || readySlots.length > 0 || confirmingExit) return null;
    if (!hasOptionalMoves) return AUTO_END_MS;
    return keepTurnOpen ? null : SOFT_AUTO_END_MS;
  });
  $effect(() => {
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
      const name = cardName(attacker.cardId!);
      return oppIsOpen
        ? { title: t.guide.openField, detail: name }
        : { title: t.guide.chooseTarget, detail: t.guide.attacksWith(name) };
    }
    if (readySlots.length > 0) return { title: t.guide.chooseAttacker, detail: t.guide.chooseAttackerHint };
    if (starMonster) return { title: t.guide.chooseStar, detail: t.guide.chooseStarHint };
    if (hasOptionalMoves) return { title: t.guide.endingTurn, detail: t.guide.endingTurnHint };
    if (view.turnNumber === 1) return { title: t.guide.firstTurn };
    return { title: t.guide.endingTurn };
  });

  function playGuide(): { title: string; detail?: string } {
    if (!hasSelection) return { title: t.guide.chooseCard, detail: t.guide.chooseCardHint };
    if (placing) return { title: t.guide.chooseFace };
    if (!single) return { title: t.guide.placeCards(selectedIds.length), detail: t.guide.placeCardsHint };
    return {
      title: t.guide.placeCard,
      detail: isMonster(single.id) ? cardName(single.id) : `${cardName(single.id)}: ${describeEffect(single.id)}`,
    };
  }

  const inspected = $derived.by(() => {
    const id = inspectedId ?? hand[0]?.cardId ?? null;
    return id === null ? null : getCard(id);
  });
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
  <div class="slot" data-cell={cell}>
    {#if mon}
      {@const stats = monsterStats(view.terrain, mon)}
      {@const inDefense = mon.mode === 'def'}
      {#key mon.uid}
        <button
          class="field-card {director.slotFx[cell] ?? ''}"
          class:rival={!mine}
          class:spent={mon.attackedThisTurn && view.activeSeat === seat}
          class:attacker={mine && attackerSlot === slot}
          class:open={mine && hasSelection}
          class:target={forecast !== null}
          onclick={() => (mine ? tapOwnMonster(slot) : tapRivalMonster(slot))}
          onmouseenter={() => inspect(mon.cardId)}
        >
          <span class="pose" class:def={inDefense} class:hidden={mine && !mon.faceUp}>
            <CardView cardId={mon.cardId} faceDown={!mon.faceUp && !mine} />
          </span>
          {#if mine && !mon.faceUp}<span class="hidden-tag">{t.duel.hidden}</span>{/if}
          {#if mon.guardianStar}<span class="star-tag"><StarIcon star={mon.guardianStar} /></span>{/if}
          {#if forecast}<span class="badge {forecast.tone}">{forecast.label}</span>{/if}
        </button>
      {/key}
      {#if stats}
        <button
          class="stat"
          class:up={stats.delta > 0}
          class:down={stats.delta < 0}
          disabled={!mine || !canAct || mon.attackedThisTurn}
          onclick={() => togglePosition(slot)}
          aria-label={inDefense ? t.actions.switchToAttack : t.actions.switchToDefense}
          title={mine ? (inDefense ? t.actions.switchToAttack : t.actions.switchToDefense) : undefined}
        >
          {inDefense ? '🛡' : '⚔'} {inDefense ? stats.def : stats.atk}
        </button>
      {/if}
    {:else if mine && canPlace('monsters', slot)}
      {@render dropZone('monsters', slot)}
    {/if}
  </div>
{/snippet}

{#snippet magic(card: SanitizedMagicTrapSlot | null, slot: number, mine: boolean)}
  {@const cell = slotKey({ seat: mine ? view.yourSeat : oppSeat, slot }, 'magicTraps')}
  {@const usable = mine && canAct && !hasSelection && card?.cardId != null && canActivateSet(card.cardId, me)}
  <div class="slot small" data-cell={cell}>
    {#if card}
      {#key card.uid}
        <button
          class="field-card {director.slotFx[cell] ?? ''}"
          class:rival={!mine}
          class:open={mine && canPlace('magicTraps', slot)}
          disabled={!mine}
          onclick={() => tapOwnMagic(slot)}
          onmouseenter={() => inspect(card.cardId)}
        >
          <span class="pose" class:hidden={mine}><CardView cardId={card.cardId} faceDown={!mine && !card.faceUp} /></span>
          {#if usable}<span class="hidden-tag">{t.actions.activate}</span>{/if}
        </button>
      {/key}
    {:else if mine && canPlace('magicTraps', slot)}
      {@render dropZone('magicTraps', slot)}
    {/if}
  </div>
{/snippet}

<svelte:window onpointermove={moveDrag} onpointerup={endDrag} onpointercancel={() => (drag = null)} />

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
          <span class="ins-stars">
            {#each inspected.stars as star}<span><StarIcon {star} /> {starName(star)}</span>{/each}
          </span>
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
      cell="lp-{oppSeat}"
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
      {#key view.terrain}
        <div class="ground" style="background-image: url(/terrain/{view.terrain}.webp)"></div>
      {/key}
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
      cell="lp-{view.yourSeat}"
      hit={director.lpHit?.seat === view.yourSeat ? director.lpHit : null}
    />

    <div class="guide" class:mine={myTurn}>
      <div class="guide-text" aria-live="polite">
        <strong>{guide.title}{#if guide.waiting}<span class="dots"><i></i><i></i><i></i></span>{/if}</strong>
        {#if guide.detail}<span>{guide.detail}</span>{/if}
      </div>

      <div class="actions">
        {#if secondsLeft !== null && secondsLeft <= CLOCK_VISIBLE_SECONDS && view.status === 'active'}
          <span class="clock" class:urgent={secondsLeft <= CLOCK_URGENT_SECONDS}>{secondsLeft}</span>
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
        {#if canPlay && !hasSelection}
          <button class="act ghost" onclick={() => (skippedPlay = true)}>{t.actions.pass}</button>
        {:else if canAct && !playStep}
          <button
            class="act end"
            class:main={readySlots.length === 0}
            class:ghost={readySlots.length > 0}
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
          class:fusable={canPlay && fusable[idx]}
          class:dragging={drag?.moved && drag.idx === idx}
          style="--i: {idx}"
          onpointerdown={(e) => startDrag(e, idx)}
          onclick={() => tapHandCard(idx)}
          onmouseenter={() => inspect(cardId)}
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
  .ins-stars {
    display: flex;
    justify-content: center;
    gap: 14px;
    color: #ffe08a;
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
    position: relative;
    overflow: hidden;
    background: var(--mat-bg);
    box-shadow: inset 0 0 60px rgba(0, 0, 0, 0.5), 0 0 34px var(--terrain-glow);
    transform: rotateX(9deg);
  }
  .ground {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center;
    animation: spread 1.1s ease-out;
  }
  .lane {
    position: relative;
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
    position: relative;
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
  }
  .badge,
  .hidden-tag,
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
  .stat:not(:disabled) {
    border-color: var(--gold);
    cursor: pointer;
  }
  .stat:not(:disabled):hover {
    background: #3a2a10;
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
  .pose.hidden {
    filter: brightness(0.6);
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
    box-shadow: 0 0 0 3px #ffd35c;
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
  @keyframes spread {
    from { clip-path: circle(0 at 50% 50%); }
    to { clip-path: circle(75% at 50% 50%); }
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
