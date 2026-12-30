import { describe, expect, it } from 'vitest';
import rawArtUrls from '../../../shared/generated/card-art-urls.json';
import rawCards from '../../../shared/generated/cards.json';
import type { CardTemplate } from '../../../shared/types';
import { TERRAINS } from './ground/shaders';
import { CARD_BACK, CARD_PICTURES, CATEGORY_ICONS, SONGS, STAR_ICONS, TERRAIN_PICTURES, TERRAIN_RELIEFS, TYPE_ICONS } from './media';

const cards = rawCards as CardTemplate[];
const artUrls = rawArtUrls as Record<string, string>;

/** A file renamed or forgotten while replacing media must stop the build, not show a broken picture. */
describe('web/media', () => {
  it('has a picture for every card, type, star and category', () => {
    expect(CARD_BACK).toBeTruthy();
    for (const { id, name, type, category, stars } of cards) {
      expect(CARD_PICTURES[id] ?? artUrls[id], name).toBeTruthy();
      expect(category === 'monster' ? TYPE_ICONS[type] : CATEGORY_ICONS[category], type).toBeTruthy();
      for (const star of stars) expect(STAR_ICONS[star], star).toBeTruthy();
    }
  });

  it('has a texture and a song for every terrain, and the songs of the menu and the end', () => {
    for (const terrain of TERRAINS) {
      expect(TERRAIN_PICTURES[terrain], terrain).toBeTruthy();
      expect(TERRAIN_RELIEFS[terrain], terrain).toBeTruthy();
      expect(SONGS[terrain], terrain).toBeTruthy();
    }
    for (const moment of ['menu', 'victory', 'defeat']) expect(SONGS[moment], moment).toBeTruthy();
  });
});
