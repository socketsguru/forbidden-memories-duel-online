/** Sound effects are synthesized with Web Audio, unless web/media/sounds has a recording with the same name. */

import { SOUNDS } from './media';

const STORAGE_KEY = 'fm_muted';
const MASTER_VOLUME = 0.5;

interface ToneOptions {
  freq: number;
  to?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  /** Seconds at full volume before fading out; without it a sound is just a short hit. */
  hold?: number;
}

interface NoiseOptions {
  from: number;
  to: number;
  duration: number;
  gain?: number;
  delay?: number;
  hold?: number;
  filter?: BiquadFilterType;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

export const soundSettings = $state({ muted: localStorage.getItem(STORAGE_KEY) === '1' });

export function toggleMuted(): void {
  soundSettings.muted = !soundSettings.muted;
  localStorage.setItem(STORAGE_KEY, soundSettings.muted ? '1' : '0');
}

/** Browsers only allow audio after a user gesture. */
export function unlockAudio(): void {
  if (!context) {
    context = new AudioContext();
    const limiter = context.createDynamicsCompressor();
    master = context.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(limiter).connect(context.destination);
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (context.state === 'suspended') void context.resume();
}

/** Lets the music share the same output; null until the first tap. */
export function audioOutput(): AudioContext | null {
  return context;
}

/** How strong the effect being played sounds. */
let level = 1;

function envelope(start: number, duration: number, volume: number, hold = 0): GainNode {
  const peak = volume * level;
  const gain = context!.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  if (hold > 0) gain.gain.setValueAtTime(peak, start + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  gain.connect(master!);
  return gain;
}

function tone({ freq, to = freq, duration, type = 'sine', gain = 0.3, delay = 0, hold }: ToneOptions): void {
  const start = context!.currentTime + delay;
  const osc = context!.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + duration);
  osc.connect(envelope(start, duration, gain, hold));
  osc.start(start);
  osc.stop(start + duration);
}

function noise({ from, to, duration, gain = 0.3, delay = 0, hold, filter = 'bandpass' }: NoiseOptions): void {
  const start = context!.currentTime + delay;
  const source = context!.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const biquad = context!.createBiquadFilter();
  biquad.type = filter;
  biquad.frequency.setValueAtTime(from, start);
  biquad.frequency.exponentialRampToValueAtTime(to, start + duration);
  source.connect(biquad).connect(envelope(start, duration, gain, hold));
  source.start(start);
  source.stop(start + duration);
}

function chord(freqs: number[], spacing: number, options: Omit<ToneOptions, 'freq' | 'delay'>): void {
  freqs.forEach((freq, i) => tone({ ...options, freq, delay: i * spacing }));
}

/** A blast with body: the roar stays in the range small speakers can play. */
function boom(gain: number, duration: number): void {
  noise({ from: 2600, to: 260, duration, gain, hold: duration * 0.25, filter: 'lowpass' });
  noise({ from: 700, to: 180, duration: duration * 1.3, gain: gain * 1.1, hold: duration * 0.35 });
  tone({ freq: 170, to: 55, duration: duration * 0.8, type: 'triangle', gain: gain * 0.7, hold: 0.08 });
}

const EFFECTS = {
  tap: () => tone({ freq: 620, to: 880, duration: 0.07, type: 'triangle', gain: 0.18 }),
  move: () => tone({ freq: 760, duration: 0.035, type: 'triangle', gain: 0.12 }),
  untap: () => tone({ freq: 620, to: 420, duration: 0.07, type: 'triangle', gain: 0.14 }),
  error: () => chord([190, 150], 0.09, { duration: 0.14, type: 'square', gain: 0.1 }),
  draw: () => noise({ from: 1800, to: 5200, duration: 0.11, gain: 0.22 }),
  summon: () => {
    noise({ from: 500, to: 90, duration: 0.3, gain: 0.45, filter: 'lowpass' });
    tone({ freq: 150, to: 48, duration: 0.34, gain: 0.6 });
    tone({ freq: 440, to: 880, duration: 0.3, type: 'triangle', gain: 0.12, delay: 0.05 });
  },
  set: () => noise({ from: 900, to: 260, duration: 0.14, gain: 0.35 }),
  swirl: () => {
    // Each lap of the two cards is faster and higher than the last one
    [0, 0.42, 0.74, 0.98, 1.14].forEach((delay, lap) => {
      noise({ from: 500 + lap * 300, to: 1800 + lap * 700, duration: 0.3, gain: 0.12 + lap * 0.03, delay });
    });
    tone({ freq: 140, to: 1250, duration: 1.3, type: 'sawtooth', gain: 0.07 });
  },
  fusion: () => {
    noise({ from: 6000, to: 700, duration: 0.5, gain: 0.28 });
    chord([523, 659, 784, 1047], 0.05, { duration: 0.6, type: 'triangle', gain: 0.2 });
  },
  fail: () => chord([300, 240, 180], 0.1, { duration: 0.2, type: 'triangle', gain: 0.2 }),
  // Two cards knock against each other, and the loser falls away
  reject: () => {
    noise({ from: 700, to: 1700, duration: 0.24, gain: 0.25 });
    noise({ from: 1900, to: 300, duration: 0.2, gain: 0.8, delay: 0.27 });
    tone({ freq: 210, to: 95, duration: 0.24, type: 'square', gain: 0.16, delay: 0.27 });
    tone({ freq: 620, to: 130, duration: 0.5, type: 'triangle', gain: 0.24, delay: 0.38 });
  },
  advance: () => {
    noise({ from: 300, to: 1500, duration: 0.5, gain: 0.5, hold: 0.2 });
    tone({ freq: 110, to: 240, duration: 0.5, type: 'sawtooth', gain: 0.12, hold: 0.2 });
  },
  // Four heartbeats that speed up, then the card snaps open
  awaken: () => {
    [0, 0.24, 0.42, 0.56].forEach((delay, i) => tone({ freq: 190, to: 80, duration: 0.16, type: 'triangle', gain: 0.4 + i * 0.08, delay }));
    tone({ freq: 160, to: 1300, duration: 0.95, type: 'sawtooth', gain: 0.14, hold: 0.6 });
    noise({ from: 900, to: 4200, duration: 0.3, gain: 0.6, delay: 0.85 });
  },
  spell: () => chord([660, 880, 1175, 1568], 0.06, { duration: 0.42, gain: 0.16 }),
  trap: () => {
    chord([311, 294, 220], 0.09, { duration: 0.4, type: 'sawtooth', gain: 0.12 });
    noise({ from: 200, to: 2600, duration: 0.32, gain: 0.22 });
  },
  // One bolt: the crack first, then the roar that overlaps with the next one
  thunder: () => {
    noise({ from: 2400, to: 700, duration: 0.24, gain: 0.8, hold: 0.05 });
    tone({ freq: 1500, to: 90, duration: 0.2, type: 'sawtooth', gain: 0.3 });
    boom(0.85, 1.05);
  },
  explosion: () => boom(0.9, 1.1),
  vortex: () => {
    noise({ from: 200, to: 1100, duration: 2.4, gain: 1, hold: 1.5 });
    tone({ freq: 95, to: 260, duration: 2.4, type: 'sawtooth', gain: 0.2, hold: 1.4 });
    tone({ freq: 99, to: 275, duration: 2.4, type: 'sawtooth', gain: 0.2, hold: 1.4 });
  },
  swallow: () => {
    tone({ freq: 760, to: 110, duration: 0.4, type: 'triangle', gain: 0.4 });
    noise({ from: 2200, to: 300, duration: 0.36, gain: 0.5 });
  },
  // Rises while the fireballs cross the table
  fire: () => {
    noise({ from: 240, to: 1300, duration: 1.05, gain: 1.1, hold: 0.75 });
    noise({ from: 300, to: 800, duration: 1, gain: 0.8, hold: 0.6, filter: 'lowpass' });
    tone({ freq: 70, to: 210, duration: 0.95, type: 'sawtooth', gain: 0.16, hold: 0.6 });
  },
  wind: () => {
    noise({ from: 500, to: 1700, duration: 1.1, gain: 0.3, hold: 0.5 });
    noise({ from: 1500, to: 600, duration: 1.2, gain: 0.2, delay: 0.6, hold: 0.3 });
  },
  // Five blades: each one whistles down and rings as it hits the table
  swords: () => {
    for (let blade = 0; blade < 5; blade++) {
      const lands = 0.4 + blade * 0.16;
      tone({ freq: 2600, to: 900, duration: 0.24, gain: 0.12, delay: lands - 0.22 });
      noise({ from: 3400, to: 500, duration: 0.2, gain: 0.7, delay: lands });
      tone({ freq: 1320 + blade * 110, duration: 0.8, type: 'triangle', gain: 0.2, delay: lands });
      tone({ freq: 2090 + blade * 170, duration: 0.6, gain: 0.12, delay: lands });
    }
  },
  curse: () => {
    tone({ freq: 520, to: 130, duration: 0.5, type: 'sawtooth', gain: 0.22, hold: 0.08 });
    tone({ freq: 780, to: 196, duration: 0.5, type: 'triangle', gain: 0.3, hold: 0.08 });
    noise({ from: 1400, to: 300, duration: 0.4, gain: 0.4 });
  },
  // A slab of stone falling into place, with a bell inside
  piece: () => {
    noise({ from: 1400, to: 300, duration: 0.3, gain: 0.3 });
    noise({ from: 900, to: 120, duration: 0.6, gain: 0.9, delay: 0.36, filter: 'lowpass' });
    tone({ freq: 150, to: 52, duration: 0.6, type: 'triangle', gain: 0.6, delay: 0.36 });
    chord([392, 466, 784], 0.004, { duration: 1.3, gain: 0.1 });
  },
  unseal: () => {
    [110, 131, 165, 220, 262].forEach((freq, i) => tone({ freq, to: freq * 2, duration: 1.8 - i * 0.15, type: 'sawtooth', gain: 0.08, delay: i * 0.15, hold: 1 }));
    noise({ from: 200, to: 3000, duration: 1.8, gain: 0.5, hold: 1.2 });
  },
  // A growl that comes from far below
  titan: () => {
    boom(0.9, 1.6);
    for (const freq of [92, 97, 139]) tone({ freq, to: freq * 0.62, duration: 2.8, type: 'sawtooth', gain: 0.2, hold: 1.6 });
    noise({ from: 320, to: 900, duration: 2.8, gain: 0.8, hold: 1.8 });
    chord([220, 262, 330, 440], 0.02, { duration: 2.6, type: 'triangle', gain: 0.14, hold: 1.2 });
  },
  obliterate: () => {
    tone({ freq: 180, to: 2400, duration: 0.9, type: 'sawtooth', gain: 0.16, hold: 0.7 });
    noise({ from: 700, to: 7000, duration: 1, gain: 0.8, hold: 0.7 });
    for (const delay of [0.75, 0.95, 1.2]) {
      noise({ from: 3000, to: 160, duration: 1.9, gain: 0.9, delay, hold: 0.5, filter: 'lowpass' });
      tone({ freq: 160, to: 40, duration: 1.4, type: 'triangle', gain: 0.6, delay });
    }
  },
  buff: () => tone({ freq: 380, to: 980, duration: 0.32, type: 'triangle', gain: 0.24 }),
  debuff: () => tone({ freq: 620, to: 180, duration: 0.36, type: 'triangle', gain: 0.24 }),
  flip: () => noise({ from: 700, to: 2600, duration: 0.12, gain: 0.28 }),
  charge: () => tone({ freq: 90, to: 260, duration: 0.55, type: 'sawtooth', gain: 0.09 }),
  star: () => chord([1047, 1397, 2093], 0.05, { duration: 0.3, gain: 0.13 }),
  strike: () => {
    noise({ from: 5200, to: 160, duration: 0.34, gain: 0.7, filter: 'lowpass' });
    tone({ freq: 190, to: 38, duration: 0.42, gain: 0.8 });
  },
  // A blow that rings against something harder
  block: () => {
    noise({ from: 5200, to: 1500, duration: 0.16, gain: 0.7, filter: 'highpass' });
    chord([1240, 1860, 2790], 0.004, { duration: 0.55, type: 'triangle', gain: 0.2 });
    tone({ freq: 240, to: 120, duration: 0.2, type: 'square', gain: 0.14 });
  },
  shatter: () => {
    noise({ from: 2600, to: 7200, duration: 0.36, gain: 0.26, filter: 'highpass' });
    noise({ from: 800, to: 90, duration: 0.42, gain: 0.4, filter: 'lowpass' });
  },
  damage: () => {
    tone({ freq: 240, to: 70, duration: 0.3, type: 'square', gain: 0.13 });
    for (let i = 0; i < 6; i++) tone({ freq: 900 - i * 60, duration: 0.05, type: 'square', gain: 0.05, delay: i * 0.07 });
  },
  heal: () => {
    chord([523, 659, 784, 1047, 1319, 1568], 0.09, { duration: 0.9, type: 'triangle', gain: 0.26, hold: 0.1 });
    noise({ from: 3000, to: 7000, duration: 1.1, gain: 0.14, hold: 0.4 });
  },
  /** The heavy table turning around. */
  spin: () => {
    noise({ from: 260, to: 620, duration: 1.1, gain: 0.7, hold: 0.55 });
    noise({ from: 900, to: 160, duration: 0.3, gain: 0.8, delay: 0.98, filter: 'lowpass' });
  },
  myTurn: () => chord([440, 660, 880], 0.08, { duration: 0.4, type: 'triangle', gain: 0.2 }),
  oppTurn: () => chord([330, 262], 0.12, { duration: 0.35, type: 'triangle', gain: 0.18 }),
  tick: () => tone({ freq: 1000, duration: 0.05, type: 'square', gain: 0.07 }),
  duel: () => {
    tone({ freq: 65, to: 130, duration: 0.7, type: 'sawtooth', gain: 0.18 });
    chord([262, 392, 523, 784], 0.11, { duration: 0.8, type: 'triangle', gain: 0.22 });
  },
  // The equip card slides over the monster and both turn around
  equip: () => {
    noise({ from: 500, to: 2600, duration: 0.42, gain: 0.35, hold: 0.2 });
    noise({ from: 2600, to: 700, duration: 0.3, gain: 0.4, delay: 0.5 });
    chord([1568, 2093, 1760, 2349], 0.045, { duration: 0.35, gain: 0.1 });
  },
  empower: () => {
    boom(0.45, 0.6);
    tone({ freq: 220, to: 1320, duration: 0.9, type: 'sawtooth', gain: 0.12, hold: 0.5 });
    chord([440, 554, 659, 880, 1109], 0.07, { duration: 0.7, type: 'triangle', gain: 0.2 });
  },
  /** The numbers of a card or a player climbing. */
  count: () => {
    for (let i = 0; i < 12; i++) tone({ freq: 700 + i * 70, duration: 0.05, type: 'square', gain: 0.05, delay: i * 0.055 });
  },
} as const;

export type SoundName = keyof typeof EFFECTS;

/** `strength` tells a spark from an inferno. */
export function playSound(name: SoundName, strength = 1): void {
  if (soundSettings.muted || context?.state !== 'running' || document.hidden) return;
  if (SOUNDS[name]) {
    const recording = new Audio(SOUNDS[name]);
    recording.volume = Math.min(1, MASTER_VOLUME * strength);
    void recording.play();
    return;
  }
  level = strength;
  EFFECTS[name]();
}
