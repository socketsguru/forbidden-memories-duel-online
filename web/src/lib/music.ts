import type { Terrain } from '@shared/types';
import { audioOutput } from './sound.svelte';

export type MusicSection = 'menu' | Terrain | 'victory' | 'defeat';

/**
 * The song of every moment. To change one, replace its file in web/public/music with another of the same name,
 * or drop in a file of any format and write its name here. They all repeat until the moment changes.
 */
export const SONGS: Record<MusicSection, string> = {
  menu: 'menu.mp3',
  normal: 'normal.mp3',
  forest: 'forest.mp3',
  wasteland: 'wasteland.mp3',
  mountain: 'mountain.mp3',
  sogen: 'sogen.mp3',
  umi: 'umi.mp3',
  yami: 'yami.mp3',
  victory: 'victory.mp3',
  defeat: 'defeat.mp3',
};

const VOLUME = 0.3;
const FADE_SECONDS = 0.7;

interface Playing {
  section: MusicSection;
  element: HTMLAudioElement;
  gain: GainNode;
}

let wanted: MusicSection | null = null;
let playing: Playing | null = null;

function fadeOut({ element, gain }: Playing): void {
  const now = gain.context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
  setTimeout(() => {
    element.pause();
    element.removeAttribute('src');
    gain.disconnect();
  }, FADE_SECONDS * 1000);
}

/** Plays the song of this moment, or none. Before the first tap it only takes note: browsers allow no sound yet. */
export function playMusic(section: MusicSection | null): void {
  wanted = section;
  const context = audioOutput();
  if (!context || playing?.section === (section ?? undefined)) return;
  if (playing) fadeOut(playing);
  playing = null;
  if (!section) return;

  const element = new Audio(`/music/${SONGS[section]}`);
  element.loop = true;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, context.currentTime);
  gain.gain.linearRampToValueAtTime(VOLUME, context.currentTime + FADE_SECONDS);
  context.createMediaElementSource(element).connect(gain).connect(context.destination);
  playing = { section, element, gain };
  element.play().catch((err) => console.warn(`No music for "${section}":`, err));
}

/** Starts what was waiting for the first tap. */
export function resumeMusic(): void {
  playMusic(wanted);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) playing?.element.pause();
  else void playing?.element.play().catch(() => undefined);
});
