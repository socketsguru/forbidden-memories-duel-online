/// <reference types="vite/client" />

/**
 * Every picture, song and sound of the game, by the name of its file in web/media.
 * To replace one, drop a file with the same name and any of these formats: nothing here has to change.
 */
function byName(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]));
}

/** By card id. They win over the scans that come from the internet, and `back` is the back of them all. */
export const CARD_PICTURES = byName(
  import.meta.glob<string>('../../media/cards/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
);
export const TYPE_ICONS = byName(
  import.meta.glob<string>('../../media/types/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
);
export const STAR_ICONS = byName(
  import.meta.glob<string>('../../media/stars/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
);
/** Spells, traps, equips and rituals. */
export const CATEGORY_ICONS = byName(
  import.meta.glob<string>('../../media/categories/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
);
export const TERRAIN_PICTURES = byName(
  import.meta.glob<string>('../../media/terrain/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
);
/** What the light and the 3D table read of each of those pictures. */
export const TERRAIN_RELIEFS = byName(
  import.meta.glob<string>('../../media/terrain-relief/*.webp', { eager: true, query: '?url', import: 'default' })
);
/** By deck id. A rival without a picture here is drawn by portraits.ts. */
export const RIVAL_PICTURES = byName(
  import.meta.glob<string>('../../media/rivals/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
);
export const SONGS = byName(
  import.meta.glob<string>('../../media/music/*.{mp3,ogg,m4a,wav}', { eager: true, query: '?url', import: 'default' })
);
/** By the name of the effect. One without a recording here is synthesized by sound.svelte.ts. */
export const SOUNDS = byName(
  import.meta.glob<string>('../../media/sounds/*.{mp3,ogg,m4a,wav}', { eager: true, query: '?url', import: 'default' })
);

export const CARD_BACK = CARD_PICTURES.back;
