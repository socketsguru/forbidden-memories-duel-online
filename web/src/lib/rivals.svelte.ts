import type { DeckSummary } from '@shared/types';

/** Machine rivals this browser has met, by deck id. It is the only progress there is until accounts exist. */
const STORAGE_KEY = 'fm_rivals';

interface RivalRecord {
  duels: number;
  wins: number;
}

function load(): Record<string, RivalRecord> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const rivals = $state<Record<string, RivalRecord>>(load());

function update(deckId: string, change: Partial<RivalRecord>): void {
  // Another tab may have played since this one was opened
  Object.assign(rivals, load());
  const { duels = 0, wins = 0 } = rivals[deckId] ?? {};
  rivals[deckId] = { duels: duels + (change.duels ?? 0), wins: wins + (change.wins ?? 0) };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rivals));
}

export const meetRival = (deckId: string) => update(deckId, { duels: 1 });
export const beatRival = (deckId: string) => update(deckId, { wins: 1 });

export function isBeaten(deckId: string): boolean {
  return (rivals[deckId]?.wins ?? 0) > 0;
}

/** Someone still undefeated, chosen by luck; anybody once they have all fallen. */
export function nextRival(decks: DeckSummary[], except: string): string {
  const others = decks.filter((deck) => deck.id !== except);
  const pending = others.filter((deck) => !isBeaten(deck.id));
  const pool = pending.length > 0 ? pending : isBeaten(except) ? others : decks.filter((deck) => deck.id === except);
  return pool[Math.floor(Math.random() * pool.length)].id;
}
