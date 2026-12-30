import type { Terrain } from '@shared/types';
import { SONGS } from './media';
import { audioOutput } from './sound.svelte';

/** Every moment has the song of its name in web/media/music; it repeats until the moment changes. */
export type MusicSection = 'menu' | Terrain | 'victory' | 'defeat';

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

  const element = new Audio(SONGS[section]);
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
