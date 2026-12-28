import type { ClashEvent, CombinationStep, DuelEvent, PlayerView, SlotRef, ViewBeat } from '@shared/types';
import { describeEffect, describeTerrain, getArtUrl, terrainName } from './game-data';
import { t } from './i18n';
import { playSound } from './sound.svelte';

export type SlotFx = 'dying' | 'buff' | 'debuff' | 'flip';

export type Scene =
  | { kind: 'combine'; id: number; step: CombinationStep; phase: 'in' | 'merge' | 'result' }
  | { kind: 'spell' | 'trap'; id: number; cardId: number; mine: boolean; text: string }
  | { kind: 'clash'; id: number; clash: ClashEvent; mine: boolean; phase: 'face' | 'strike' | 'end' };

export interface Banner {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'me' | 'opp' | 'neutral';
}

export interface LpHit {
  id: number;
  seat: 0 | 1;
  delta: number;
}

interface Update {
  view: PlayerView;
  beats: ViewBeat[];
}

const ART_WAIT_MS = 800;

export function slotKey({ seat, slot }: SlotRef, zone: 'monsters' | 'magicTraps' = 'monsters'): string {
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
  slotFx = $state.raw<Record<string, SlotFx>>({});
  shaking = $state(false);
  busy = $state(false);

  private queue: Update[] = [];
  private nextId = 1;
  private stopped = false;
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
    }
    this.busy = false;
  }

  private async openDuel(view: PlayerView, beats: ViewBeat[]): Promise<void> {
    this.view = view;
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

  private async markSlots(keys: string[], fx: SlotFx, ms: number): Promise<void> {
    this.slotFx = Object.fromEntries(keys.map((key) => [key, fx]));
    await this.wait(ms);
    this.slotFx = {};
  }

  private async play({ event, view }: ViewBeat): Promise<void> {
    const isMine = (seat: 0 | 1) => seat === view.yourSeat;

    switch (event.kind) {
      case 'turn': {
        const mine = isMine(event.seat);
        this.view = view;
        playSound(mine ? 'myTurn' : 'oppTurn');
        await this.showBanner(
          { title: mine ? t.banner.yourTurn : t.banner.rivalTurn(view.players[event.seat].name), tone: mine ? 'me' : 'opp' },
          950
        );
        break;
      }
      case 'draw':
        this.view = view;
        for (let i = 0; i < event.count; i++) {
          playSound('draw');
          await this.wait(110);
        }
        await this.wait(isMine(event.seat) ? 250 : 80);
        break;
      case 'combine':
        this.view = view;
        for (const step of event.steps) await this.playCombination(step);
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
      case 'spell':
      case 'trap':
        await preloadArt([event.cardId]);
        playSound(event.kind);
        this.scene = {
          kind: event.kind,
          id: this.nextId++,
          cardId: event.cardId,
          mine: isMine(event.seat),
          text: describeEffect(event.cardId),
        };
        await this.wait(1500);
        this.scene = null;
        this.view = view;
        break;
      case 'fizzle':
        this.view = view;
        playSound('fail');
        await this.showBanner({ title: t.banner.noEffect, tone: 'neutral' }, 800);
        break;
      case 'terrain':
        this.view = view;
        playSound('buff');
        await this.showBanner(
          { title: t.banner.terrain(terrainName(event.terrain)), subtitle: describeTerrain(event.terrain), tone: 'neutral' },
          1400
        );
        break;
      case 'reveal':
        this.view = view;
        playSound('flip');
        await this.markSlots(event.targets.map((target) => slotKey(target)), 'flip', 480);
        break;
      case 'stats':
        this.view = view;
        playSound(event.delta < 0 ? 'debuff' : 'buff');
        await this.markSlots(event.targets.map((target) => slotKey(target)), event.delta < 0 ? 'debuff' : 'buff', 750);
        break;
      case 'destroy':
        playSound('shatter');
        await this.markSlots(event.targets.map((target) => slotKey(target, event.zone)), 'dying', 560);
        this.view = view;
        break;
      case 'seal':
        this.view = view;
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
        this.view = view;
        break;
      case 'lp':
        this.view = view;
        if (event.delta === 0) break;
        playSound(event.delta < 0 ? 'damage' : 'heal');
        this.lpHit = { id: this.nextId++, seat: event.seat, delta: event.delta };
        this.shaking = event.delta < 0;
        await this.wait(850);
        this.shaking = false;
        this.lpHit = null;
        break;
      case 'end':
        await this.wait(450);
        playSound(view.winnerSeat === view.yourSeat ? 'win' : 'lose');
        this.view = view;
        break;
    }
  }

  private async playCombination(step: CombinationStep): Promise<void> {
    await preloadArt([step.a, step.b, step.resultId]);
    const id = this.nextId++;
    this.scene = { kind: 'combine', id, step, phase: 'in' };
    playSound('swirl');
    await this.wait(550);
    this.scene = { kind: 'combine', id, step, phase: 'merge' };
    await this.wait(380);
    this.scene = { kind: 'combine', id, step, phase: 'result' };
    const sound = { fusion: 'fusion', equip: 'buff', fail_keep_first: 'fail', fail_keep_second: 'fail' } as const;
    playSound(sound[step.outcome]);
    await this.wait(step.outcome === 'fusion' ? 1150 : 800);
  }

  private async playClash(clash: Extract<DuelEvent, { kind: 'clash' }>, mine: boolean): Promise<void> {
    await preloadArt([clash.attackerCard, clash.defenderCard]);
    const id = this.nextId++;
    const hasStar = clash.attackerStar !== null || clash.defenderStar !== null;
    this.scene = { kind: 'clash', id, clash, mine, phase: 'face' };
    playSound('charge');
    if (hasStar) {
      await this.wait(450);
      playSound('star');
    }
    await this.wait(hasStar ? 850 : 800);
    this.scene = { kind: 'clash', id, clash, mine, phase: 'strike' };
    playSound('strike');
    await this.wait(260);
    this.scene = { kind: 'clash', id, clash, mine, phase: 'end' };
    if (clash.destroyed !== 'none') playSound('shatter');
    await this.wait(650);
    this.scene = null;
  }
}
