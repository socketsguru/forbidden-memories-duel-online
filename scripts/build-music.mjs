/**
 * Plays the scores of music/scores.mjs with a small synthesizer and saves them as web/public/music/*.mp3.
 * Needs ffmpeg. Usage: npm run build:music [-- theme ...]
 */
import { spawnSync } from 'node:child_process';
import { SCORES } from '../music/scores.mjs';

const RATE = 44100;
const EIGHTHS_PER_BAR = 8;
const TARGET_RMS = 0.13;
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `partials` are harmonic volumes; attack, decay and release are seconds; `sustain` 0 makes a plucked string. */
const VOICES = {
  strings: { partials: [1, 0.5, 0.34, 0.24, 0.17, 0.12, 0.08, 0.05], attack: 0.16, decay: 0.3, sustain: 0.8, release: 0.4, detune: 7, vibrato: 4 },
  choir: { partials: [1, 0.62, 0.2, 0.3, 0.1, 0.04], attack: 0.22, decay: 0.3, sustain: 0.85, release: 0.5, detune: 11, vibrato: 7 },
  brass: { partials: [0.8, 0.9, 0.75, 0.5, 0.36, 0.24, 0.15, 0.1, 0.06], attack: 0.045, decay: 0.22, sustain: 0.65, release: 0.14, detune: 4, vibrato: 3 },
  flute: { partials: [1, 0.22, 0.1, 0.03], attack: 0.06, decay: 0.2, sustain: 0.85, release: 0.16, detune: 0, vibrato: 10 },
  bell: { partials: [1, 0, 0.42, 0, 0, 0.28, 0, 0, 0.12], attack: 0.004, decay: 1.5, sustain: 0, release: 0.5, detune: 3, vibrato: 0 },
  harp: { partials: [1, 0.45, 0.22, 0.12, 0.06], attack: 0.004, decay: 0.75, sustain: 0, release: 0.25, detune: 2, vibrato: 0 },
  pluck: { partials: [1, 0.6, 0.42, 0.3, 0.2, 0.12], attack: 0.003, decay: 0.24, sustain: 0, release: 0.08, detune: 5, vibrato: 0 },
  oud: { partials: [1, 0.85, 0.6, 0.42, 0.34, 0.22, 0.16, 0.1], attack: 0.003, decay: 0.55, sustain: 0.12, release: 0.1, detune: 6, vibrato: 5 },
  bass: { partials: [1, 0.55, 0.28, 0.12, 0.06], attack: 0.01, decay: 0.4, sustain: 0.45, release: 0.08, detune: 0, vibrato: 0 },
};
const DRUMS = {
  kick: { from: 140, to: 46, length: 0.26, tone: 1, noise: 0.05, gain: 0.5 },
  tom: { from: 210, to: 95, length: 0.3, tone: 1, noise: 0.08, gain: 0.34 },
  timpani: { from: 104, to: 72, length: 0.9, tone: 1, noise: 0.05, gain: 0.42 },
  snare: { from: 230, to: 160, length: 0.17, tone: 0.3, noise: 0.8, gain: 0.2 },
  hat: { from: 1, to: 1, length: 0.045, tone: 0, noise: 1, gain: 0.05, bright: true },
  shaker: { from: 1, to: 1, length: 0.08, tone: 0, noise: 1, gain: 0.045, bright: true },
};

let seed = 1;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

/** 'C#5' to a MIDI number. */
function midi(name) {
  const [, letter, accidental, octave] = name.match(/^([A-G])([#b]?)(\d)$/);
  return 12 * (Number(octave) + 1) + SEMITONES[letter] + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
}

/** 'Dm' to its notes from the third octave up, over two octaves. */
function chordNotes(name) {
  const [, root, minor] = name.match(/^([A-G][#b]?)(m?)$/);
  const base = midi(`${root}3`);
  const triad = [0, minor ? 3 : 4, 7];
  return [...triad, ...triad.map((n) => n + 12)].map((n) => base + n);
}

function parseMelody(text) {
  return text.split('|').flatMap((bar, i) => {
    const notes = bar.trim().split(/\s+/).map((token) => token.split(':'));
    const length = notes.reduce((sum, [, eighths]) => sum + Number(eighths), 0);
    if (length !== EIGHTHS_PER_BAR) throw new Error(`Bar ${i + 1} lasts ${length} eighths: ${bar}`);
    return notes.map(([note, eighths]) => ({ pitch: note === 'r' ? null : midi(note), eighths: Number(eighths) }));
  });
}

class Mix {
  constructor(seconds) {
    this.length = Math.round(seconds * RATE);
    this.left = new Float32Array(this.length);
    this.right = new Float32Array(this.length);
    this.echo = new Float32Array(this.length);
  }

  /** Whatever sounds past the end continues at the beginning, so the loop has no seam. */
  add(index, sample, pan, wet) {
    const i = index % this.length;
    this.left[i] += sample * (1 - Math.max(0, pan));
    this.right[i] += sample * (1 + Math.min(0, pan));
    this.echo[i] += sample * wet;
  }

  note(voiceName, pitch, start, seconds, gain, pan = 0, wet = 0.35) {
    const voice = VOICES[voiceName];
    const freq = 440 * 2 ** ((pitch - 69) / 12);
    const partials = voice.partials.filter((_, k) => freq * (k + 1) < RATE / 2.4);
    const table = Float32Array.from({ length: 1024 }, (_, i) =>
      partials.reduce((sum, level, k) => sum + level * Math.sin((2 * Math.PI * (k + 1) * i) / 1024), 0)
    );
    const loudness = gain / partials.reduce((sum, level) => sum + level, 0);
    const first = Math.round(start * RATE);
    const total = Math.round((seconds + voice.release) * RATE);
    const layers = voice.detune > 0 ? [-voice.detune, voice.detune] : [0];
    for (const cents of layers) {
      let phase = Math.abs(random()) * 1024;
      const step = (1024 * freq * 2 ** (cents / 1200)) / RATE;
      for (let i = 0; i < total; i++) {
        const t = i / RATE;
        const wobble = voice.vibrato > 0 ? 1 + Math.min(1, t / 0.4) * voice.vibrato * 0.00058 * Math.sin(2 * Math.PI * 5.2 * t) : 1;
        phase = (phase + step * wobble) % 1024;
        const body =
          t < voice.attack ? t / voice.attack : voice.sustain + (1 - voice.sustain) * Math.exp((-3 * (t - voice.attack)) / voice.decay);
        const fade = t > seconds ? Math.max(0, 1 - (t - seconds) / voice.release) : 1;
        this.add(first + i, (table[phase | 0] * body * fade * loudness) / layers.length, pan + cents * 0.03, wet);
      }
    }
  }

  drum(name, start) {
    const { from, to, length, tone, noise, gain, bright } = DRUMS[name];
    let phase = 0;
    let previous = 0;
    for (let i = 0; i < length * RATE; i++) {
      const k = i / (length * RATE);
      phase += (2 * Math.PI * (to + (from - to) * Math.exp(-6 * k))) / RATE;
      const hiss = random();
      const rattle = bright ? hiss - previous : hiss;
      previous = hiss;
      this.add(Math.round(start * RATE) + i, (Math.sin(phase) * tone + rattle * noise) * Math.exp(-5 * k) * gain, 0, 0.2);
    }
  }

  /** A hall made of echoes. It runs twice over the loop and keeps the second lap, which already carries the tail of the first. */
  reverb() {
    [this.left, this.right].forEach((out, side) => {
      const delays = [1557, 1617, 1491, 1422, 1277, 1356].map((n) => new Float32Array(n + side * 23));
      const damp = new Float32Array(delays.length);
      const smear = [225, 556].map((n) => new Float32Array(n + side * 23));
      for (let i = 0; i < this.length * 2; i++) {
        const input = this.echo[i % this.length] * 0.03;
        let sum = 0;
        delays.forEach((line, d) => {
          const at = i % line.length;
          const heard = line[at];
          damp[d] = heard * 0.7 + damp[d] * 0.3;
          line[at] = input + damp[d] * 0.86;
          sum += heard;
        });
        for (const line of smear) {
          const at = i % line.length;
          const heard = line[at];
          line[at] = sum + heard * 0.5;
          sum = heard - sum;
        }
        if (i >= this.length) out[i - this.length] += sum;
      }
    });
  }

  toPcm() {
    let energy = 0;
    for (let i = 0; i < this.length; i++) energy += this.left[i] ** 2 + this.right[i] ** 2;
    const level = TARGET_RMS / Math.sqrt(energy / (this.length * 2));
    const pcm = new Int16Array(this.length * 2);
    for (let i = 0; i < this.length; i++) {
      pcm[i * 2] = Math.tanh(this.left[i] * level) * 32000;
      pcm[i * 2 + 1] = Math.tanh(this.right[i] * level) * 32000;
    }
    return Buffer.from(pcm.buffer);
  }
}

function render(score) {
  const eighth = 60 / score.tempo / 2;
  const bar = eighth * EIGHTHS_PER_BAR;
  const sections = [score.a, score.b, { ...score.a, doubled: true }];
  const chords = sections.map((section) => section.chords.split(' '));
  const mix = new Mix(chords.flat().length * bar);
  const arp = score.arp.split(' ');

  let start = 0;
  sections.forEach((section, s) => {
    let at = start;
    for (const { pitch, eighths } of parseMelody(section.melody)) {
      if (pitch !== null) {
        mix.note(score.lead, pitch, at, eighths * eighth * 0.94, 0.34, -0.1, 0.5);
        if (section.doubled) mix.note(score.second, pitch - 12, at, eighths * eighth * 0.94, 0.2, 0.25, 0.5);
      }
      at += eighths * eighth;
    }
    chords[s].forEach((name, b) => {
      const barStart = start + b * bar;
      const notes = chordNotes(name);
      notes.slice(1, 4).forEach((pitch, i) => mix.note(score.pad, pitch, barStart, bar * 0.98, 0.1, (i - 1) * 0.45, 0.6));
      for (let e = 0; e < EIGHTHS_PER_BAR; e++) {
        const time = barStart + e * eighth;
        if (arp[e] !== '.') mix.note(score.arpVoice, notes[Number(arp[e])] + 12, time, eighth * 0.9, 0.13, 0.3, 0.45);
        if (score.bass[e] === 'x') mix.note('bass', notes[0] - 12, time, eighth * 1.6, 0.3, 0, 0.08);
        for (const [drum, pattern] of Object.entries(score.drums)) if (pattern[e] === 'x') mix.drum(drum, time);
      }
    });
    start += chords[s].length * bar;
  });
  mix.reverb();
  return mix.toPcm();
}

const wanted = process.argv.slice(2);
for (const [name, score] of Object.entries(SCORES)) {
  if (wanted.length > 0 && !wanted.includes(name)) continue;
  const pcm = render(score);
  const { status, stderr } = spawnSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-b:a', '112k', `web/public/music/${name}.mp3`],
    { input: pcm }
  );
  if (status !== 0) throw new Error(`ffmpeg failed: ${stderr}`);
  console.log(`${name}: ${(pcm.length / 4 / RATE).toFixed(1)} s`);
}
