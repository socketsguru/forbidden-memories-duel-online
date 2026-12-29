/** Turns written music into what a musician would play: phrases that breathe, accents, and hands that are never exact. */

/** General MIDI programs. */
const PROGRAMS = {
  piano: 0, celesta: 8, glockenspiel: 9, vibraphone: 11, bells: 14, organ: 19, guitar: 24, violin: 40, cello: 42, contrabass: 43,
  tremolo: 44, pizzicato: 45, harp: 46, timpani: 47, strings: 48, slowStrings: 49, choir: 52, voices: 53, trumpet: 56, trombone: 57,
  tuba: 58, horn: 60, brass: 61, oboe: 68, englishHorn: 69, bassoon: 70, clarinet: 71, piccolo: 72, flute: 73, panFlute: 75,
  sitar: 104, taiko: 116, reverseCymbal: 119, sea: 122,
};
/** Keys of the percussion channel. */
const DRUMS = {
  kick: 36, snare: 38, lowTom: 43, tom: 47, highTom: 50, hat: 42, crash: 49, china: 52, ride: 51, tambourine: 54, bongoHigh: 60, bongoLow: 61,
  congaMute: 62, congaHigh: 63, congaLow: 64, shaker: 70, block: 76, blockLow: 77, triangle: 81, castanets: 85,
};
const DRUM_CHANNEL = 9;
const PERCUSSION_BANK = 120;
const DYNAMICS = { pp: 38, p: 52, mp: 66, mf: 80, f: 96, ff: 112 };
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORDS = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7],
  add9: [0, 2, 4, 7], dim: [0, 3, 6], m9: [0, 3, 7, 10, 14],
};

const shift = (accidental) => (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);

function pitchOf(name) {
  const match = name.match(/^([A-G])([#b]?)(\d)$/);
  if (!match) throw new Error(`Not a note: ${name}`);
  return 12 * (Number(match[3]) + 1) + STEPS[match[1]] + shift(match[2]);
}

/** 'F#m7/A' to its pitch classes, root first, and its bass. */
function parseChord(name) {
  const match = name.match(/^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/);
  if (!match || !CHORDS[match[3]]) throw new Error(`Not a chord: ${name}`);
  const root = (STEPS[match[1]] + shift(match[2]) + 12) % 12;
  const bass = match[4] ? (STEPS[match[4]] + shift(match[5]) + 12) % 12 : root;
  return { root, bass, tones: CHORDS[match[3]] };
}

export class Song {
  /** `beats` are the smallest written units per bar; `tempo` counts them per minute. */
  constructor({ tempo, beats, bars, hall = 34, seed = 1 }) {
    Object.assign(this, { unit: 60 / tempo, beats, bars, hall, seed });
    this.seconds = bars * beats * this.unit;
    this.events = [];
    this.instruments = [];
    this.channels = new Map();
  }

  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  send(time, ...message) {
    this.events.push([Math.max(0, time), ...message.map((value) => Math.max(0, Math.min(255, Math.round(value))))]);
  }

  /** `name` tells apart two players of the same instrument. */
  channel(instrument, { volume = 90, pan = 0, name = instrument }) {
    if (this.channels.has(name)) return this.channels.get(name);
    let channel = this.channels.size;
    if (channel >= DRUM_CHANNEL) channel++;
    if (channel > 15) throw new Error('Too many instruments');
    this.channels.set(name, channel);
    this.instruments.push([channel, 0, PROGRAMS[instrument]]);
    this.send(0, 0xb0 | channel, 7, volume);
    this.send(0, 0xb0 | channel, 10, 64 + pan * 63);
    return channel;
  }

  note(channel, pitch, start, length, velocity) {
    const at = start + (this.random() - 0.5) * 0.016;
    const force = Math.max(1, Math.min(127, velocity + (this.random() - 0.5) * 9));
    this.send(at, 0x90 | channel, pitch, force);
    this.send(at + Math.max(0.05, length), 0x80 | channel, pitch, 0);
  }

  /**
   * A written melody from a bar on: `D5:3 [D4 A4]:2 r:1 | ...`, with lengths in units and dynamics in between (`p`, `mf`...).
   * After a note, `.` makes it short, `>` accents it and `*` gives it a trill.
   */
  melody(instrument, bar, text, { octave = 0, transpose = 0, legato = 1.04, swell = true, ...mix } = {}) {
    const channel = this.channel(instrument, mix);
    const tune = transpose + octave * 12;
    let base = DYNAMICS.mf;
    let at = bar * this.beats;
    text.split('|').forEach((written, i) => {
      const tokens = written.match(/\[[^\]]+\]:[\d.]+[.>*]*|\S+/g) ?? [];
      let sum = 0;
      for (const token of tokens) {
        if (DYNAMICS[token]) {
          base = DYNAMICS[token];
          continue;
        }
        const [, names, amount, marks] = token.match(/^(\[[^\]]+\]|[^:]+):(\d+(?:\.\d+)?)([.>*]*)$/) ?? [];
        if (!names) throw new Error(`Cannot read "${token}"`);
        const units = Number(amount);
        if (names !== 'r') this.sing(channel, names, at + sum, units, marks, base, tune, legato, swell);
        sum += units;
      }
      if (Math.abs(sum - this.beats) > 1e-6) throw new Error(`Bar ${i + 1} of ${instrument} lasts ${sum}: ${written}`);
      at += sum;
    });
    return this;
  }

  sing(channel, names, at, units, marks, base, tune, legato, swell) {
    const start = at * this.unit;
    const length = units * this.unit;
    // Two bars make a phrase: it grows towards its middle and rests at the end
    const phrase = (at / this.beats) % 2;
    const breath = Math.sin((Math.PI * (phrase + 0.25)) / 2.35) * 13 - 5;
    const accent = (at % this.beats === 0 ? 5 : 0) + (marks.includes('>') ? 16 : 0);
    const velocity = base + breath + accent;
    const pitches = names.replace(/[[\]]/g, '').split(' ').map((name) => pitchOf(name) + tune);
    if (swell && length > 0.7 && !marks.includes('.')) {
      // Long notes open up instead of staying flat
      for (let k = 0; k <= 10; k++) this.send(start + (length * k) / 10.5, 0xb0 | channel, 11, 92 + 33 * Math.sin((Math.PI * (k + 1)) / 13));
    } else if (swell) this.send(start, 0xb0 | channel, 11, 116);
    for (const pitch of pitches) {
      if (marks.includes('*')) {
        const turns = Math.max(4, Math.round(length / 0.085));
        for (let k = 0; k < turns; k++) this.note(channel, pitch + (k % 2) * 2, start + (k * length) / turns, length / turns, velocity - 8 + (k / turns) * 10);
      } else this.note(channel, pitch, start, length * (marks.includes('.') ? 0.42 : legato), velocity);
    }
  }

  /**
   * A figure over one chord per bar: numbers climb the notes of the chord from `from` up, `b` is its bass, `.` waits, and
   * `0+2+4` sound together. An apostrophe accents. The steps share the bar equally.
   */
  figure(instrument, bar, chords, steps, { from = 48, dynamic = 'mp', ring = 1, bassFrom = 36, ...mix } = {}) {
    const channel = this.channel(instrument, mix);
    const pattern = steps.trim().split(/\s+/);
    const step = (this.beats * this.unit) / pattern.length;
    chords.trim().split(/\s+/).forEach((name, b) => {
      const { root, bass, tones } = parseChord(name);
      const lowest = from + ((root - from) % 12 + 12) % 12;
      pattern.forEach((mark, s) => {
        if (mark === '.') return;
        const start = (bar + b) * this.beats * this.unit + s * step;
        for (const part of mark.replace("'", '').split('+')) {
          const pitch =
            part === 'b' ? bassFrom + ((bass - bassFrom) % 12 + 12) % 12 : lowest + tones[part % tones.length] + 12 * Math.floor(part / tones.length);
          this.note(channel, pitch, start, step * ring, DYNAMICS[dynamic] + (mark.includes("'") ? 18 : 0) + (s === 0 ? 6 : 0));
        }
      });
    });
    return this;
  }

  /** Held chords in which every voice moves as little as it can. */
  pad(instrument, bar, chords, { center = 60, voices = 4, dynamic = 'p', ...mix } = {}) {
    const channel = this.channel(instrument, mix);
    const list = chords.trim().split(/\s+/);
    let previous = Array.from({ length: voices }, (_, v) => center + (v - (voices - 1) / 2) * 5);
    list.forEach((name, b) => {
      const { root, tones } = parseChord(name);
      const classes = tones.map((tone) => (root + tone) % 12);
      const taken = new Set();
      previous = previous.map((voice) => {
        const near = Array.from({ length: 25 }, (_, i) => Math.round(voice) + (i % 2 ? -1 : 1) * Math.ceil(i / 2));
        const pitch = near.find((p) => classes.includes(((p % 12) + 12) % 12) && !taken.has(p) && Math.abs(p - center) < 15) ?? Math.round(voice);
        taken.add(pitch);
        return pitch;
      });
      const start = (bar + b) * this.beats * this.unit;
      const length = this.beats * this.unit;
      for (let k = 0; k < 8; k++) this.send(start + (length * k) / 8, 0xb0 | channel, 11, 88 + 26 * Math.sin((Math.PI * (k + 1)) / 9));
      for (const pitch of previous) this.note(channel, pitch, start, length * 1.03, DYNAMICS[dynamic]);
    });
    return this;
  }

  /** `X` strikes, `x` plays, `o` barely touches. The marks share the bar equally. */
  drums(bar, bars, patterns, { volume = 96, every = 1 } = {}) {
    if (!this.hasDrums) {
      this.hasDrums = true;
      this.instruments.push([DRUM_CHANNEL, PERCUSSION_BANK, 0]);
      this.send(0, 0xb0 | DRUM_CHANNEL, 7, volume);
    }
    const force = { X: 108, x: 78, o: 46 };
    for (let b = 0; b < bars; b += every) {
      for (const [piece, pattern] of Object.entries(patterns)) {
        [...pattern].forEach((mark, s) => {
          if (!force[mark]) return;
          const start = ((bar + b) * this.beats + (s * this.beats) / pattern.length) * this.unit;
          this.note(DRUM_CHANNEL, DRUMS[piece], start, 0.3, force[mark]);
        });
      }
    }
    return this;
  }

  /** Struck faster and louder until the next bar arrives. */
  roll(instrument, bar, note, { bars = 1, from = 30, to = 105, ...mix } = {}) {
    const channel = instrument === 'snare' ? DRUM_CHANNEL : this.channel(instrument, mix);
    const pitch = instrument === 'snare' ? DRUMS.snare : pitchOf(note);
    const length = bars * this.beats * this.unit;
    const hits = Math.round(length / 0.07);
    for (let k = 0; k < hits; k++) this.note(channel, pitch, bar * this.beats * this.unit + (k * length) / hits, 0.12, from + (to - from) * (k / hits) ** 1.6);
    return this;
  }

  toJSON() {
    // At the same instant notes end before others begin, and the mix is set before anything sounds
    const order = ([, status]) => (status >= 0xb0 ? 0 : status < 0x90 ? 1 : 2);
    return { hall: this.hall, instruments: this.instruments, events: this.events.sort((a, b) => a[0] - b[0] || order(a) - order(b)) };
  }
}
