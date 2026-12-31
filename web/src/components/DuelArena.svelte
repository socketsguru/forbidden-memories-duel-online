<script lang="ts">
  import { flip } from 'svelte/animate';
  import { fly } from 'svelte/transition';
  import { computeStats, getCard, isMonster } from '@shared/catalog';
  import { canJoin } from '@shared/combination';
  import { TURN_DURATION_MS } from '@shared/pacing';
  import type { ClientMessage } from '@shared/protocol';
  import type { DeckSummary, PlayerView, SanitizedMagicTrapSlot, SanitizedMonsterSlot, Zone } from '@shared/types';
  import { DYING_MS, type Director, RIVAL_CARD_MS, slotKey } from '../lib/director.svelte';
  import { canActivateSet, findFusable, missingTributes, monsterStats } from '../lib/duel-helpers';
  import { cardName, describeTerrain } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import { CARD_BACK } from '../lib/media';
  import { playSound, soundSettings, toggleMuted } from '../lib/sound.svelte';
  import Blaze from './Blaze.svelte';
  import CardFace from './CardFace.svelte';
  import CardLine from './CardLine.svelte';
  import CardSheet from './CardSheet.svelte';
  import CardView from './CardView.svelte';
  import FieldFx from './FieldFx.svelte';
  import EndScreen from './EndScreen.svelte';
  import Ground from './Ground.svelte';
  import LightSwords from './LightSwords.svelte';
  import LpMeter from './LpMeter.svelte';
  import type { Mood } from './Portrait.svelte';
  import Stage from './Stage.svelte';
  import StarIcon from './StarIcon.svelte';
  import TerrainTypes from './TerrainTypes.svelte';
  import StarMatch from './StarMatch.svelte';

  let {
    director,
    view,
    turnEndsAt,
    awaitingServer,
    decks,
    onSend,
    onLeave,
    onNextRival,
  }: {
    director: Director;
    view: PlayerView;
    turnEndsAt: number | null;
    awaitingServer: boolean;
    decks: DeckSummary[];
    onSend: (msg: ClientMessage) => void;
    onLeave: () => void;
    onNextRival: () => void;
  } = $props();

  const AUTO_END_MS = 700;
  const CLOCK_URGENT_SECONDS = 10;
  const DRAG_START_PX = 12;
  const HOLD_TO_VIEW_MS = 450;
  const DOUBLE_TAP_MS = 350;
  const NOTICE_MS = 2600;
  const SPIN_MS = 1200;
  const HAND_MOVE_MS = 340;
  /** Right after the table comes to the front, the second tap of a double one must not place anything. */
  const PLACE_GUARD_MS = 350;
  /** What can be made out of a rival's hidden card: a horned head, or the sparkle of a spell. */
  const BEAST_SHAPE =
    'M3 3c.4 4 2 6 4.400 6.800C6.400 11.600 6.200 13.600 7 15.600L9.500 21h5l2.500-5.400c.8-2 .6-4-.4-5.800C19 9 20.600 7 21 3c-2 2.400-4.400 3.400-6.600 3.600a7 7 0 0 0-4.800 0C7.400 6.400 5 5.400 3 3zM8.600 12.200l2.700 1.300-1.900 1.100zM15.400 12.200l-2.700 1.300 1.900 1.100z';
  const SPELL_SHAPE = 'M12 2l2.300 7.700L22 12l-7.700 2.300L12 22l-2.300-7.700L2 12l7.700-2.300z';

  let selectedHand = $state<number[]>([]);
  /** Face down is how cards are played, unless the player turns this one up on the table. */
  let turnedUp = $state(false);
  /** The hand steps back: to study the table, or to choose the zone of it where the cards go. */
  let atTable = $state(false);
  let atTableSince = 0;
  let drag = $state<{ from: 'hand' | 'board' | 'set'; idx: number; startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);
  /** My monster that is choosing its target. */
  let aiming = $state<number | null>(null);
  /** My hidden equip card that is choosing the monster that receives it. */
  let equipping = $state<number | null>(null);
  /** Monster whose guardian star was already asked for. */
  let starAskedFor = $state<string | null>(null);
  /** The zone under the pointer, or under the card being dragged. */
  let pointedCell = $state<string | undefined>();
  /** Why the last tap could not do what the player wanted. */
  let notice = $state<string | null>(null);
  let viewedId = $state<number | null>(null);
  let viewedMonster = $state.raw<SanitizedMonsterSlot | null>(null);
  /** Set when the card seen big is one of my hidden spells or traps. */
  let viewedSlot = $state<number | null>(null);
  let hoveredId = $state<number | null>(null);
  let arenaEl = $state<HTMLElement>();
  let boardEl = $state<HTMLElement>();
  let handEl = $state<HTMLElement>();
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
  const oppIsOpen = $derived(opp.monsters.every((m) => m === null));

  $effect(() => {
    void view.gameId;
    void view.turnNumber;
    aiming = null;
    equipping = null;
    notice = null;
  });

  $effect(() => {
    void view.turnNumber;
    void view.playedThisTurn;
    void view.gameId;
    selectedHand = [];
    turnedUp = false;
    atTable = false;
    drag = null;
  });

  // Only one thing at a time on the screen: whatever happens in the duel closes the card being read
  $effect(() => {
    void view.gameId;
    if (!director.busy) return;
    clearTimeout(holdTimer);
    closeViewer();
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
    const force = director.shakeForce;
    const jolts = Array.from({ length: 2 + force * 2 }, (_, i) => {
      const reach = (force * 5 + 3) * (1 - i / (3 + force * 2)) * (i % 2 ? 1 : -1);
      return `translate(${reach}px, ${-reach * 0.6}px)`;
    });
    arenaEl?.animate({ transform: ['none', ...jolts, 'none'] }, { duration: 260 + force * 130, easing: 'ease-out' });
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

  // --- Step 1: raise one or more cards of the hand, and then choose their zone on the table ---
  const selectedIds = $derived(selectedHand.map((i) => hand[i]?.cardId).filter((id) => id !== undefined));
  const fusable = $derived(findFusable(hand.map((h) => h.cardId), me));
  const hasSelection = $derived(canPlay && selectedIds.length > 0);
  const bringsMonster = $derived(selectedIds.some(isMonster));
  const mtFull = $derived(me.magicTraps.every((m) => m !== null));
  const single = $derived(selectedIds.length === 1 ? getCard(selectedIds[0]) : null);
  const missing = $derived(single?.category === 'ritual' ? missingTributes(single.id, me) : []);
  /** Traps and equips always wait face down, and a ritual without its tributes would be wasted. */
  const canTurnOver = $derived(
    single !== null && single.category !== 'trap' && single.category !== 'equip' && missing.length === 0
  );
  const goesHidden = $derived(single !== null && !(turnedUp && canTurnOver));
  /** Whatever joins one of my monsters is always seen. */
  const joinedMonster = $derived(me.monsters.find((m, slot) => m && cursor?.key === slotKey({ seat: view.yourSeat, slot })) ?? null);
  /** The chosen cards are over the table, waiting for their zone. */
  const placing = $derived(hasSelection && atTable);

  function canPlace(zone: Zone, slot: number): boolean {
    if (!hasSelection) return false;
    if (zone === 'monsters') {
      const mon = me.monsters[slot];
      if (bringsMonster || !mon) return bringsMonster;
      // A lone spell, trap or equip card would be lost on a monster that cannot use it
      return single === null || (mon.cardId !== null && canJoin(single.id, mon.cardId));
    }
    return !bringsMonster && (mtFull || me.magicTraps[slot] === null);
  }

  let lastTap = { idx: -1, at: 0 };

  /** Two quick taps mean "I want to use this one": the finger does not have to travel to the button. */
  function touchHandCard(idx: number) {
    const now = performance.now();
    const isDouble = lastTap.idx === idx && now - lastTap.at < DOUBLE_TAP_MS;
    lastTap = { idx: handUp && !isDouble ? idx : -1, at: now };
    if (!isDouble || dragJustEnded || !handUp) return tapHandCard(idx);
    if (!selectedHand.includes(idx)) pickHandCard(idx);
    showTable();
  }

  /** The same tap raises a card and lowers it. */
  function tapHandCard(idx: number) {
    if (dragJustEnded || !canPlay) return;
    // From the table, the hand comes back first: its cards are read in big
    if (atTable) return showHand();
    if (!selectedHand.includes(idx)) return pickHandCard(idx);
    playSound('untap');
    selectedHand = selectedHand.filter((i) => i !== idx);
  }

  function turnOver() {
    if (!placing || !canTurnOver || joinedMonster) return;
    playSound('flip');
    turnedUp = !turnedUp;
  }

  /**
   * While cards are chosen the turn happens in the hand: it grows over the table, which lies back out of focus.
   * Touching the table brings it to the front; touching the cards, or the table again, returns to the hand.
   */
  const handUp = $derived(canPlay && !atTable);

  function showTable() {
    playSound('flip');
    atTable = true;
    cursorKey = '';
    atTableSince = performance.now();
  }

  function showHand() {
    playSound('draw');
    atTable = false;
  }

  /** Cards glide between their two sizes instead of jumping. */
  let handSpots: [Element, DOMRect][] = [];
  $effect.pre(() => {
    void handUp;
    handSpots = [...(handEl?.querySelectorAll('.hand-card') ?? [])].map((card) => [card, card.getBoundingClientRect()]);
  });
  $effect(() => {
    void handUp;
    for (const [card, before] of handSpots) {
      const after = card.getBoundingClientRect();
      if (after.width === 0) continue;
      const move = `translate(${before.x - after.x}px, ${before.y - after.y}px) scale(${before.width / after.width})`;
      card.animate(
        { transform: [move, 'none'], transformOrigin: ['0 0', '0 0'] },
        { duration: HAND_MOVE_MS, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)' }
      );
    }
  });

  function pickHandCard(idx: number) {
    notice = null;
    equipping = null;
    playSound('tap');
    turnedUp = false;
    selectedHand = [...selectedHand, idx];
  }

  function place(zone: Zone, slot: number) {
    if (!canPlace(zone, slot)) return;
    playSound('set');
    // The next useful place is a monster ready to fight, not the card just placed
    cursorKey = '';
    const joined = zone === 'monsters' ? me.monsters[slot] : null;
    onSend({
      type: 'play',
      handIndices: selectedHand,
      targetSlot: zone === 'monsters' ? slot : null,
      mtSlot: zone === 'magicTraps' ? slot : null,
      mode: joined?.mode ?? 'atk',
      // Whatever joins other cards is always seen
      faceUp: joined !== null || !goesHidden,
    });
  }

  /** The zone of the table a tap points at. */
  function tapZone(zone: Zone, slot: number) {
    if (performance.now() - atTableSince > PLACE_GUARD_MS) place(zone, slot);
  }

  // --- Dragging does the same as tapping: a hand card onto the board, my monster onto its target, my equip card onto a monster ---
  function startDrag(event: PointerEvent, from: 'hand' | 'board' | 'set', idx: number) {
    const canDrag = { hand: canPlay, board: readySlots.includes(idx), set: canEquipFrom(idx) }[from];
    if (event.button !== 0 || !canDrag) return;
    drag = { from, idx, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false };
  }

  function moveDrag(event: PointerEvent) {
    if (!drag) return;
    const moved = drag.moved || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_START_PX;
    if (moved && !drag.moved) {
      clearTimeout(holdTimer);
      if (drag.from === 'board') aiming = drag.idx;
      else if (drag.from === 'set') equipping = drag.idx;
      else {
        if (!selectedHand.includes(drag.idx)) pickHandCard(drag.idx);
        showTable();
      }
    }
    drag = { ...drag, x: event.clientX, y: event.clientY, moved };
    if (moved) pointedCell = cellOf(document.elementFromPoint(event.clientX, event.clientY));
  }

  /** A drag also ends in a click on the same card; that one does not count as a tap. */
  let dragJustEnded = false;

  function endDrag(event: PointerEvent) {
    clearTimeout(holdTimer);
    if (!drag) return;
    const { moved, from } = drag;
    drag = null;
    pointedCell = undefined;
    if (!moved) return;
    dragJustEnded = true;
    setTimeout(() => (dragJustEnded = false));
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const [zone, seat, slot] = cellOf(target)?.split('-') ?? [];
    if (from === 'board') {
      if (oppIsOpen && event.clientY < rivalSideEdge()) attackTarget('direct');
      else if (zone === 'monsters' && Number(seat) === oppSeat && opp.monsters[Number(slot)]) attackTarget(Number(slot));
      else aiming = null;
    } else if (from === 'set') {
      if (zone === 'monsters' && Number(seat) === view.yourSeat && me.monsters[Number(slot)]) equipMonster(Number(slot));
      equipping = null;
    } else if (Number(seat) === view.yourSeat && canPlace(zone as Zone, Number(slot))) {
      place(zone as Zone, Number(slot));
    } else {
      // Dropped nowhere: it stays raised, as if it had been tapped
      showHand();
    }
  }

  /** Above the battle zone lies the rival's side. */
  function rivalSideEdge(): number {
    return boardEl?.querySelector('.middle')?.getBoundingClientRect().top ?? 0;
  }

  // --- Step 2: battle. My monster takes aim with one tap; the next one goes to its target, or to itself to defend ---
  const isReady = (m: SanitizedMonsterSlot | null) => m !== null && m.mode === 'atk' && !m.attackedThisTurn;
  const canAttackNow = $derived(canAct && !playStep && canBattle);
  const readySlots = $derived(canAttackNow ? me.monsters.flatMap((m, slot) => (isReady(m) ? [slot] : [])) : []);
  const attackerSlot = $derived(aiming !== null && readySlots.includes(aiming) ? aiming : null);
  const attacker = $derived(attackerSlot === null ? null : me.monsters[attackerSlot]);

  function attackTarget(targetSlot: number | 'direct') {
    if (aiming === null) return;
    onSend({ type: 'attack', attackerSlot: aiming, targetSlot });
    aiming = null;
  }

  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  function explain(message: string) {
    playSound('error');
    notice = message;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => (notice = null), NOTICE_MS);
  }

  /** What stops this monster from attacking, in the player's words. */
  function whyNotAttack(mon: SanitizedMonsterSlot): string | null {
    if (view.turnNumber === 1) return t.guide.firstTurn;
    if (me.remainingTurnsNoAttack > 0) return t.guide.sealed(me.remainingTurnsNoAttack);
    if (mon.attackedThisTurn) return t.guide.alreadyAttacked;
    return null;
  }

  function tapOwnMonster(slot: number) {
    if (dragJustEnded) return;
    if (canPlay) {
      if (canPlace('monsters', slot)) return tapZone('monsters', slot);
      return placing ? explain(t.guide.cannotUse) : showHand();
    }
    const mon = me.monsters[slot];
    if (!mon || !canAct) return;
    if (equipping !== null) return equipMonster(slot);
    if (mon.attackedThisTurn) return explain(t.guide.alreadyAttacked);
    const problem = whyNotAttack(mon);
    // Without an attack to make, the tap can only mean changing its position
    const defends = aiming === slot || (problem !== null && mon.mode === 'atk');
    if (problem) explain(problem);
    else playSound('tap');
    aiming = defends || problem ? null : slot;
    if (defends || mon.mode === 'def') onSend({ type: 'toggle_position', slot });
  }

  // --- An equip card from the field goes to the monster I choose ---
  const canReceive = (slot: number): boolean => {
    const card = equipping === null ? null : me.magicTraps[equipping]?.cardId;
    const mon = me.monsters[slot];
    return card != null && mon?.cardId != null && canJoin(card, mon.cardId);
  };

  /** Somebody has to be chosen: light falls on whoever can be, and the rest of the table goes dark. */
  const choosing = $derived(attacker !== null || equipping !== null);
  const isPointed = (cell: string) => pointedCell === cell || isCursor(cell);

  const canEquipFrom = (slot: number): boolean => {
    const id = me.magicTraps[slot]?.cardId;
    return canAct && !playStep && id != null && getCard(id).category === 'equip' && canActivateSet(id, me);
  };

  function equipMonster(slot: number) {
    if (!canReceive(slot)) return explain(t.guide.cannotUse);
    onSend({ type: 'activate_set', mtSlot: equipping!, targetSlot: slot });
    equipping = null;
  }

  /** Tapping an enemy first also works: my only fighter takes aim, and the next tap attacks. */
  function tapRivalMonster(slot: number) {
    if (attackerSlot !== null) return attackTarget(slot);
    if (readySlots.length === 1) {
      playSound('tap');
      aiming = readySlots[0];
    } else if (readySlots.length > 1) explain(t.guide.chooseAttacker);
    else if (canAct && !playStep && me.remainingTurnsNoAttack > 0) explain(t.guide.sealed(me.remainingTurnsNoAttack));
    else {
      viewedMonster = opp.monsters[slot];
      viewedId = viewedMonster?.cardId ?? null;
    }
  }

  // --- A hidden spell or trap opens big; tapping it there turns it over and activates it ---
  function tapSetCard(slot: number) {
    if (dragJustEnded || director.busy) return;
    if (canPlay) return canPlace('magicTraps', slot) ? tapZone('magicTraps', slot) : showHand();
    playSound('flip');
    viewedSlot = slot;
    viewedId = me.magicTraps[slot]?.cardId ?? null;
  }

  const canActivateViewed = $derived(
    viewedSlot !== null && viewedId !== null && canAct && !playStep && canActivateSet(viewedId, me)
  );

  function closeViewer() {
    viewedId = viewedSlot = null;
    viewedMonster = null;
  }

  function activateViewed() {
    if (getCard(viewedId!).category === 'equip') {
      aiming = null;
      equipping = viewedSlot;
    } else onSend({ type: 'activate_set', mtSlot: viewedSlot! });
    closeViewer();
  }

  /** Whatever a black hole takes does not burn, nor does what a feather brushes: that turns to dust. */
  const burns = (cell: string) =>
    director.slotFx[cell] === 'dying' && director.fieldFx?.kind !== 'vortex' && director.fieldFx?.kind !== 'wind';

  // --- The rival has a face, and it shows how the duel goes ---
  const rivalFace = $derived(opp.isAi ? opp.deckId : 'human');
  const rivalMood = $derived.by((): Mood => {
    if (view.status === 'finished') return view.winnerSeat === oppSeat ? 'happy' : 'beaten';
    if (director.lpHit && director.lpHit.delta < 0) return director.lpHit.seat === oppSeat ? 'hurt' : 'happy';
    return myTurn ? 'calm' : 'thinking';
  });

  const isCharging = (seat: number, slot: number) =>
    director.charge?.seat === seat && director.charge.attackerSlot === slot;

  // --- When a monster charges, its card glides into the battle zone and waits there for the outcome ---
  $effect(() => {
    const charge = director.charge;
    if (!charge || !boardEl) return;
    const spotOf = (seat: number, slot: number) => {
      const cell = boardEl!.querySelector<HTMLElement>(`[data-cell="${slotKey({ seat: seat as 0 | 1, slot })}"]`)!;
      const lane = cell.parentElement!;
      return { cell, x: lane.offsetLeft + cell.offsetLeft, y: lane.offsetTop + cell.offsetTop, h: cell.offsetHeight };
    };
    const from = spotOf(charge.seat, charge.attackerSlot);
    const to = spotOf(charge.seat === 0 ? 1 : 0, charge.targetSlot === 'direct' ? 2 : charge.targetSlot);
    const middle = boardEl.querySelector<HTMLElement>('.middle')!;
    const y = middle.offsetTop + middle.offsetHeight / 2 - from.h / 2 - from.y;
    const step = from.cell.querySelector('.field-card')?.animate(
      { translate: ['0px 0px 0px', `${(to.x - from.x) * 0.6}px ${y}px 60px`] },
      { duration: 560, easing: 'ease-in-out', fill: 'forwards' }
    );
    return () => step?.cancel();
  });

  // --- The guardian star is chosen after seeing the monster, so it never spoils a fusion ---
  const starSlot = $derived(canAct ? me.monsters.findIndex((m) => m?.starOpen) : -1);
  const starMonster = $derived(starSlot === -1 ? null : me.monsters[starSlot]);
  const asksStar = $derived(starMonster !== null && starMonster.cardId !== null && starMonster.uid !== starAskedFor);

  function defend(slot: number) {
    const mon = me.monsters[slot];
    if (!canAct || playStep || !mon || mon.attackedThisTurn) return;
    aiming = null;
    onSend({ type: 'toggle_position', slot });
  }

  function chooseStar(star: string) {
    const { uid, guardianStar } = starMonster!;
    starAskedFor = uid;
    playSound('star');
    if (star !== guardianStar) onSend({ type: 'choose_star', slot: starSlot, star });
  }

  // --- Any card can be seen big: right click, or hold it. Hovering only names it in the guide ---
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  const cardUnder = (event: Event) => (event.target as Element).closest<HTMLElement>('[data-card]')?.dataset;
  const cellOf = (element: Element | null) => element?.closest<HTMLElement>('[data-cell]')?.dataset.cell;
  const cellUnder = (event: Event) => cellOf(event.target as Element);

  function monsterAt(cell = '') {
    const [zone, seat, slot] = cell.split('-');
    return zone === 'monsters' ? view.players[Number(seat)].monsters[Number(slot)] : null;
  }

  function viewCard(id: string | undefined, cell = ''): boolean {
    if (!id || director.busy) return false;
    clearTimeout(holdTimer);
    drag = null;
    viewedId = Number(id);
    viewedMonster = monsterAt(cell);
    const [zone, seat, slot] = cell.split('-');
    viewedSlot = zone === 'magicTraps' && Number(seat) === view.yourSeat ? Number(slot) : null;
    return true;
  }

  function touchArena(event: PointerEvent) {
    usesKeys = false;
    clearTimeout(holdTimer);
    const id = cardUnder(event)?.card;
    const cell = cellUnder(event);
    if (id && event.button === 0) holdTimer = setTimeout(() => viewCard(id, cell), HOLD_TO_VIEW_MS);
    const touched = event.target as Element;
    if (canPlay && event.button === 0 && touched.closest('main')) {
      if (handUp) showTable();
      else if (!touched.closest('.field-card, .drop')) showHand();
    }
    if (!touched.closest('.field-card, .drop, .direct, .hand, .guide, .sheet, .star-pick')) {
      aiming = null;
      equipping = null;
    }
  }

  function hover(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || usesKeys) return;
    const card = cardUnder(event);
    const cell = cellUnder(event);
    // The chosen cards follow the pointer from zone to zone
    if (placing && rows.flat().some(({ key }) => key === cell)) cursorKey = cell!;
    pointedCell = cell;
    hoveredId = card?.card && card.hidden === undefined ? Number(card.card) : null;
  }

  function endTurn() {
    if (canAct) onSend({ type: 'end_turn' });
  }

  // --- The keyboard is the gamepad: arrows move a cursor over whatever can be touched now, and Enter touches it. Every other action has its letter, written on its button ---
  type Spot = { key: string; press: () => void };
  let cursorKey = $state('');
  /** The cursor is only seen by whoever plays with the keyboard. */
  let usesKeys = $state(false);

  const spotsOf = (zone: Zone, wanted: (slot: number) => boolean, press: (slot: number) => void): Spot[] =>
    me[zone].flatMap((_, slot) =>
      wanted(slot) ? [{ key: slotKey({ seat: view.yourSeat, slot }, zone), press: () => press(slot) }] : []
    );

  /** What can be touched, row by row as it is seen on the screen. */
  const spots = $derived.by((): Spot[][] => {
    if (!canAct || viewedId !== null) return [];
    if (asksStar) return [getCard(starMonster!.cardId!).stars.map((star) => ({ key: `star-${star}`, press: () => chooseStar(star) }))];
    if (handUp) return [hand.map((_, i) => ({ key: `hand-${i}`, press: () => tapHandCard(i) }))];
    if (canPlay) {
      return (['monsters', 'magicTraps'] as const).map((zone) => spotsOf(zone, (slot) => canPlace(zone, slot), (slot) => place(zone, slot)));
    }
    if (equipping !== null) return [spotsOf('monsters', canReceive, equipMonster)];
    if (attackerSlot !== null && oppIsOpen) return [[{ key: 'direct', press: () => attackTarget('direct') }]];
    if (attackerSlot !== null) {
      return [
        opp.monsters.flatMap((m, slot) =>
          m ? [{ key: slotKey({ seat: oppSeat, slot }), press: () => attackTarget(slot) }] : []
        ),
      ];
    }
    return [
      spotsOf('monsters', (slot) => me.monsters[slot] !== null, tapOwnMonster),
      spotsOf('magicTraps', (slot) => me.magicTraps[slot] !== null, tapSetCard),
    ];
  });
  const rows = $derived(spots.filter((row) => row.length > 0));
  /** Wherever it was left, or the most useful place: a monster ready to fight, or the zone for the chosen card. */
  const cursor = $derived.by((): Spot | undefined => {
    const all = rows.flat();
    const isMyMonster = ({ key }: Spot) => me.monsters.some((m, slot) => m && key === slotKey({ seat: view.yourSeat, slot }));
    // An equip card goes on a monster that can use it; anything else, on a free zone
    const receives = ({ key }: Spot) =>
      single?.category === 'equip' &&
      me.monsters.some((m, slot) => m?.cardId != null && canJoin(single.id, m.cardId) && key === slotKey({ seat: view.yourSeat, slot }));
    const isGoodZone = (spot: Spot) => canPlay && !isMyMonster(spot);
    const isReadyToFight = ({ key }: Spot) => readySlots.some((slot) => key === slotKey({ seat: view.yourSeat, slot }));
    return all.find(({ key }) => key === cursorKey) ?? all.find(receives) ?? all.find(isGoodZone) ?? all.find(isReadyToFight) ?? all[0];
  });
  const isCursor = (key: string) => (usesKeys || (placing && !drag?.moved)) && cursor?.key === key;

  function moveCursor(dx: number, dy: number) {
    const row = rows.findIndex((places) => places.some(({ key }) => key === cursor?.key));
    if (row === -1) return;
    const column = rows[row].findIndex(({ key }) => key === cursor?.key);
    const nextRow = rows[Math.max(0, Math.min(rows.length - 1, row + dy))];
    const next = dy === 0 ? (column + dx + nextRow.length) % nextRow.length : Math.min(column, nextRow.length - 1);
    if (nextRow[next].key !== cursor?.key) playSound('move');
    cursorKey = nextRow[next].key;
  }

  function goBack() {
    if (viewedId !== null) closeViewer();
    else if (canPlay && atTable) showHand();
    else {
      aiming = equipping = null;
      selectedHand = [];
    }
  }

  /** Up raises the card and down lowers it, as in the original. */
  function moveCard(raise: boolean) {
    const idx = Number(cursor?.key.split('-')[1]);
    if (selectedHand.includes(idx) !== raise) tapHandCard(idx);
  }

  function accept() {
    if (director.busy) director.skip();
    else if (viewedId !== null) (canActivateViewed ? activateViewed : closeViewer)();
    else if (handUp && hasSelection) showTable();
    else if (cursor) cursor.press();
    else if (canPlay) showHand();
  }

  const KEYS: Record<string, () => void> = {
    ArrowLeft: () => moveCursor(-1, 0),
    ArrowRight: () => moveCursor(1, 0),
    ArrowUp: () => (handUp ? moveCard(true) : moveCursor(0, -1)),
    ArrowDown: () => (handUp ? moveCard(false) : moveCursor(0, 1)),
    Enter: accept,
    ' ': accept,
    Escape: goBack,
    [t.keys.table]: () => canPlay && (atTable ? showHand : showTable)(),
    [t.keys.turnOver]: turnOver,
    [t.keys.defend]: () =>
      defend(attackerSlot ?? me.monsters.findIndex((_, i) => cursor?.key === slotKey({ seat: view.yourSeat, slot: i }))),
    [t.keys.endTurn]: () => !asksStar && !playStep && endTurn(),
    [t.keys.viewCard]: () => (viewedId === null ? viewCard(cursorCard?.toString(), cursor?.key) : closeViewer()),
  };
  /** While a card is being read, the rest of the keys wait. */
  const READING_KEYS = ['Enter', ' ', 'Escape', t.keys.viewCard];

  function pressKey(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || view.status === 'finished' || confirmingExit) return;
    const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
    if (viewedId !== null && !READING_KEYS.includes(key)) return;
    const card = Number(key) - 1;
    const action = KEYS[key] ?? (handUp && hand[card] ? () => tapHandCard(card) : undefined);
    if (!action) return;
    // The last clicked button would take Enter for itself, and look like a second cursor
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    if (event.repeat && !key.startsWith('Arrow')) return;
    if (handUp && hand[card]) cursorKey = `hand-${card}`;
    usesKeys = true;
    hoveredId = null;
    action();
  }

  // --- Ending the turn by itself when there is nothing left to do ---
  const hasOptionalMoves = $derived(
    me.monsters.some((m) => m && !m.attackedThisTurn) ||
      me.magicTraps.some((mt) => mt?.cardId != null && canActivateSet(mt.cardId, me))
  );
  /** Either the turn is over at once, or the player has the whole clock: there is never a second countdown. */
  const nothingLeft = $derived(
    canAct && !asksStar && !playStep && readySlots.length === 0 && !hasOptionalMoves && !confirmingExit && viewedId === null
  );
  $effect(() => {
    if (!nothingLeft) return;
    const timer = setTimeout(endTurn, AUTO_END_MS);
    return () => clearTimeout(timer);
  });

  // --- The guide always answers "what now?" or "who are we waiting for?" ---
  const guide = $derived.by((): { title: string; detail?: string; cardId?: number; waiting?: boolean } => {
    if (view.status === 'finished') return { title: t.guide.finished };
    if (!myTurn) {
      if (!view.connected[oppSeat]) {
        return { title: t.guide.rivalGone(opp.name), detail: t.guide.rivalGoneHint(secondsLeft ?? 30), waiting: true };
      }
      return { title: t.guide.rivalTurn(opp.name), detail: opp.isAi ? t.guide.aiThinking : t.guide.rivalChoosing, waiting: true };
    }
    if (!canAct) return { title: t.guide.yourTurn };
    if (notice) return { title: notice };
    if (equipping !== null) return { title: t.guide.chooseReceiver, cardId: me.magicTraps[equipping]?.cardId ?? undefined };
    if (asksStar) return { title: t.guide.chooseStar };
    if (playStep) return playGuide();
    if (attacker) return { title: oppIsOpen ? t.guide.chooseDirect : t.guide.chooseTarget, detail: t.guide.chooseTargetHint };
    if (readySlots.length > 0) return { title: t.guide.chooseAttacker, detail: t.guide.chooseAttackerHint };
    if (me.remainingTurnsNoAttack > 0) return { title: t.guide.sealed(me.remainingTurnsNoAttack), detail: t.guide.sealedHint };
    if (view.turnNumber === 1) return { title: t.guide.firstTurn, detail: t.guide.endTurnHint };
    if (hasOptionalMoves) return { title: t.guide.endTurn, detail: t.guide.endTurnHint };
    return { title: t.guide.endingTurn };
  });

  function playGuide(): { title: string; detail?: string; cardId?: number } {
    if (!hasSelection) {
      const hurry = secondsLeft !== null && secondsLeft <= CLOCK_URGENT_SECONDS;
      if (atTable) return { title: t.guide.lookAtTable };
      return { title: t.guide.chooseCard, detail: hurry ? t.guide.chooseCardHurry : t.guide.chooseCardHint };
    }
    if (atTable && joinedMonster?.cardId != null) return { title: t.guide.placeCard, detail: t.guide.joins(cardName(joinedMonster.cardId)) };
    if (atTable) return { title: t.guide.placeCard, detail: !single ? undefined : goesHidden ? t.guide.faceDown : t.guide.faceUp };
    if (!single) return { title: t.guide.placeCards(selectedIds.length) };
    if (missing.length > 0) return { title: t.guide.placeCard, detail: t.guide.missingTributes(missing.join(', ')) };
    return { title: t.guide.joinMore, cardId: single.id };
  }

  /** The card under the keyboard cursor, if I may know which one it is. */
  const cursorCard = $derived.by(() => {
    if (!usesKeys || !cursor) return null;
    const [zone, seat, slot] = cursor.key.split('-');
    if (zone === 'hand') return hand[Number(seat)]?.cardId ?? null;
    const card = zone === 'monsters' || zone === 'magicTraps' ? view.players[Number(seat)][zone][Number(slot)] : null;
    return card?.cardId ?? null;
  });
  /** The card the guide describes in one line. */
  const describedId = $derived(!hasSelection && !notice ? (hoveredId ?? cursorCard ?? guide.cardId ?? null) : (guide.cardId ?? null));
  const describedMonster = $derived(!hasSelection && !notice ? monsterAt(hoveredId ? pointedCell : cursorCard ? cursor?.key : '') : null);

  /** Why the hidden card being read cannot be used. */
  const viewedHint = $derived.by(() => {
    if (viewedSlot === null || viewedId === null || canActivateSet(viewedId, me)) return '';
    const { category } = getCard(viewedId);
    if (category === 'trap') return t.guide.trapWaits;
    if (category === 'equip') return t.guide.noReceiver;
    return category === 'ritual' ? t.guide.missingTributes(missingTributes(viewedId, me).join(', ')) : '';
  });
</script>

{#snippet dropZone(zone: Zone, slot: number)}
  {@const here = isCursor(slotKey({ seat: view.yourSeat, slot }, zone))}
  <button class="drop" class:cursor={here} onclick={() => tapZone(zone, slot)} aria-label={t.actions.placeHere}>
    {#if here}
      {#each selectedIds as id, i}
        <span class="preview" class:hidden-face={goesHidden && !(zone === 'monsters' && me.monsters[slot])} class:arriving={cursorKey === ''} style="--i: {i}">
          <span class="side"><CardView cardId={id} /></span>
          <span class="side reverse"><CardView cardId={null} /></span>
        </span>
      {/each}
    {/if}
  </button>
{/snippet}

{#snippet act(label: string, key: string, run: () => void, main = false)}
  <button class="act" class:main onclick={run}>{label}<kbd>{key}</kbd></button>
{/snippet}

{#snippet monster(mon: SanitizedMonsterSlot | null, slot: number, mine: boolean)}
  {@const seat = mine ? view.yourSeat : oppSeat}
  {@const cell = slotKey({ seat, slot })}
  <div class="slot" data-cell={cell}>
    {#if mon}
      {@const stats = mon.faceUp ? monsterStats(view.terrain, mon) : null}
      {@const inDefense = mon.mode === 'def'}
      {#key mon.uid}
        <button
          class="field-card {director.slotFx[cell] ?? ''}"
          class:cursor={isCursor(cell)}
          class:rival={!mine}
          class:spent={mon.attackedThisTurn && view.activeSeat === seat && !isCharging(seat, slot)}
          class:focused={mine && attackerSlot === slot}
          class:ready={mine && attacker === null && readySlots.includes(slot)}
          class:open={mine && hasSelection}
          class:receiver={mine && canReceive(slot)}
          class:target={!mine && attacker !== null}
          class:pointed={isPointed(cell)}
          data-card={mon.cardId}
          data-hidden={mon.faceUp ? undefined : ''}
          onpointerdown={(e) => mine && startDrag(e, 'board', slot)}
          onclick={() => (mine ? tapOwnMonster(slot) : tapRivalMonster(slot))}
        >
          <span class="pose" class:def={inDefense}><CardView cardId={mon.cardId} faceDown={!mon.faceUp} /></span>
          {#if mon.guardianStar}<span class="star-tag"><StarIcon star={mon.guardianStar} /></span>{/if}
          {#if burns(cell)}<Blaze mode="burn" ms={DYING_MS} />{/if}
          {#if stats}
            <span class="stat" class:up={stats.delta > 0} class:down={stats.delta < 0}>
              {inDefense ? '🛡' : '⚔'} {inDefense ? stats.def : stats.atk}
            </span>
          {/if}
        </button>
      {/key}
    {:else if mine && canPlace('monsters', slot)}
      {@render dropZone('monsters', slot)}
    {/if}
  </div>
{/snippet}

{#snippet magic(card: SanitizedMagicTrapSlot | null, slot: number, mine: boolean)}
  {@const cell = slotKey({ seat: mine ? view.yourSeat : oppSeat, slot }, 'magicTraps')}
  <div class="slot" data-cell={cell}>
    {#if card}
      {#key card.uid}
        <button
          class="field-card {director.slotFx[cell] ?? ''}"
          class:cursor={isCursor(cell)}
          class:rival={!mine}
          class:open={mine && canPlace('magicTraps', slot)}
          class:focused={mine && equipping === slot}
          disabled={!mine}
          data-card={card.cardId}
          data-hidden={card.faceUp ? undefined : ''}
          onpointerdown={(e) => mine && startDrag(e, 'set', slot)}
          onclick={() => tapSetCard(slot)}
        >
          <span class="pose"><CardView cardId={card.cardId} faceDown={!card.faceUp && !(mine && equipping === slot)} /></span>
          {#if burns(cell)}<Blaze mode="burn" ms={DYING_MS} />{/if}
        </button>
      {/key}
    {:else if mine && canPlace('magicTraps', slot)}
      {@render dropZone('magicTraps', slot)}
    {/if}
  </div>
{/snippet}

<svelte:window
  onkeydown={pressKey}
  onpointermove={(e) => {
    if (e.movementX || e.movementY) usesKeys = false;
    moveDrag(e);
  }}
  onpointerup={endDrag}
  onpointercancel={() => {
    clearTimeout(holdTimer);
    drag = null;
  }}
/>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="arena"
  class:hand-first={handUp}
  class:by-keys={usesKeys}
  style="--fx-force: {director.slotForce}"
  bind:this={arenaEl}
  onpointerdown={touchArena}
  onpointerover={hover}
  oncontextmenu={(e) => viewCard(cardUnder(e)?.card, cellUnder(e)) && e.preventDefault()}
>
  <header>
    <LpMeter
      player={opp}
      mine={false}
      active={!myTurn && view.status === 'active'}
      connected={view.connected[oppSeat]}
      hurt={director.lpHit?.seat === oppSeat && director.lpHit.delta < 0}
      portrait={rivalFace}
      mood={rivalMood}
    />
    <div class="rival-hand" class:away={!myTurn} title={t.duel.rivalHand}>
      {#each { length: opp.handCount } as _, i (i)}<img src={CARD_BACK} alt="" />{/each}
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
    {#if view.terrain !== 'normal'}
      <div class="field" title={describeTerrain(view.terrain)}><TerrainTypes terrain={view.terrain} stacked /></div>
    {/if}
    {#if boardEl}
      <Ground board={boardEl} terrain={view.terrain} {turned} charge={director.charge} still={handUp || !!director.scene} dim={choosing} />
    {/if}
    <div class="board" class:turned class:sinking={director.fieldFx?.kind === 'vortex'} class:choosing class:windy={director.fieldFx?.kind === 'wind'} bind:this={boardEl}>
      <div class="lane">{#each opp.magicTraps as card, i}{@render magic(card, i, false)}{/each}</div>
      <div class="lane" data-cell="side-{oppSeat}">
        {#each opp.monsters as mon, i}{@render monster(mon, i, false)}{/each}
        <LightSwords turns={opp.remainingTurnsNoAttack} />
        {#if attacker && oppIsOpen}
          <button class="direct" class:cursor={isCursor('direct')} onclick={() => attackTarget('direct')}>{t.actions.directAttack}</button>
        {/if}
      </div>
      <div class="middle"></div>
      <div class="lane" data-cell="side-{view.yourSeat}">
        {#each me.monsters as mon, i}{@render monster(mon, i, true)}{/each}
        <LightSwords turns={me.remainingTurnsNoAttack} />
      </div>
      <div class="lane">{#each me.magicTraps as card, i}{@render magic(card, i, true)}{/each}</div>
    </div>
    {#if director.lpHit && !director.lpHit.told}
      {#key director.lpHit.id}
        <div class="lp-number" class:gain={director.lpHit.delta > 0} style="--force: {director.lpHit.force}">
          {director.lpHit.delta > 0 ? '+' : '−'}{Math.abs(director.lpHit.delta)}
        </div>
      {/key}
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
        {#if describedId !== null}
          <span>{#if usesKeys && describedId === cursorCard}<kbd>{t.keys.viewCard}</kbd> {/if}<CardLine cardId={describedId} terrain={view.terrain} monster={describedMonster} /></span>
        {:else if guide.detail}<span>{guide.detail}</span>{/if}
      </div>

      <!-- What comes next is always in the middle, between the table and the hand -->
      <div class="acts">
        {#if placing}
          {@render act(t.actions.myCards, t.keys.table, showHand)}
          {#if canTurnOver && !joinedMonster}{@render act(t.actions.turnOver, t.keys.turnOver, turnOver)}{/if}
          {@render act(t.actions.place, 'Enter', () => performance.now() - atTableSince > PLACE_GUARD_MS && cursor?.press(), true)}
        {:else if hasSelection}
          {@render act(t.actions.place, 'Enter', showTable, true)}
        {:else if canPlay}
          {@render act(atTable ? t.actions.seeHand : t.actions.seeTable, t.keys.table, atTable ? showHand : showTable)}
        {:else if canAct && !playStep && !asksStar}
          {#if equipping !== null}{@render act(t.common.cancel, 'Esc', goBack)}{/if}
          {#if attackerSlot !== null}{@render act(t.actions.defend, t.keys.defend, () => defend(attackerSlot!))}{/if}
          {@render act(t.actions.endTurn, t.keys.endTurn, endTurn, readySlots.length === 0 && equipping === null)}
        {/if}
      </div>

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
    </div>

    {#if turned}
      <div class="hand shadow" class:deciding={!view.playedThisTurn} aria-label={t.duel.rivalHand}>
        {#each director.rivalHand as key, i (key)}
          {@const isMonsterCard = opp.handMonsters[i]}
          {@const order = director.rivalPick?.taken.indexOf(i) ?? -1}
          <span
            class="hand-card"
            class:beast={isMonsterCard}
            class:looked={director.rivalPick?.looking === i}
            class:taken={order >= 0}
            style="--i: {i}"
            in:fly={{ y: '-120%', duration: RIVAL_CARD_MS }}
            out:fly={{ y: '-120%', duration: RIVAL_CARD_MS }}
            animate:flip={{ duration: RIVAL_CARD_MS }}
          >
            <CardView cardId={null} />
            {#if order >= 0 && director.rivalPick!.total > 1}<span class="order">{order + 1}</span>{/if}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={isMonsterCard ? BEAST_SHAPE : SPELL_SHAPE} />
            </svg>
          </span>
        {/each}
      </div>
    {:else}
      <div class="hand" class:idle={!canPlay} class:resting={!playStep} style="--n: {Math.max(2, hand.length)}" bind:this={handEl}>
        {#each hand as { key, cardId }, idx (key)}
          {@const order = selectedHand.indexOf(idx)}
          <button
            class="hand-card"
            class:selected={order >= 0}
            class:cursor={isCursor(`hand-${idx}`)}
            class:fusable={canPlay && fusable[idx]}
            class:dragging={drag?.moved && drag.from === 'hand' && drag.idx === idx}
            style="--i: {idx}"
            onpointerdown={(e) => startDrag(e, 'hand', idx)}
            onclick={() => touchHandCard(idx)}
            data-card={cardId}
          >
            <CardFace {cardId} terrain={view.terrain} />
            {#if order >= 0 && selectedHand.length > 1}<span class="order">{order + 1}</span>{/if}
          </button>
        {/each}
      </div>
    {/if}
  </section>

  {#if asksStar && starMonster?.cardId != null}
    <div class="star-pick" role="group" aria-label={t.guide.chooseStar}>
      <div>
        {#each getCard(starMonster.cardId).stars as star}
          <button class:cursor={isCursor(`star-${star}`)} onclick={() => chooseStar(star)}>
            <span class="sign"><StarIcon {star} /></span>
            <StarMatch {star} />
          </button>
        {/each}
      </div>
    </div>
  {/if}

  {#if drag?.moved}
    {@const id = { hand: hand[drag.idx], board: me.monsters[drag.idx], set: me.magicTraps[drag.idx] }[drag.from]?.cardId}
    {@const hidden = drag.from === 'hand' ? goesHidden : drag.from === 'board' && !me.monsters[drag.idx]?.faceUp}
    {#if id != null}<div class="drag-ghost" style="left: {drag.x}px; top: {drag.y}px"><CardView cardId={id} faceDown={hidden} /></div>{/if}
  {/if}

  {#if viewedId !== null}
    <CardSheet
      cardId={viewedId}
      monster={viewedMonster}
      terrain={view.terrain}
      hint={viewedHint}
      onActivate={canActivateViewed ? activateViewed : undefined}
      onClose={closeViewer}
    />
  {/if}

  <div class="shade"></div>
  <FieldFx scene={director.fieldFx} />
  <Stage scene={director.scene} banner={director.banner} onSkip={() => director.skip()} />

  {#if view.status === 'finished'}
    <EndScreen {view} {decks} onRematch={() => onSend({ type: 'rematch' })} {onLeave} {onNextRival} />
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
    --gap: clamp(6px, 1.2vw, 16px);
    /* Height of the cards of my hand: at rest, and while choosing one */
    --hh: clamp(104px, 21vh, 190px);
    --big: max(var(--hh), min(45vh, (100vw - 48px - 4 * var(--gap)) / 5 / 0.686));
    --rise: calc(var(--big) - var(--hh));
  }

  /* Light says where to play: while a card is being chosen, everything but the hand stays in the dark */
  .shade {
    position: fixed;
    inset: 0;
    z-index: 20;
    pointer-events: none;
    opacity: 0;
    background: linear-gradient(180deg, rgba(2, 1, 6, 0.64), rgba(2, 1, 6, 0.5) 62%, rgba(2, 1, 6, 0.25));
    transition: opacity 0.45s;
  }
  .hand-first .shade {
    opacity: 1;
  }
  main {
    transition: filter 0.3s;
  }
  .hand-first main {
    filter: blur(3px);
  }
  .hand-first .board :is(.field-card, .drop) {
    pointer-events: none;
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
  .rival-hand.away {
    visibility: hidden;
  }
  .rival-hand img {
    width: 22px;
    height: 32px;
    margin-right: -6px;
    border-radius: 2px;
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
  /* What lies on the table. The slab itself is drawn by Ground, with the camera and the transform given here */
  .board {
    --tilt: 30deg;
    --ch: min(22cqh, 17.4cqw);
    --cw: calc(var(--ch) * 0.686);
    position: relative;
    width: min(94cqw, calc(var(--ch) * 6.5));
    height: 112cqh;
    margin-top: -15cqh;
    padding-block: calc(var(--ch) * 0.08);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    transform-style: preserve-3d;
    transform: rotateX(var(--tilt));
    transition: transform 0.55s cubic-bezier(0.4, 0, 0.2, 1);
    pointer-events: none;
  }
  .field-card,
  .drop {
    pointer-events: auto;
  }
  .hand-first .board {
    --tilt: 50deg;
  }
  /* The table leans back to leave room for the black hole behind it */
  .board.sinking {
    --tilt: 58deg;
  }
  .turned {
    flex-direction: column-reverse;
  }
  .turned .lane {
    flex-direction: row-reverse;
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
  .middle {
    position: relative;
    width: 88%;
    /* The battle zone: monsters meet here, and the future 3D fights will too */
    height: calc(var(--ch) * 0.5);
  }
  /* The terrain lives in the corner, like the FIELD box of the original: the centre belongs to the battles */
  .field {
    position: absolute;
    top: 6px;
    left: 8px;
    z-index: 2;
    padding: 6px 4px;
    border: 1.5px solid color-mix(in srgb, var(--accent) 70%, #000);
    border-radius: 8px;
    background: rgba(9, 7, 14, 0.78);
    font-size: 22px;
    animation: appear 0.4s ease-out;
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
    touch-action: none;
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
  .stat {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    border-radius: 7px;
  }
  .stat,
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
    width: 2em;
    height: 2em;
    border-radius: 50%;
    background: #14101c;
    border: 1px solid var(--gold);
    color: #ffe08a;
    font-size: clamp(12px, 3.1cqh, 19px);
  }
  .up {
    color: var(--buff) !important;
  }
  .down {
    color: var(--debuff) !important;
  }
  .focused {
    transform: translateZ(calc(var(--ch) * 0.28));
  }
  .focused .pose {
    outline: 3px solid #ffd35c;
    outline-offset: 1px;
  }
  /* Ready to attack: a slow golden breath, and nothing written on the art */
  .ready .pose {
    animation: ready 1.6s ease-in-out infinite;
  }
  /* Whoever can be chosen stands on a pool of light that lies on the ground; everybody else waits in the dark */
  .choosing .field-card:not(.focused, .target, .receiver) .pose {
    filter: brightness(0.38) saturate(0.6);
  }
  .choosing .field-card:not(.focused, .target, .receiver) :is(.stat, .star-tag) {
    opacity: 0.45;
  }
  .focused,
  .target,
  .receiver {
    --light: 255 205 92;
  }
  .target {
    --light: 255 62 84;
  }
  .receiver {
    --light: 74 255 158;
  }
  :is(.target, .receiver) .pose {
    border-radius: 5px;
    box-shadow: 0 0 0 3px rgb(var(--light)), 0 0 18px 4px rgb(var(--light) / 0.75);
  }
  :is(.focused, .target, .receiver)::before {
    content: '';
    position: absolute;
    inset: -24% -46%;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(var(--light) / 0.95) 45%, rgb(var(--light) / 0.4) 70%, transparent);
    transform: translateZ(-5px);
    pointer-events: none;
    animation: breathe 1.4s ease-in-out infinite;
  }
  .focused::before {
    transform: translateZ(calc(var(--ch) * -0.27));
  }
  /* The one about to be chosen is held between four corners, like under the cursor of the original */
  :is(.target, .receiver)::after {
    --arm: 24%;
    --line: linear-gradient(rgb(var(--light)), rgb(var(--light)));
    content: '';
    position: absolute;
    inset: -9% -26%;
    background:
      var(--line) 0 0 / var(--arm) 4px, var(--line) 0 0 / 4px var(--arm),
      var(--line) 100% 0 / var(--arm) 4px, var(--line) 100% 0 / 4px var(--arm),
      var(--line) 0 100% / var(--arm) 4px, var(--line) 0 100% / 4px var(--arm),
      var(--line) 100% 100% / var(--arm) 4px, var(--line) 100% 100% / 4px var(--arm);
    background-repeat: no-repeat;
    transform: translateZ(12px);
    pointer-events: none;
    opacity: 0;
  }
  :is(.target, .receiver).pointed::after {
    opacity: 1;
    animation: lock-on 0.22s ease-out;
  }
  /* A finger does not hover: every one that can be chosen shows its corners */
  @media (hover: none) {
    :is(.target, .receiver)::after {
      opacity: 1;
      animation: lock-on 1.4s ease-in-out infinite alternate;
    }
  }
  :is(.target, .receiver).pointed {
    transform: translateZ(calc(var(--ch) * 0.14));
    outline: none;
    filter: none;
  }
  .pointed:is(.target, .receiver)::before {
    transform: translateZ(calc(var(--ch) * -0.13));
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
  /* The chosen cards wait over their zone, and turn face down there */
  .drop.cursor {
    transform-style: preserve-3d;
    transform: translateZ(calc(var(--ch) * 0.16));
    filter: none;
    box-shadow: 0 0 34px rgba(255, 255, 255, 0.6);
  }
  .preview {
    position: absolute;
    inset: 0;
    translate: calc(var(--i) * 9%) calc(var(--i) * -5%) calc(var(--i) * 3px);
    transform-style: preserve-3d;
    transition: transform 0.4s cubic-bezier(0.3, 0.9, 0.4, 1);
  }
  .preview.hidden-face {
    transform: rotateY(180deg);
  }
  .preview.hidden-face.arriving {
    animation: turn-down 0.75s cubic-bezier(0.4, 0, 0.3, 1);
  }

  .star-pick {
    position: fixed;
    left: 50%;
    top: 40%;
    z-index: 54;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 18px;
    border: 2px solid var(--gold);
    border-radius: 18px;
    background: rgba(13, 9, 20, 0.95);
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.85), 0 0 44px rgba(228, 181, 82, 0.35);
    transform: translate(-50%, -50%);
    animation: star-pick 0.28s cubic-bezier(0.2, 1.3, 0.4, 1) both;
  }
  .star-pick > div {
    display: flex;
    gap: 14px;
  }
  .star-pick button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    width: min(150px, 38vw);
    padding: 16px 8px 14px;
    border: 2px solid var(--gold-dim);
    border-radius: 14px;
    background: rgba(228, 181, 82, 0.12);
    font-size: 25px;
    cursor: pointer;
  }
  .star-pick button:hover {
    border-color: var(--gold);
    background: rgba(228, 181, 82, 0.32);
  }
  .sign {
    color: #ffe08a;
    font-size: 58px;
    line-height: 1;
  }
  .direct {
    position: absolute;
    inset: -10% -6%;
    z-index: 4;
    border: 0;
    border-radius: 50%;
    background: radial-gradient(closest-side, rgba(255, 50, 76, 0.62) 30%, rgba(255, 50, 76, 0.28) 70%, transparent);
    color: #fff;
    font-size: calc(var(--ch) * 0.26);
    font-weight: 900;
    text-shadow: 0 3px 10px #000;
    transform: translateZ(8px);
    pointer-events: auto;
    cursor: pointer;
    animation: breathe 1.4s ease-in-out infinite;
  }
  .direct:hover {
    animation: none;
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
    z-index: 5;
    animation: shatter 0.3s ease-out both;
  }
  .field-card.dying .stat,
  .field-card.dying .star-tag {
    opacity: 0;
  }
  .windy {
    --sweep: 1;
  }
  .windy.turned {
    --sweep: -1;
  }
  .windy .field-card.dying {
    transform-origin: 50% 80%;
    animation: sweep-away 0.6s cubic-bezier(0.23, 0.68, 0.5, 1) both;
  }
  @media (prefers-reduced-motion: reduce) {
    .windy .field-card.dying { animation: fade-out 0.3s both; }
    @keyframes fade-out { to { opacity: 0; } }
  }
  .field-card.flip {
    animation: flip 0.48s ease-out both;
  }
  .field-card.buff {
    --fx: #38d399;
    animation: pulse-fx calc(0.6s + var(--fx-force) * 0.12s) ease-out;
  }
  .field-card.debuff {
    --fx: #fb3b5c;
    animation: pulse-fx calc(0.6s + var(--fx-force) * 0.12s) ease-out;
  }
  .lp-number {
    position: absolute;
    left: 50%;
    top: 42%;
    z-index: 57;
    font-size: calc(clamp(46px, 10.5vmin, 104px) * (0.7 + var(--force) * 0.2));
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
  /* A trap wakes up: it trembles, rises from its zone and turns over */
  .field-card.awaken {
    z-index: 6;
    animation: awaken 1.15s ease-in-out both;
  }
  .field-card.awaken .pose {
    box-shadow: 0 0 0 3px #f0abfc, 0 0 46px 12px rgba(217, 70, 239, 0.85);
  }
  /* Dock: my life, the guide and my hand */
  .dock {
    grid-area: dock;
    position: relative;
    z-index: 21;
    display: grid;
    grid-template-columns: minmax(0, 260px) minmax(0, 1fr);
    gap: 8px 10px;
  }
  .guide {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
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
  .acts {
    grid-column: 2;
    display: flex;
    justify-content: center;
    gap: 8px;
  }
  .act:last-child {
    min-width: min(270px, 24vw);
  }
  .act {
    position: relative;
    overflow: hidden;
    min-height: 54px;
    padding: 0 18px;
    border-radius: 11px;
    border: 1.5px solid rgba(255, 255, 255, 0.2);
    background: rgba(255, 255, 255, 0.07);
    color: var(--text);
    font-size: 18px;
    font-weight: 800;
    white-space: nowrap;
    cursor: pointer;
    transition: filter 0.15s, transform 0.1s;
  }
  .act:hover {
    filter: brightness(1.12);
  }
  .act:active {
    transform: scale(0.96);
  }
  kbd {
    margin-left: 12px;
    padding: 2px 8px;
    border: 1px solid currentColor;
    border-bottom-width: 3px;
    border-radius: 6px;
    font-family: inherit;
    font-size: 0.8em;
    font-weight: 700;
    line-height: 1.3;
    opacity: 0.65;
  }
  @media (hover: none), (max-height: 500px), (max-width: 640px) {
    kbd {
      display: none;
    }
  }
  .guide-text kbd {
    margin: 0 4px 0 0;
    padding: 0 5px;
    border-width: 1px;
    line-height: 1;
  }
  /* Where the keyboard is */
  .cursor {
    outline: 4px solid #fff;
    outline-offset: 3px;
    filter: drop-shadow(0 0 14px rgba(255, 255, 255, 0.85));
  }
  .act.main {
    border-color: #fde9a9;
    background: linear-gradient(180deg, #f6d27a, #cb932e);
    color: #1b1204;
  }
  .clock {
    --ring: var(--gold);
    grid-column: 3;
    justify-self: end;
    display: grid;
    place-items: center;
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

  /* It keeps its place in the page: when the cards grow, they spill upwards over the table */
  .hand {
    --card: var(--hh);
    grid-column: 1 / -1;
    display: flex;
    justify-content: center;
    align-content: flex-end;
    align-items: flex-end;
    gap: var(--gap);
    height: calc(var(--hh) + 14px);
    transition: filter 0.35s, transform 0.45s cubic-bezier(0.3, 0.9, 0.3, 1);
  }
  .hand-first .hand {
    --card: var(--big);
  }
  .dock > :global(:not(.hand)) {
    transition: translate 0.34s cubic-bezier(0.3, 0.9, 0.3, 1);
  }
  .hand-first .dock > :global(:not(.hand)) {
    translate: 0 calc(var(--rise) * -1);
  }
  .hand.idle {
    filter: brightness(0.6) saturate(0.7);
  }
  /* The hand has already played: it steps back and the light goes to the table */
  .hand.resting {
    transform: translateY(42%);
    filter: brightness(0.45) saturate(0.6);
  }
  /* The rival's hand: backs in the dark, with just a hint of what hides behind each one */
  .shadow {
    animation: appear 0.4s ease-out;
  }
  .shadow .hand-card {
    cursor: default;
    animation: none;
  }
  /* The card it looks at stands out a little; the ones it takes rise, as mine do */
  .shadow .looked {
    transform: translateY(-6px);
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.75);
  }
  .shadow .taken {
    transform: translateY(-20px);
    box-shadow: 0 0 0 3px #ffd35c, 0 0 24px rgba(255, 190, 40, 0.7);
  }
  .shadow :is(.looked, .taken) :global(.card) {
    filter: brightness(0.75);
  }
  .shadow :global(.card) {
    filter: brightness(0.42);
  }
  .shadow svg {
    --aura: #38e0c8;
    position: absolute;
    left: 20%;
    top: 30%;
    width: 60%;
    fill: var(--aura);
    opacity: 0.75;
    filter: blur(0.7px) drop-shadow(0 0 10px var(--aura));
    animation: haunt 3.4s calc(var(--i) * -0.7s) ease-in-out infinite;
  }
  .shadow .beast svg {
    --aura: #ff9a3d;
  }
  .hand-card {
    position: relative;
    touch-action: none;
    flex-shrink: 0;
    height: var(--card);
    width: calc(var(--card) * 0.686);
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
  @media (hover: hover) {
    .arena:not(.by-keys) .hand:not(.idle) .hand-card:hover {
      transform: translateY(-8px);
    }
  }
  .arena .hand:not(.idle) .hand-card.selected {
    transform: translateY(-14px);
    box-shadow: 0 0 0 3px #ffd35c, 0 0 24px rgba(255, 190, 40, 0.7);
  }
  .hand-card.fusable:not(.selected) {
    box-shadow: 0 0 0 2px rgba(74, 222, 128, 0.75), 0 0 12px rgba(74, 222, 128, 0.35);
  }
  .side {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
  }
  .reverse {
    transform: rotateY(180deg);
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
    text-align: center;
  }
  @media (max-width: 1100px) {
    .arena {
      padding: 8px;
      gap: 7px;
    }
    .guide {
      grid-template-columns: minmax(0, 1fr) auto auto;
    }
  }
  /* No room for the words beside the buttons: they go above */
  @media (max-width: 900px) and (min-height: 501px) {
    .guide {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 6px 10px;
    }
    .guide-text {
      grid-column: 1 / -1;
      align-items: center;
    }
    .dock {
      grid-template-columns: 180px minmax(0, 1fr);
    }
    .acts {
      grid-column: 1;
      gap: 6px;
    }
    .act {
      flex: 0 1 auto;
      padding: 0 10px;
      font-size: 15px;
    }
    .act:last-child {
      flex-grow: 1;
      min-width: 0;
    }
    .act kbd {
      margin-left: 6px;
      padding-inline: 5px;
    }
    .clock {
      grid-column: 2;
    }
  }
  /* A phone lying down: the table takes the whole height, and what to read and press stays under the right thumb */
  @media (orientation: landscape) and (max-height: 500px) {
    .arena {
      --side: 224px;
      --gap: 8px;
      --hh: 24vh;
      --edge-l: max(8px, env(safe-area-inset-left));
      --edge-r: max(8px, env(safe-area-inset-right));
      --room: calc(100vw - var(--edge-l) - var(--edge-r) - var(--side) - 26px);
      --big: min(100dvh - 86px, var(--room) / 3.9 / 0.686);
      --rise: 0px;
      grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr) var(--side);
      grid-template-areas: 'main head' 'main me' 'main guide';
      gap: 6px;
      padding: 6px var(--edge-r) 6px var(--edge-l);
    }
    header,
    .dock {
      display: contents;
    }
    .dock > :global(*) {
      position: relative;
      z-index: 21;
    }
    .rival-hand {
      display: none;
    }
    .tools {
      grid-area: main;
      place-self: start;
      flex-direction: column;
      z-index: 22;
    }
    .tools .icon-btn {
      height: 36px;
    }
    .board {
      --ch: min(21cqh, 17.4cqw);
      height: 107cqh;
      margin-top: -3cqh;
    }
    /* The cards spread less, so the outer ones do not fall off the edge */
    .lane {
      gap: calc(var(--ch) * 0.36);
    }
    .field {
      top: auto;
      bottom: 4px;
      left: 0;
      padding: 3px 2px;
      font-size: 17px;
      pointer-events: none;
    }
    .guide {
      grid-area: guide;
      grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) auto;
      gap: 8px;
      padding: 10px;
    }
    .guide-text {
      grid-column: 1 / -1;
      align-self: center;
      text-align: center;
    }
    .guide-text > span {
      white-space: normal;
    }
    .acts {
      grid-column: 1;
      flex-wrap: wrap;
      gap: 6px;
    }
    .act {
      flex: 1 1 auto;
      min-height: 38px;
      padding: 0 4px;
      font-size: 13.5px;
      white-space: nowrap;
    }
    .act:last-child {
      flex-basis: 100%;
      min-width: 0;
    }
    .clock {
      grid-column: 2;
    }
    /* There is no room for both: the hand comes over the table to choose, and leaves it whole to fight */
    .hand {
      grid-area: main;
      align-self: center;
      align-items: center;
      justify-self: center;
      height: auto;
      padding-top: 30px;
    }
    .arena:not(.hand-first) .hand {
      transform: translateY(100vh);
    }
    /* The rival's hand comes up only while it chooses */
    .arena .hand.shadow.deciding {
      align-self: end;
      transform: none;
    }
  }
  @media (max-width: 640px) and (orientation: portrait) {
    .arena {
      --gap: 8px;
      --room: calc(100vw - 40px);
      --hh: min(21vh, (100vw - 48px) / 5 / 0.686);
      --big: min(30vh, var(--room) / 3 / 0.686);
      --rise: calc(var(--big) * 1.1 - var(--hh));
    }
    header {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .rival-hand {
      display: none;
    }
    .board {
      --tilt: 20deg;
      --ch: min(20.5cqh, 23.5cqw);
      width: 95cqw;
      height: 100cqh;
      margin-top: 0;
    }
    .lane {
      gap: calc(var(--ch) * 0.1);
    }
    .pose.def {
      transform: rotate(90deg) scale(0.68);
    }
    .hand-first .board {
      --tilt: 40deg;
    }
    .dock {
      grid-template-columns: minmax(0, 1fr);
    }
    .guide {
      grid-template-columns: minmax(0, 1fr) auto;
      min-height: 118px;
      padding: 8px 10px;
    }
    .guide-text {
      grid-column: 1 / -1;
      align-items: center;
      text-align: center;
    }
    .guide-text > span {
      white-space: normal;
    }
    .guide-text strong {
      font-size: 16px;
    }
    .acts {
      grid-column: 1;
      gap: 6px;
    }
    .act {
      flex: 1 1 auto;
      min-height: 50px;
      padding: 0 7px;
      font-size: 15px;
    }
    .act:last-child {
      flex-grow: 3;
      min-width: 0;
    }
    .clock {
      grid-column: 2;
    }
    /* No room beside the board: it lies down on the rim below */
    .field {
      top: auto;
      bottom: 0;
      left: 50%;
      translate: -50%;
      padding: 1px 9px;
      font-size: 15px;
    }
    .star-tag {
      font-size: 12px;
    }
  }

  /* Five cards do not fit side by side on a phone and stay readable: they are held like a real hand, one over the next */
  @media ((orientation: landscape) and (max-height: 500px)), ((max-width: 640px) and (orientation: portrait)) {
    .hand-first .hand {
      --cw: calc(var(--big) * 0.686);
      gap: 0;
    }
    .hand-first .hand-card {
      rotate: calc((var(--i) - (var(--n) - 1) / 2) * 1.6deg);
      transform-origin: 50% 100%;
    }
    .hand-first .hand-card + .hand-card {
      margin-left: calc(min(var(--cw) + 8px, (var(--room) - var(--cw)) / (var(--n) - 1)) - var(--cw));
    }
    /* It rises over its text box, so the numbers of the next card stay in sight */
    .arena.hand-first .hand:not(.idle) .hand-card.selected {
      z-index: 2;
      rotate: 0deg;
      transform: translateY(-24%);
    }
    .hand-first .order {
      left: 26px;
    }
  }

  @keyframes appear {
    from { opacity: 0; }
  }
  @keyframes land {
    from { opacity: 0; transform: translateZ(420px) rotateY(var(--spin, 180deg)) rotateX(-50deg); }
    72% { opacity: 1; transform: translateZ(0); }
  }
  @keyframes turn-down {
    from, 25% { transform: rotateY(0deg); }
  }
  @keyframes haunt {
    50% { opacity: 0.3; transform: scale(0.93); }
  }
  @keyframes deal {
    from { opacity: 0; transform: translate(40vw, -20vh) rotate(24deg); }
  }
  @keyframes shatter {
    30% { filter: brightness(3); transform: scale(1.08); }
  }
  @keyframes flip {
    from { transform: translateZ(6px) rotateY(-90deg); }
    45% { transform: translateZ(90px) rotateY(-40deg); }
  }
  @keyframes pulse-fx {
    30% {
      filter: brightness(calc(1.4 + var(--fx-force) * 0.35));
      transform: scale(calc(1.04 + var(--fx-force) * 0.07));
      box-shadow: 0 0 0 calc(1px + var(--fx-force) * 2px) var(--fx), 0 0 calc(var(--fx-force) * 26px) calc(var(--fx-force) * 3px) var(--fx);
    }
  }
  @keyframes lp-number {
    from { opacity: 0; transform: translate(-50%, -50%) scale(2.6); }
    18% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    78% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    to { opacity: 0; transform: translate(-50%, -80%) scale(0.9); }
  }
  @keyframes breathe {
    50% { opacity: 0.5; }
  }
  @keyframes lock-on {
    from { opacity: 0.35; scale: 1.25; }
  }
  @keyframes sweep-away {
    0% { transform: translateZ(6px); }
    22% { filter: brightness(1.65); transform: translate3d(calc(28% * var(--sweep)), -4%, 22px) rotateZ(calc(18deg * var(--sweep))) rotateX(-18deg); }
    60% { opacity: 0.85; }
    100% { opacity: 0; transform: translate3d(calc(200% * var(--sweep)), -48%, 68px) rotateZ(calc(94deg * var(--sweep))) rotateX(-62deg) scale(0.5); }
  }
  @keyframes dot {
    50% { opacity: 0.25; }
  }
  @keyframes ready {
    50% { outline: 3px solid rgba(255, 211, 92, 0.95); filter: brightness(1.14); }
  }
  @keyframes star-pick {
    from { opacity: 0; transform: translate(-50%, -50%) scale(0.7); }
  }
  @keyframes awaken {
    12%, 28% { transform: translateZ(14px) rotate(-5deg); }
    20%, 36% { transform: translateZ(18px) rotate(5deg); }
    70% { transform: translateZ(150px) scale(1.35) rotateY(0deg); }
    100% { transform: translateZ(190px) scale(1.7) rotateY(90deg); filter: brightness(2.4); }
  }
</style>
