import {
  EXODIA_IDS,
  MAGIC_BURN_AMOUNTS,
  MAGIC_DEBUFF_AMOUNTS,
  MAGIC_DESTROY_BY_TYPE,
  MAGIC_HEAL_AMOUNTS,
} from '@shared/catalog';
import type {
  AttackEvent,
  ClashEvent,
  CombinationStep,
  DuelEvent,
  PlayerView,
  SlotRef,
  Terrain,
  ViewBeat,
  Zone,
} from '@shared/types';
import { FX, type FxKind, totalTime } from './field-fx';
import { getArtUrl, terrainName } from './game-data';
import { t } from './i18n';
import { type SoundName, playSound } from './sound.svelte';

export type SlotFx = 'dying' | 'buff' | 'debuff' | 'flip' | 'awaken';

/** Only an attack that fails goes through `block` and `counter`: it is stopped, and the blow comes back. */
export type ClashPhase = 'face' | 'star' | 'strike' | 'block' | 'counter' | 'hit' | 'burn';

/** The pieces arrive, the seal is drawn, Exodia wakes up, strikes, and its light goes out. */
export type ExodiaPhase = 'gather' | 'seal-open' | 'rise' | 'blast' | 'gone';

export type Scene =
  | {
      kind: 'combine';
      id: number;
      cards: LineCard[];
      step: CombinationStep | null;
      phase: 'line' | 'merge' | 'result';
      terrain: Terrain;
      force: number;
    }
  | { kind: 'exodia'; id: number; phase: ExodiaPhase; pieces: number }
  | { kind: 'spell' | 'trap'; id: number; cardId: number; mine: boolean }
  | { kind: 'clash'; id: number; clash: ClashEvent; mine: boolean; phase: ClashPhase; force: number };

/** A card waiting in the fusion line. The key keeps its element alive while it moves forward. */
export interface LineCard {
  key: number;
  cardId: number;
}

/** A spell or trap striking the board; cells are `data-cell` names. */
export interface FieldFxScene {
  id: number;
  kind: FxKind;
  cells: string[];
  force: number;
}

export interface Banner {
  id: number;
  title: string;
  subtitle?: string;
  /** Shows whom this terrain helps and hurts under the title. */
  terrain?: Terrain;
  tone: 'me' | 'opp' | 'neutral';
  /** Shown under the board, to leave it in sight. */
  low?: boolean;
}

export interface LpHit {
  id: number;
  seat: 0 | 1;
  delta: number;
  force: number;
  /** Its number was already seen over the beaten card. */
  told: boolean;
}

/** Life points that each side of a battle between monsters loses. A defending monster shields its player. */
export function lossOf({ attackerPower, defenderPower, defenderMode }: ClashEvent): { attacker: number; defender: number } {
  const margin = attackerPower - defenderPower;
  return { attacker: Math.max(0, -margin), defender: defenderMode === 'def' ? 0 : Math.max(0, margin) };
}

/** How violent a blow looks and sounds, from 1 to 4. */
function forceOf(damage: number): number {
  return Math.min(4, 1 + Math.floor(Math.abs(damage) / 1000));
}

/** An equip card that gives thousands must not look like one that gives hundreds. */
function forceOfBoost(bonus: number): number {
  return Math.max(1, Math.min(4, Math.round(Math.abs(bonus) / 350)));
}

/** Volume of a sound for each force. */
const STRENGTH = [0, 0.45, 0.7, 1, 1.35];

/** The rival going over its hand: the card it looks at, and the ones it already took, in order. */
export interface RivalPick {
  looking: number | null;
  taken: number[];
  total: number;
}

interface PendingFx {
  kind: FxKind;
  force: number;
}

interface Update {
  view: PlayerView;
  beats: ViewBeat[];
}

const ART_WAIT_MS = 800;
/** The rival studies its hand, moves from card to card and takes the ones it wants, like the cursor of the original. */
const STUDY_MS = 600;
const LOOK_MS = 170;
const TAKE_MS = 420;
const DECIDED_MS = 450;
/** A card of the rival's hand arriving from the deck, or leaving for the table. */
export const RIVAL_CARD_MS = 380;
const ORBIT_MS = 1300;
const REJECT_MS = 900;
const EQUIP_MS = 1000;
/** A defeated card burns away, and a direct blow bursts. */
export const BURN_MS = 1300;
/** Cards never move in a battle: the one that strikes just lights up. */
const PRESENCE_MS = 280;
/** The slash and the points lost, seen together. */
const HIT_MS = 950;
/** An attack that was not strong enough is stopped. */
const BLOCK_MS = 560;
export const DYING_MS = 950;
export const BLAST_MS = 1050;

const FX_BY_CARD: Record<number, FxKind> = {
  336: 'vortex', // Dark Hole
  337: 'lightning', // Raigeki
  661: 'burst', // Crush Card
  672: 'wind', // Harpie's Feather Duster
};
/** `cast` sounds once when the effect starts, `hit` every time it strikes a target. */
const FX_SOUNDS: Record<FxKind, { cast?: SoundName; hit?: SoundName }> = {
  lightning: { hit: 'thunder' },
  vortex: { cast: 'vortex', hit: 'swallow' },
  fire: { cast: 'fire', hit: 'explosion' },
  heal: { cast: 'heal' },
  wind: { cast: 'wind', hit: 'flip' },
  curse: { hit: 'curse' },
  burst: { hit: 'explosion' },
};

/** The card itself says how big its effect looks: Sparks is a spark, Dian Keto a flood of light. */
function fxForCard(cardId: number): PendingFx | null {
  const burn = MAGIC_BURN_AMOUNTS[cardId];
  const heal = MAGIC_HEAL_AMOUNTS[cardId];
  // A feather is all it takes
  if (FX_BY_CARD[cardId]) return { kind: FX_BY_CARD[cardId], force: FX_BY_CARD[cardId] === 'wind' ? 1 : 3 };
  if (burn) return { kind: 'fire', force: burn >= 1000 ? 4 : burn >= 500 ? 3 : burn >= 200 ? 2 : 1 };
  if (heal) return { kind: 'heal', force: heal >= 5000 ? 4 : heal >= 2000 ? 3 : heal >= 1000 ? 2 : 1 };
  if (MAGIC_DEBUFF_AMOUNTS[cardId]) return { kind: 'curse', force: forceOfBoost(MAGIC_DEBUFF_AMOUNTS[cardId]) };
  if (MAGIC_DESTROY_BY_TYPE[cardId]) return { kind: 'burst', force: 2 };
  return null;
}

/** A counter can change what the next beat should show, or resolve entirely in the combination. */
function trapFx(cardId: number, spell: PendingFx | null): PendingFx | null {
  switch (cardId) {
    case 687: return spell; // reflected spell, same fire
    case 688: return { kind: 'fire', force: spell?.force ?? 1 };
    case 689: // the combination or the stats beat shows the reversal
    case 690: return null;
    default: return { kind: 'burst', force: 2 };
  }
}

export function slotKey({ seat, slot }: SlotRef, zone: Zone = 'monsters'): string {
  return `${zone}-${seat}-${slot}`;
}

/** Waits (briefly) for the big art, so cinematics do not start with blank cards. */
function preloadArt(cardIds: (number | null)[]): Promise<unknown> {
  const loads = cardIds.flatMap((id) => {
    const url = id === null ? null : getArtUrl(id, 'large');
    if (!url) return [];
    const img = new Image();
    img.src = url;
    return [img.decode().catch(() => undefined)];
  });
  return Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, ART_WAIT_MS))]);
}

/**
 * Turns the server's beats into a sequence the player can follow.
 * It only decides order, timing and sound; the state always comes from the server.
 */
export class Director {
  /** What the player is seeing right now; may be behind the server while animations play. */
  view = $state.raw<PlayerView | null>(null);
  scene = $state.raw<Scene | null>(null);
  banner = $state.raw<Banner | null>(null);
  lpHit = $state.raw<LpHit | null>(null);
  /** The battle just seen already showed how much was lost. */
  private lossTold = false;
  slotFx = $state.raw<Record<string, SlotFx>>({});
  /** How big the mark on those slots is. */
  slotForce = $state(1);
  fieldFx = $state.raw<FieldFxScene | null>(null);
  rivalPick = $state.raw<RivalPick | null>(null);
  /** One key per card of the rival's hand, so the cards it takes are the ones seen leaving. */
  rivalHand = $state.raw<number[]>([]);
  /** The monster on its way to the battle zone, until its attack is resolved. */
  charge = $state.raw<AttackEvent | null>(null);
  /** Goes up with every hit that shakes the table. */
  shakes = $state(0);
  shakeForce = 1;
  busy = $state(false);

  private queue: Update[] = [];
  private nextId = 1;
  private stopped = false;
  /** Effect of the card just revealed; it plays when its first consequence arrives. */
  private pendingFx: PendingFx | null = null;
  private finishWait: (() => void) | null = null;

  push(update: Update): void {
    this.queue.push(update);
    if (!this.busy) void this.run();
  }

  /** Jumps to the end of the current step. */
  skip(): void {
    this.finishWait?.();
  }

  stop(): void {
    this.stopped = true;
    this.queue = [];
    this.skip();
  }

  private async run(): Promise<void> {
    this.busy = true;
    while (this.queue.length > 0 && !this.stopped) {
      const { view, beats } = this.queue.shift()!;
      if (view.gameId !== this.view?.gameId) {
        await this.openDuel(view, beats);
      } else {
        for (const beat of beats) {
          if (this.stopped) break;
          await this.play(beat);
        }
      }
      this.view = view;
      this.trackRivalHand(view);
    }
    this.busy = false;
  }

  private async openDuel(view: PlayerView, beats: ViewBeat[]): Promise<void> {
    this.view = view;
    this.rivalPick = null;
    this.trackRivalHand(view);
    const isFresh = view.status === 'active' && view.turnNumber === 1 && !view.playedThisTurn && beats.length === 0;
    if (!isFresh) return;
    const mine = view.activeSeat === view.yourSeat;
    playSound('duel');
    await this.showBanner(
      {
        title: t.banner.duel,
        subtitle: mine ? t.banner.youStart : t.banner.rivalStarts(view.players[view.activeSeat].name),
        tone: mine ? 'me' : 'opp',
      },
      1700
    );
  }

  private trackRivalHand(view: PlayerView, taken: number[] = []): void {
    const count = view.players[view.yourSeat === 0 ? 1 : 0].handCount;
    const kept = this.rivalHand.filter((_, i) => !taken.includes(i)).slice(0, count);
    while (kept.length < count) kept.push(this.nextId++);
    this.rivalHand = kept;
  }

  private wait(ms: number): Promise<void> {
    if (document.hidden || this.stopped) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.finishWait = null;
        resolve();
      };
      const timer = setTimeout(done, ms);
      this.finishWait = done;
    });
  }

  private async showBanner(banner: Omit<Banner, 'id'>, ms: number): Promise<void> {
    this.banner = { ...banner, id: this.nextId++ };
    await this.wait(ms);
    this.banner = null;
  }

  /**
   * Strikes the given cells one by one with the pending effect, marking each as it is hit.
   * Returns after the last hit, or false right away when no effect was pending.
   */
  private async castPendingFx(cells: string[], mark?: SlotFx, occupied = cells): Promise<boolean> {
    if (!this.pendingFx) return false;
    const { kind, force } = this.pendingFx;
    this.pendingFx = null;
    const id = this.nextId++;
    const { cast, hit } = FX_SOUNDS[kind];
    this.fieldFx = { id, kind, cells, force };
    setTimeout(() => {
      if (this.fieldFx?.id === id) this.fieldFx = null;
    }, totalTime(kind, cells.length));

    if (cast) playSound(cast, STRENGTH[force]);
    await this.wait(FX[kind].impactMs);
    for (const [i, cell] of cells.entries()) {
      if (i > 0) await this.wait(FX[kind].stepMs);
      // The feather keeps moving across gaps without sounding a hit there.
      if (kind === 'wind' && !occupied.includes(cell)) continue;
      if (hit) playSound(hit, STRENGTH[force]);
      if (mark) this.slotFx = { ...this.slotFx, [cell]: mark };
      if (kind !== 'heal' && kind !== 'wind') this.shake(kind === 'fire' ? force : 1);
    }
    return true;
  }

  private shake(force: number): void {
    this.shakeForce = force;
    this.shakes++;
  }

  /** Shows the pending effect on the cells, or just the plain mark and its sound. */
  private async strikeSlots(cells: string[], fx: SlotFx, sound: SoundName, ms: number, occupied = cells): Promise<void> {
    if (!(await this.castPendingFx(cells, fx, occupied))) {
      playSound(sound);
      this.slotFx = Object.fromEntries(cells.map((cell) => [cell, fx]));
    }
    await this.wait(ms);
    this.slotFx = {};
  }

  private async play({ event, view }: ViewBeat): Promise<void> {
    const isMine = (seat: 0 | 1) => seat === view.yourSeat;

    switch (event.kind) {
      case 'turn': {
        const mine = isMine(event.seat);
        this.view = view;
        this.pendingFx = null;
        this.charge = null;
        playSound('spin');
        playSound(mine ? 'myTurn' : 'oppTurn');
        await this.showBanner(
          {
            title: mine ? t.banner.yourTurn : t.banner.rivalTurn(view.players[event.seat].name),
            tone: mine ? 'me' : 'opp',
            low: true,
          },
          1150
        );
        break;
      }
      case 'timeout':
        playSound('fail');
        await this.showBanner(
          {
            title: t.banner.timeout,
            subtitle: isMine(event.seat) ? t.banner.timeoutHint : view.players[event.seat].name,
            tone: isMine(event.seat) ? 'opp' : 'me',
          },
          1300
        );
        break;
      case 'draw':
        this.view = view;
        this.trackRivalHand(view);
        for (let i = 0; i < event.count; i++) {
          playSound('draw');
          await this.wait(110);
        }
        await this.wait(isMine(event.seat) ? 250 : RIVAL_CARD_MS + 400);
        break;
      case 'pick':
        if (!isMine(event.seat)) await this.showRivalPick(event.handIndices);
        this.view = view;
        this.rivalPick = null;
        if (isMine(event.seat)) break;
        this.trackRivalHand(view, event.handIndices);
        playSound('draw');
        await this.wait(RIVAL_CARD_MS);
        break;
      case 'combine':
        this.view = view;
        await this.playCombination(event.steps, view.terrain);
        this.scene = null;
        break;
      case 'summon':
        this.view = view;
        playSound('summon');
        await this.wait(600);
        break;
      case 'set':
        this.view = view;
        playSound('set');
        await this.wait(450);
        break;
      case 'position':
        this.view = view;
        playSound('flip');
        await this.wait(320);
        break;
      case 'star':
        this.view = view;
        if (isMine(event.seat)) playSound('star');
        break;
      case 'attack':
        this.view = view;
        this.charge = event;
        playSound('advance');
        await this.wait(620);
        break;
      case 'spell':
      case 'trap':
        if (event.kind === 'trap') {
          // The view still has the trap on the board: it wakes up in its own zone while the attacker waits
          this.slotFx = { [slotKey(event, 'magicTraps')]: 'awaken' };
          playSound('awaken');
          await this.wait(1100);
        }
        await preloadArt([event.cardId]);
        playSound(event.kind);
        this.scene = {
          kind: event.kind,
          id: this.nextId++,
          cardId: event.cardId,
          mine: isMine(event.seat),
        };
        await this.wait(1300);
        this.scene = null;
        this.slotFx = {};
        this.view = view;
        this.pendingFx = event.kind === 'trap' ? trapFx(event.cardId, this.pendingFx) : fxForCard(event.cardId);
        break;
      case 'fizzle':
        this.view = view;
        this.pendingFx = null;
        playSound('fail');
        await this.showBanner({ title: t.banner.noEffect, tone: 'neutral' }, 800);
        break;
      case 'terrain':
        this.view = view;
        playSound('buff');
        await this.showBanner(
          { title: t.banner.terrain(terrainName(event.terrain)), terrain: event.terrain, tone: 'neutral' },
          1400
        );
        break;
      case 'reveal':
        this.view = view;
        await this.strikeSlots(event.targets.map((target) => slotKey(target)), 'flip', 'flip', 480);
        break;
      case 'stats': {
        const fx = event.delta < 0 ? 'debuff' : 'buff';
        this.slotForce = forceOfBoost(event.delta);
        // Without a spell to show, the new numbers change together with the glow
        if (!this.pendingFx) this.view = view;
        await this.strikeSlots(event.targets.map((target) => slotKey(target)), fx, fx, 750);
        this.view = view;
        break;
      }
      case 'destroy': {
        const cells = event.targets.map((target) => slotKey(target, target.zone));
        // Both sweeps cross five slots, even if only one card is left.
        const sweep = this.pendingFx?.kind === 'lightning' || this.pendingFx?.kind === 'wind';
        const { seat, zone } = event.targets[0];
        const row = view.players[seat][zone].map((_, slot) => slotKey({ seat, slot }, zone));
        // The black hole opens behind the other player's side: whatever is closest falls first
        if (this.pendingFx?.kind === 'vortex') {
          const distance = (cell: string) => {
            const [zone, seat] = cell.split('-');
            return Number(seat) === view.activeSeat ? (zone === 'monsters' ? 2 : 3) : zone === 'monsters' ? 1 : 0;
          };
          cells.sort((a, b) => distance(a) - distance(b));
        }
        await this.strikeSlots(sweep ? row : cells, 'dying', 'shatter', this.pendingFx?.kind === 'wind' ? 680 : DYING_MS, cells);
        this.charge = null;
        this.view = view;
        break;
      }
      case 'seal':
        this.view = view;
        playSound('swords');
        await this.wait(1500);
        await this.showBanner(
          {
            title: isMine(event.seat) ? t.banner.youAreSealed : t.banner.rivalIsSealed(view.players[event.seat].name),
            subtitle: t.banner.sealedFor(event.turns),
            tone: isMine(event.seat) ? 'opp' : 'me',
          },
          1300
        );
        break;
      case 'clash':
        await this.playClash(event, isMine(event.seat));
        this.charge = null;
        this.view = view;
        break;
      case 'lp':
        if (event.delta !== 0) await this.castPendingFx([`side-${event.seat}`]);
        else this.pendingFx = null;
        this.view = view;
        if (event.delta === 0) break;
        playSound(event.delta < 0 ? 'damage' : 'count');
        this.lpHit = { id: this.nextId++, seat: event.seat, delta: event.delta, force: forceOf(event.delta), told: this.lossTold };
        if (event.delta < 0 && !this.lossTold) this.shake(forceOf(event.delta));
        if (event.delta <= -3000) playSound('explosion');
        await this.wait(this.lossTold ? 750 : 1050);
        this.lpHit = null;
        this.lossTold = false;
        break;
      case 'end':
        await this.wait(450);
        if (view.winReason === 'exodia') await this.playExodia(view);
        this.view = view;
        break;
    }
  }

  /** Which cards it takes, and in what order, is seen before anything happens; what they are stays hidden. */
  private async showRivalPick(handIndices: number[]): Promise<void> {
    const total = handIndices.length;
    const taken: number[] = [];
    let looking = 0;
    this.rivalPick = { looking, taken: [], total };
    await this.wait(STUDY_MS);
    for (const index of handIndices) {
      while (looking !== index) {
        looking += Math.sign(index - looking);
        playSound('move');
        this.rivalPick = { looking, taken: [...taken], total };
        await this.wait(LOOK_MS);
      }
      taken.push(index);
      playSound('tap');
      this.rivalPick = { looking, taken: [...taken], total };
      await this.wait(TAKE_MS);
    }
    this.rivalPick = { looking: null, taken, total };
    await this.wait(DECIDED_MS);
  }

  private async playExodia(finished: PlayerView): Promise<void> {
    await preloadArt([...EXODIA_IDS]);
    const id = this.nextId++;
    const show = (phase: ExodiaPhase, pieces: number = EXODIA_IDS.length) => {
      this.scene = { kind: 'exodia', id, phase, pieces };
    };

    show('gather', 0);
    await this.wait(600);
    for (const i of EXODIA_IDS.keys()) {
      show('gather', i + 1);
      // The head, the last one, falls the hardest
      playSound('piece', i === EXODIA_IDS.length - 1 ? 1.4 : 0.8);
      await this.wait(i === EXODIA_IDS.length - 1 ? 1100 : 520);
    }
    show('seal-open');
    playSound('unseal');
    await this.wait(1700);
    show('rise');
    playSound('titan');
    await this.wait(3000);
    show('blast');
    playSound('obliterate');
    this.shake(4);
    await this.wait(1750);
    // The result is already there when the light goes out
    this.view = finished;
    show('gone');
    await this.wait(800);
    this.scene = null;
  }

  /** All the cards line up first; then they merge one by one from the left, like in the original game. */
  private async playCombination(steps: CombinationStep[], terrain: Terrain): Promise<void> {
    let cards: LineCard[] = [steps[0].a, ...steps.map((step) => step.b)].map((cardId, key) => ({ key, cardId }));
    await preloadArt([...cards.map((card) => card.cardId), ...steps.map((step) => step.resultId)]);
    const id = this.nextId++;
    const show = (phase: 'line' | 'merge' | 'result', step: CombinationStep | null = null) => {
      this.scene = { kind: 'combine', id, cards, step, phase, terrain, force: forceOfBoost(step?.bonusDelta ?? 0) };
    };

    show('line');
    for (const _ of cards) {
      playSound('draw');
      await this.wait(170);
    }
    await this.wait(450);

    for (const [i, step] of steps.entries()) {
      const failed = step.outcome.startsWith('fail');
      show('merge', step);
      playSound(failed ? 'reject' : step.outcome === 'equip' ? 'equip' : 'swirl');
      await this.wait(step.outcome === 'fusion' ? ORBIT_MS : failed ? REJECT_MS : EQUIP_MS);

      const [first, second, ...waiting] = cards;
      const survivor = step.outcome === 'fail_keep_second' || step.resultId === second.cardId ? second : first;
      const merged = step.outcome === 'fusion' ? { key: steps.length + 1 + i, cardId: step.resultId } : survivor;
      cards = [merged, ...waiting];
      show('result', step);
      if (step.outcome === 'fusion') playSound('fusion');
      if (step.outcome === 'equip') {
        const { force } = this.scene as Extract<Scene, { kind: 'combine' }>;
        playSound(step.bonusDelta < 0 ? 'debuff' : 'empower', STRENGTH[force]);
        playSound('count');
        this.shake(force);
      }
      await this.wait(failed ? 550 : i < steps.length - 1 ? 1250 : 1550);
    }
  }

  private async playClash(clash: Extract<DuelEvent, { kind: 'clash' }>, mine: boolean): Promise<void> {
    await preloadArt([clash.attackerCard, clash.defenderCard]);
    const id = this.nextId++;
    const hasStar = clash.attackerStar !== null || clash.defenderStar !== null;
    const direct = clash.targetSlot === 'direct';
    const margin = clash.attackerPower - clash.defenderPower;
    const force = forceOf(margin);
    const show = (phase: ClashPhase) => {
      this.scene = { kind: 'clash', id, clash, mine, phase, force };
    };

    show('face');
    playSound('charge');
    await this.wait(hasStar ? 650 : 800);
    if (hasStar) {
      show('star');
      playSound('star');
      await this.wait(1000);
    }
    show('strike');
    playSound('charge');
    await this.wait(PRESENCE_MS);

    const stopped = clash.destroyed === 'attacker' || clash.destroyed === 'none';
    if (!direct && stopped) {
      show('block');
      playSound('block');
      await this.wait(BLOCK_MS);
      if (margin === 0) {
        this.scene = null;
        return;
      }
      show('counter');
      playSound('charge');
      await this.wait(PRESENCE_MS);
    }

    show('hit');
    playSound('strike');
    this.lossTold = lossOf(clash).attacker + lossOf(clash).defender > 0;
    if (direct) {
      // The stronger the monster, the more blows it lands, each one harder
      for (let blow = 1; blow <= force; blow++) {
        this.shake(blow);
        if (blow > 1) playSound(blow === 4 ? 'thunder' : 'strike');
        await this.wait(170);
      }
      await this.wait(BLAST_MS - 170);
    } else {
      this.shake(force);
      await this.wait(HIT_MS);
      if (clash.destroyed !== 'none') {
        show('burn');
        playSound('fire');
        await this.wait(BURN_MS);
      }
    }
    this.scene = null;
  }
}
