/**
 * Faces of the rivals, drawn for this game out of a few shapes over a 100 x 100 frame.
 * Every head shares the same place, so blinking, breathing and gestures work for all of them.
 */
export interface Portrait {
  sky: [string, string];
  skin: string;
  hair: string;
  /** Lighter locks, a hat, whatever goes in a second color. */
  accent: string;
  eyes: string;
  clothes: string;
  trim: string;
  /** Behind the head. */
  back?: string;
  /** Over the forehead. */
  front?: string;
  /** Second color over the hair. */
  locks?: string;
  /** Second color behind the head, over `back`. */
  backLocks?: string;
  gaze?: 'sharp' | 'round' | 'soft';
  collar?: 'high' | 'open' | 'robe' | 'jacket';
  /** Drawn above everything else; `behindHair` goes under the front hair. */
  extra?: string;
  behindHair?: string;
  smile?: 'smirk' | 'grin' | 'calm' | 'lips';
  hideEyes?: boolean;
}

export const PORTRAITS: Record<string, Portrait> = {
  // Seto Kaiba
  dragons: {
    sky: ['#2b5f9e', '#0a1530'], skin: '#f1cfae', hair: '#5a3a22', accent: '#7c5433', eyes: '#3f7fd0', clothes: '#e9edf5', trim: '#3558a8',
    back: 'M29 50C24 22 38 9 52 10c17 0 26 14 20 41l-3 9-5-14H36l-4 14z',
    front: 'M31 47c-3-16 2-28 19-29 17 0 23 12 19 29l-4-9-3 7-4-11-4 13-5-14-5 13-3-10-4 9-2-8z',
    locks: 'M38 21c6-5 16-6 23-1-7-1-15-1-23 1z',
    gaze: 'sharp', collar: 'high', smile: 'calm',
  },
  // Weevil Underwood
  insects: {
    sky: ['#5d8a2a', '#142408'], skin: '#f0d3b0', hair: '#3fa7a0', accent: '#77d2c6', eyes: '#4a5a2a', clothes: '#4d7a35', trim: '#d9b13b',
    back: 'M25 55c-5-25 6-41 25-41s31 16 25 41l-4 8H29z',
    front: 'M28 43c0-17 9-24 22-24s22 7 22 24c-6-7-13-9-22-9s-16 2-22 9z',
    locks: 'M35 26c8-6 21-6 29 0-9-2-20-2-29 0z',
    gaze: 'round', collar: 'jacket', smile: 'grin',
    extra:
      '<g fill="rgba(255,255,220,.22)" stroke="#e2b93b" stroke-width="2.6"><circle cx="41" cy="48.5" r="8.8"/><circle cx="59" cy="48.5" r="8.8"/></g><path d="M44 25l6-6 6 6-6 5z" fill="#e2b93b" stroke="#7a5a10"/><path d="M47 21l-4-6M53 21l4-6" stroke="#e2b93b" stroke-width="1.6"/>',
  },
  // Rex Raptor
  dinosaurs: {
    sky: ['#9a4a22', '#260c06'], skin: '#efc9a2', hair: '#7a4a2a', accent: '#c0303a', eyes: '#5a3a8a', clothes: '#5c6b2f', trim: '#d8c06a',
    back: 'M27 42c-4 18-5 30-2 40l9-5 3-24h26l3 24 9 5c3-10 2-22-2-40z',
    front: 'M31 41l5 13 3-10 4 6 3-8h8l3 8 4-6 3 10 5-13z',
    gaze: 'sharp', collar: 'jacket', smile: 'grin',
    extra:
      '<path d="M27 40c-2-20 9-29 23-29s25 9 23 29c-14-5-32-5-46 0z" fill="#c0303a"/><path d="M26 42c14-6 34-6 48 0v-6c-14-6-34-6-48 0z" fill="#8e1d28"/><path d="M41 28l4 4-4 4M50 26v7M59 28l-4 4 4 4" stroke="#ffe0b0" stroke-width="1.8" fill="none"/>',
  },
  // Yugi Muto
  yami: {
    sky: ['#6a3fa8', '#160a30'], skin: '#f6d6b8', hair: '#1c1426', accent: '#f0c93c', eyes: '#7a3fd0', clothes: '#27336e', trim: '#d8b03a',
    back: 'M32 52L14 47l13-6L9 27l19 4L21 9l18 13L50 1l11 21L79 9l-7 22 19-4-18 14 13 6-18 5z',
    backLocks: 'M31 47l-12-1 11-5L16 30l15 4-5-17 15 11 9-19 9 19 15-11-5 17 15-4-14 11 11 5-12 1z',
    front: 'M32 43c1-11 8-18 18-18s17 7 18 18l-8-8H40z',
    locks: 'M31 47l3-17 6 8 2-16 7 14 3-15 4 14 6-12 2 14 5-6-1 17-5-8-3 8-6-12-4 11-6-11-4 12-4-9z',
    gaze: 'round', collar: 'high', smile: 'calm',
    extra: '<path d="M41 70h18v4.5H41z" fill="#15121d"/><path d="M43 84h14l-7 12z" fill="#e3b83c" stroke="#7a5a10"/><circle cx="50" cy="88" r="1.7" fill="#7a5a10"/>',
  },
  // Mako Tsunami
  aqua: {
    sky: ['#2489b5', '#04182e'], skin: '#d19a6a', hair: '#1f2c4d', accent: '#3b4f82', eyes: '#2f5fa8', clothes: '#2a6f8f', trim: '#e8efe9',
    back: 'M28 51L18 41l10-4-6-14 13 5 5-15 9 10 11-11 3 14 14-4-7 14 11 5-11 10-6 9H34z',
    front: 'M31 42l2-15 9-5 9 2 10-3 8 7 0 14-7-6H38z',
    gaze: 'sharp', collar: 'open', smile: 'grin',
    extra: '<path d="M29.5 38c13-5 28-5 41 0v-5.5c-13-5-28-5-41 0z" fill="#e8efe9"/><path d="M70 35l10 6-3 1 1 5-8-7z" fill="#cfdcd6"/><path d="M44 92l6-6 6 6-6 4z" fill="#e8efe9"/>',
  },
  // Joey Wheeler
  warriors: {
    sky: ['#3f7a4a', '#0b1d12'], skin: '#f4cfa6', hair: '#d9a63a', accent: '#f0cd6e', eyes: '#7a5226', clothes: '#e8ecef', trim: '#3f6bb0',
    back: 'M27 56l-7-9 6-3-6-11 8 0-2-12 11 3 3-10 9 6 9-7 3 10 12-2-3 11 9 1-6 10 6 4-7 9-5 7H33z',
    front: 'M30 46l1-17 8-8 11-2 12 3 8 9 0 15-5-9-2 9-6-11-3 10-5-10-5 11-4-9-5 8z',
    locks: 'M36 27l9-5-3 8 9-6 0 7 7-5 1 6-9-1-8 3z',
    gaze: 'round', collar: 'jacket', smile: 'smirk',
  },
  // Téa Gardner
  fairies: {
    sky: ['#c06a94', '#3a1030'], skin: '#f8d8bd', hair: '#6b3f26', accent: '#8f5a38', eyes: '#3a7fc8', clothes: '#e58bb0', trim: '#fff1f6',
    back: 'M27 68C20 30 32 13 50 13s30 17 23 55l-9 2-2-22H38l-2 22z',
    front: 'M30 48c-2-19 7-28 20-28s22 9 20 28l-5-11c-10 2-19 0-25-6-1 6-5 10-10 17z',
    locks: 'M37 25c7-5 18-5 25 0-8-2-17-2-25 0z',
    gaze: 'soft', collar: 'open', smile: 'lips',
  },
  // Bandit Keith
  machines: {
    sky: ['#6b7280', '#14171d'], skin: '#e9bd94', hair: '#d6b04a', accent: '#efd98a', eyes: '#333', clothes: '#39404d', trim: '#b9333f',
    back: 'M27 44l-4 20 7-4 0 9 7-7h26l7 7 0-9 7 4-4-20z',
    front: 'M31 43l2 11 4-9M69 43l-2 11-4-9z',
    gaze: 'sharp', collar: 'jacket', smile: 'smirk', hideEyes: true,
    behindHair: '<path d="M37 60c2 9 8 13 13 13s11-4 13-13l-6 3H43z" fill="#b98d4a" opacity=".55"/>',
    extra:
      '<path d="M28 42c-2-20 9-28 22-28s24 8 22 28c-13-6-31-6-44 0z" fill="#b9333f"/><path d="M28.5 32c13-6 30-6 43 0l.5 5c-13-6-31-6-44 0z" fill="#f3f3f3"/><path d="M50 15l1.5 4h4l-3 2.5 1 4-3.5-2.5-3.5 2.5 1-4-3-2.5h4z" fill="#fff"/><path d="M71 38l10 3-5 2 3 6-9-6z" fill="#b9333f"/><path d="M32 45h36l-2 7c-1 3-3 4-6 4s-6-1-8-6h-4c-2 5-5 6-8 6s-5-1-6-4z" fill="#15171c"/><path d="M36 47l6 0-4 6z" fill="#fff" opacity=".35"/>',
  },
  // Bonz
  zombies: {
    sky: ['#4a5a4e', '#0b120e'], skin: '#c3c9a8', hair: '#d9dccb', accent: '#a7ab98', eyes: '#c23a3a', clothes: '#4b3a55', trim: '#8a7a96',
    back: 'M30 48c-3-14 2-28 14-33L41 3l9 8 9-8-3 12c12 5 17 19 14 33l-5 8H35z',
    front: 'M32 40c2-12 9-17 18-17s16 5 18 17l-8-7-5 5-5-6-5 6-5-5z',
    gaze: 'sharp', collar: 'robe', smile: 'grin',
    behindHair:
      '<path d="M34 46c4-3 9-3 13 0l-1 8c-4 2-8 2-11 0zM66 46c-4-3-9-3-13 0l1 8c4 2 8 2 11 0z" fill="#3c3a40" opacity=".7"/><path d="M36 60l5 5M64 60l-5 5" stroke="#8b9272" stroke-width="1.5"/>',
    extra: '<path d="M44 14h12l1-4H43z" fill="#7a2f3a"/>',
  },
  // Tristan Taylor
  beasts: {
    sky: ['#8a6a32', '#20140a'], skin: '#efc7a0', hair: '#4a2f1d', accent: '#6b4529', eyes: '#6b4a2a', clothes: '#3a5a8a', trim: '#f0e4c8',
    back: 'M29 50c-4-16 0-30 14-34L58 3c2 5 1 9-1 13 13 5 18 18 14 34l-4 6H33z',
    front: 'M32 42c0-9 4-15 12-18L60 6c1 6 0 11-3 16 8 3 11 11 11 20l-6-8H38z',
    locks: 'M46 25L58 11c0 5-1 9-4 13z',
    gaze: 'sharp', collar: 'jacket', smile: 'calm',
  },
  // Ishizu Ishtar
  plants: {
    sky: ['#2f8a72', '#06231f'], skin: '#c08a5c', hair: '#17131c', accent: '#e9c24a', eyes: '#3f8fd0', clothes: '#f2ecdc', trim: '#e9c24a',
    back: 'M29 44c-7 18-8 34-6 46l13-2 2-36h24l2 36 13 2c2-12 1-28-6-46C70 22 62 14 50 14s-20 8-21 30z',
    front: 'M31 48c-2-18 6-27 19-27s21 9 19 27l-4-13H35z',
    gaze: 'soft', collar: 'robe', smile: 'lips',
    extra:
      '<path d="M30.5 35c12-5 27-5 39 0v-5c-12-5-27-5-39 0z" fill="#e9c24a"/><path d="M50 27l5 5-5 7-5-7z" fill="#e9c24a" stroke="#7a5a10"/><circle cx="50" cy="33" r="2" fill="#2f7fd0"/><path d="M38 78c7 6 17 6 24 0l2 8c-8 7-20 7-28 0z" fill="#e9c24a"/><path d="M32 57v9M68 57v9" stroke="#e9c24a" stroke-width="3.4"/>',
  },
  // Shadi
  rocks: {
    sky: ['#a8873f', '#251a08'], skin: '#b57b4c', hair: '#efe9da', accent: '#d8cfb8', eyes: '#8fc6ea', clothes: '#efe9da', trim: '#d9ab35',
    back: 'M27 44c-3 16-4 30-1 40l10 2 2-34h24l2 34 10-2c3-10 2-24-1-40z',
    front: 'M28 40c-3-20 8-28 22-28s25 8 22 28c-6-6-13-8-22-8s-16 2-22 8z',
    locks: 'M29 33c12-11 27-13 40-8-13 0-27 3-40 13zM33 22c10-6 20-7 29-3-10-1-20 1-31 8z',
    gaze: 'soft', collar: 'robe', smile: 'calm',
    extra:
      '<path d="M32 56v5M68 56v5" stroke="#d9ab35" stroke-width="1.8"/><circle cx="32" cy="64" r="3.4" fill="#d9ab35"/><circle cx="68" cy="64" r="3.4" fill="#d9ab35"/><g fill="none" stroke="#d9ab35" stroke-width="2.6"><circle cx="50" cy="83" r="3.6"/><path d="M50 87v10M45 90h10"/></g>',
  },
  // Mai Valentine
  wings: {
    sky: ['#8a4fb0', '#210a33'], skin: '#f8d9bb', hair: '#e8c353', accent: '#f8e08e', eyes: '#7a4fc0', clothes: '#6b3f94', trim: '#f4f0fa',
    back: 'M28 42c-10 8-14 20-9 30-6 7-5 15 1 22l14-3 2-38h28l2 38 14 3c6-7 7-15 1-22 5-10 1-22-9-30C70 20 62 11 50 11S30 20 28 42z',
    backLocks: 'M25 62c-4 8-3 16 0 24M75 62c4 8 3 16 0 24',
    front: 'M30 50c-4-20 6-31 20-31s24 11 20 31c-1-9-4-14-9-18-8 5-18 4-22 1-4 4-8 9-9 17z',
    locks: 'M38 24c7-4 17-4 24 1-8-1-16-1-24-1z',
    gaze: 'soft', collar: 'open', smile: 'lips',
  },
  // Arkana
  spellcasters: {
    sky: ['#8a2338', '#1f060d'], skin: '#efd0b4', hair: '#2a1a1c', accent: '#b3263c', eyes: '#8a2338', clothes: '#7a1c30', trim: '#e0b84a',
    back: 'M30 42c-4 14-4 24 0 32l8-6V46h24v22l8 6c4-8 4-18 0-32z',
    front: 'M32 42l3 10 3-10zM68 42l-3 10-3-10z',
    gaze: 'sharp', collar: 'high', smile: 'smirk',
    behindHair: '<path d="M33 43h34l-1 9c-4 5-11 4-14 0h-4c-3 4-10 5-14 0z" fill="#f4f0ea"/><path d="M50 43h17l-1 9c-4 5-11 4-14 0h-2z" fill="#1b1418"/>',
    extra: '<path d="M22 40c18-6 38-6 56 0l-3 4c-16-5-34-5-50 0z" fill="#4d0f1d"/><path d="M32 38L30 10c13-4 27-4 40 0l-2 28c-12-3-24-3-36 0z" fill="#7a1c30"/><path d="M31.6 32c12-3 25-3 36.8 0l-.4 6c-12-3-24-3-36 0z" fill="#e0b84a"/><path d="M43 62c3-2 5-1 7 0 2-1 4-2 7 0 2 1 4 0 5-2-1 5-7 6-12 4-5 2-11 1-12-4 1 2 3 3 5 2z" fill="#2a1a1c"/>',
  },
  // Yami Bakura
  fiends: {
    sky: ['#51607f', '#0a0d1a'], skin: '#f4ded0', hair: '#e8ecf4', accent: '#b9c3d8', eyes: '#8a4a3a', clothes: '#2c3f63', trim: '#e3b83c',
    back: 'M29 50L12 55l9-9L8 38l15-1L17 20l15 8 1-18 13 11L58 5l4 15 16-9-4 17 16 0-12 11 12 8-13 1 7 13-13-5 5 22-13-9H37l-13 9 6-22-13 6z',
    backLocks: 'M27 44l-8-1 9-4zM73 44l9-1-9-5zM30 62l-6 10 9-6zM70 62l6 10-9-6z',
    front: 'M31 48l1-19 9-8 9 3 10-4 9 10 0 18-5-12-2 10-6-13-5 12-6-12-5 12-4-9z',
    gaze: 'sharp', collar: 'open', smile: 'smirk',
    extra: '<g fill="none" stroke="#e3b83c" stroke-width="2"><circle cx="50" cy="89" r="6.5"/><path d="M50 83.5l4.5 8h-9z"/></g><path d="M40 77l7 6M60 77l-7 6" stroke="#6a4a2a" stroke-width="1.3"/>',
  },
  // Any person at the other side of the network
  human: {
    sky: ['#3f4a78', '#0b0d1c'], skin: '#2b2440', hair: '#46375f', accent: '#5b487c', eyes: '#ffd35c', clothes: '#46375f', trim: '#ffd35c',
    back: 'M20 78c-4-40 8-68 30-68s34 28 30 68z',
    front: 'M27 60c-4-28 7-44 23-44s27 16 23 44c-3-20-11-29-23-29s-20 9-23 29z',
    gaze: 'sharp', collar: 'robe',
  },
};
