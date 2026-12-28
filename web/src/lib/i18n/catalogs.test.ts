import { describe, expect, it } from 'vitest';
import rawCards from '../../../../shared/generated/cards.json';
import { STARTER_DECKS } from '../../../../shared/decks';
import type { CardTemplate } from '../../../../shared/types';
import { CATALOGS, pickLocale } from './catalogs';

const cards = rawCards as CardTemplate[];

describe.each(Object.entries(CATALOGS))('language "%s"', (_, messages) => {
  it('names every monster type, guardian star and deck in the game', () => {
    const monsters = cards.filter((c) => c.category === 'monster');
    for (const type of new Set(monsters.map((c) => c.type))) expect(messages.monsterTypes[type], type).toBeTruthy();
    for (const star of new Set(cards.flatMap((c) => c.stars))) expect(messages.stars[star], star).toBeTruthy();
    for (const deck of STARTER_DECKS) expect(messages.decks[deck.id], deck.id).toBeTruthy();
  });

  it('explains the same special cards as the reference language', () => {
    expect(Object.keys(messages.cardEffects)).toEqual(Object.keys(CATALOGS.es.cardEffects));
  });
});

describe('pickLocale', () => {
  it('ignores regions and falls back to Spanish', () => {
    expect(pickLocale(['es-MX', 'en'])).toBe('es');
    expect(pickLocale(['ja'])).toBe('es');
  });
});
