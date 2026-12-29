/**
 * Plays music/scores.mjs with recorded instruments and saves web/public/music/*.mp3.
 * Needs a Mac with Xcode's command line tools, ffmpeg and the SoundFont of music/README.md.
 * Usage: npm run build:music [-- theme ...]
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { SCORES } from '../music/scores.mjs';

const RATE = 44100;
const SOUNDFONT = 'music/soundfont/MuseScore_General.sf2';
/** How long the hall keeps sounding after the last note. */
const TAIL_SECONDS = 5;
const TARGET_RMS = 0.12;
const run = promisify(execFile);

/** The echo of the end is heard over the beginning, so the loop has no seam. */
function fold(samples, length) {
  const loop = samples.slice(0, length);
  for (let i = length; i < samples.length; i++) loop[i - length] += samples[i];
  return loop;
}

/** Brings every theme to the same loudness and rounds off its loudest peaks. */
function master(samples) {
  const energy = samples.reduce((sum, sample) => sum + sample * sample, 0);
  const level = TARGET_RMS / Math.sqrt(energy / samples.length);
  const limit = (x) => (Math.abs(x) < 0.6 ? x : Math.sign(x) * (0.6 + 0.36 * Math.tanh((Math.abs(x) - 0.6) / 0.36)));
  return Int16Array.from(samples, (sample) => limit(sample * level) * 32767);
}

const wanted = process.argv.slice(2);
if (!existsSync(SOUNDFONT)) throw new Error(`Missing ${SOUNDFONT}: see music/README.md`);
const work = mkdtempSync(join(tmpdir(), 'yugi-music-'));
const player = join(work, 'orchestra');
execFileSync('swiftc', ['-O', '-suppress-warnings', 'music/orchestra.swift', '-o', player], { stdio: 'inherit' });

async function build(name) {
  const song = SCORES[name]();
  const [score, raw, pcm] = ['json', 'f32', 'pcm'].map((kind) => join(work, `${name}.${kind}`));
  writeFileSync(score, JSON.stringify({ seconds: song.seconds + TAIL_SECONDS, ...song.toJSON() }));
  await run(player, [SOUNDFONT, score, raw]);
  const bytes = readFileSync(raw);
  const samples = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  writeFileSync(pcm, master(fold(samples, Math.round(song.seconds * RATE) * 2)));
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', pcm, '-b:a', '128k', `web/public/music/${name}.mp3`]);
  console.log(`${name}: ${Math.round(song.seconds)} s`);
}

try {
  await Promise.all(Object.keys(SCORES).filter((name) => wanted.length === 0 || wanted.includes(name)).map(build));
} finally {
  rmSync(work, { recursive: true });
}
