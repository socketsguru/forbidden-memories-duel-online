/**
 * Original themes, one per moment of the game. Each one has its own pulse, scale and orchestra, so a change of
 * terrain is heard at once. They are all loops: the last bars lead back to the first.
 */
import { Song } from './song.mjs';

/** The threshold of a temple: a lonely reed over a drone, in the Phrygian dominant scale. */
function menu() {
  const song = new Song({ tempo: 136, beats: 8, bars: 30, hall: 46 });
  const reed =
    'mp A4:3 Bb4:1 A4:2 G4:2 | F#4:6 r:2 | G4:2 A4:1 Bb4:1 C5:3 Bb4:1 | A4:7 r:1 | mf D5:3 C5:1 Bb4:2 A4:2 | Bb4:2 A4:1 G4:1 F#4:4 | Eb4:2 F#4:2 G4:2 A4:2 | D4:7 r:1';
  const chordsA = 'D5 D Gm D Gm D Eb D5';
  const chordsB = 'Gm Bb Cm D F Cm Gm D';
  song
    .figure('harp', 0, 'D5 D5 Eb/D D', '0 1 2 3 4 3 2 1', { from: 38, ring: 3, pan: -0.45, volume: 116 })
    .figure('contrabass', 0, 'D5 D5 D5 D5 D5 D5 D5 D5 D5 D5 D5 D5', 'b', { bassFrom: 26, dynamic: 'p', pan: 0.3 })
    .drums(0, 30, { triangle: 'o...............' }, { every: 2, volume: 122 })
    .melody('englishHorn', 4, reed, { volume: 104, pan: 0.1 })
    .figure('harp', 4, chordsA, '0 . 2 . 4 . 3 .', { from: 50, ring: 3 })
    .pad('slowStrings', 8, 'Gm D Eb D5', { center: 55, dynamic: 'pp', volume: 84, pan: -0.15 })
    .melody('taiko', 4, Array(8).fill('p D3:5 D3:1 D3:2').join('|'), { swell: false, volume: 84 })
    .pad('choir', 12, chordsB, { center: 62, dynamic: 'mp', volume: 92 })
    .pad('slowStrings', 12, chordsB, { center: 55, dynamic: 'mp' })
    .melody('strings', 12, 'mf D5:4 G5:4 | F5:3 Eb5:1 D5:4 | Eb5:2 D5:2 C5:2 Bb4:2 | A4:8 | f C5:4 F5:4 | Eb5:3 D5:1 C5:4 | D5:2 C5:2 Bb4:2 A4:2 | F#4:4 A4:4', { volume: 100, pan: -0.25 })
    .figure('contrabass', 12, chordsB, "b' . . b . . b .", { bassFrom: 31, dynamic: 'mf' })
    .figure('harp', 12, chordsB, '0 1 2 3 4 5 4 3 2 3 4 5 6 5 4 2', { from: 50, ring: 2, dynamic: 'p' })
    .melody('timpani', 12, Array(8).fill('mf D3:3 D3:1 D3:4').join('|'), { swell: false, volume: 88 })
    .melody('bells', 12, 'mp D4:8 | r:8 | r:8 | r:8 | C4:8 | r:8 | r:8 | D4:8', { swell: false, volume: 108, pan: 0.5 })
    .melody('englishHorn', 20, reed)
    .melody('flute', 20, reed, { octave: 1, volume: 80, pan: 0.35 })
    .pad('slowStrings', 20, chordsA, { center: 57, dynamic: 'p' })
    .figure('harp', 20, chordsA, '0 1 2 3 4 3 2 1', { from: 50, ring: 3 })
    .figure('contrabass', 20, 'D5 D5 D5 D5 D5 D5 D5 D5 D5 D5', 'b', { bassFrom: 26, dynamic: 'p' })
    .figure('harp', 28, 'Eb/D D', '4 3 2 1 0 1 2 3', { from: 38, ring: 3 });
  return song;
}

/** A duel between equals: racing strings, war drums and horns. */
function normal() {
  const song = new Song({ tempo: 288, beats: 8, bars: 44, hall: 26 });
  const theme =
    'f D4:3 E4:1 F4:2 A4:2 | G4:3 F4:1 E4:2 C4:2 | D4:3 F4:1 Bb4:2 A4:2 | A4:6 G4:1 A4:1 | Bb4:3 A4:1 G4:2 Bb4:2 | A4:3 G4:1 F4:2 D4:2 | E4:2> F4:2> G4:2> E4:2> | A4:7 r:1';
  const chords = 'Dm C Bb A Gm Dm C A';
  const higher = 'Fm Eb Db C Bbm Fm Eb C';
  const calm = 'Bb F Gm Dm Bb C A A';
  const race = "0' 0 3 0 2' 0 3 0 0' 0 3 0 2' 3 4 3";
  const racers = { name: 'racers', from: 50, ring: 0.95, dynamic: 'f' };
  const war = { kick: 'X.....x.X.......', lowTom: '...x....x..x..x.', tom: '......x.......xx' };
  song
    .figure('cello', 0, `Dm Dm Dm Dm ${chords} ${chords}`, race, { ...racers, volume: 122, pan: -0.4 })
    .figure('pizzicato', 0, `Dm Dm Dm Dm ${chords} ${chords}`, race, { from: 62, dynamic: 'mf', volume: 76, pan: -0.2 })
    .figure('cello', 0, `Dm Dm Dm Dm ${chords} ${chords}`, "b' . b b . b b . b' . b b . b b b", { bassFrom: 38, ring: 0.8, dynamic: 'f', pan: 0.35, volume: 120 })
    .melody('taiko', 0, Array(20).fill('f D3:3> D3:3 D3:2>').join('|'), { swell: false, volume: 78 })
    .drums(2, 18, war, { volume: 112 })
    .drums(4, 40, { crash: 'x...............' }, { every: 8 })
    .melody('horn', 4, theme, { volume: 118, pan: -0.15 })
    .melody('horn', 12, theme)
    .melody('trumpet', 12, theme, { octave: 1, volume: 108, pan: 0.2 })
    .figure('trombone', 12, chords, "0+2' . . 0+2 . . 0+2' .", { from: 45, ring: 0.7, dynamic: 'mf', volume: 92, pan: 0.4 })
    .pad('choir', 20, calm, { center: 62, dynamic: 'mf', volume: 104 })
    .melody('strings', 20, 'mf F5:6 D5:2 | C5:6 A4:2 | Bb4:4 D5:4 | F5:8 | f G5:4 F5:2 D5:2 | E5:4 G5:4 | C#5:4 E5:4 | A5:8', { name: 'violins', volume: 104, pan: -0.3 })
    .figure('cello', 20, calm, "b' . . . . . b . b . . . . . . .", { bassFrom: 38, ring: 3, dynamic: 'mf' })
    .drums(20, 6, { kick: 'X.........x.....', ride: 'o...o...o...o...' })
    .roll('snare', 26, null, { bars: 2 })
    .figure('cello', 28, `${higher} ${higher}`, race, racers)
    .figure('pizzicato', 28, `${higher} ${higher}`, race, { from: 65, dynamic: 'mf' })
    .figure('cello', 28, `${higher} ${higher}`, "b' . b b . b b . b' . b b . b b b", { bassFrom: 36, ring: 0.8, dynamic: 'f' })
    .melody('taiko', 28, Array(16).fill('ff D3:3> D3:3 D3:2>').join('|'), { swell: false })
    .drums(28, 14, { ...war, snare: '....x.......x..x' })
    .melody('horn', 28, theme, { transpose: 3 })
    .melody('trumpet', 28, theme, { transpose: 15 })
    .melody('violin', 36, 'f C6:4 Ab5:4 | Bb5:4 G5:4 | Ab5:3 G5:1 F5:4 | E5:8 | F5:4 Db6:4 | C6:4 Ab5:4 | G5:2 Ab5:2 Bb5:2 G5:2 | A5:8', { name: 'violins' })
    .figure('trombone', 28, `${higher} ${higher}`, "0+2' . . 0+2 . . 0+2' .", { from: 45, ring: 0.7, dynamic: 'f' })
    .roll('snare', 42, null, { bars: 2 });
  return song;
}

/** Deep woods: a jig in six for flute and harp, with birds. */
function forest() {
  const song = new Song({ tempo: 222, beats: 6, bars: 44, hall: 38 });
  const jig =
    'mf E5:2 F#5:1 G5:2 A5:1 | B5:3 A5:2 F#5:1 | A5:2 G5:1 F#5:2 D5:1 | E5:5 r:1 | B4:2 E5:1 G5:2 F#5:1 | E5:2 D5:1 C#5:2 A4:1 | B4:2 D5:1 F#5:2 D5:1 | E5:5 r:1';
  const chordsA = 'Em Em D Em Em A Bm Em';
  const chordsB = 'G D C Em C D A B';
  const steps = { shaker: 'xoxxox', blockLow: 'x..o..', block: '..o..x' };
  song
    .melody('piccolo', 0, 'p r:3 B5:1*  r:2 | r:4 E6:1* r:1 | r:2 F#6:1* r:1 B5:1* r:1 | r:6', { volume: 88, pan: 0.6, swell: false })
    .figure('harp', 0, `Em Em D Em ${chordsA} ${chordsA} ${chordsB} ${chordsA} ${chordsA}`, "0' 2 4 5 4 2", { from: 52, ring: 3, dynamic: 'mp', volume: 104, pan: -0.4 })
    .figure('pizzicato', 4, `${chordsA} ${chordsA} ${chordsB} ${chordsA} ${chordsA}`, "b' . 2 b . 3", { bassFrom: 40, from: 52, dynamic: 'mf', volume: 108, pan: 0.35 })
    .drums(4, 16, steps, { volume: 118 })
    .melody('flute', 4, jig, { volume: 112, pan: 0.05 })
    .melody('flute', 12, jig)
    .melody('clarinet', 12, 'mp B4:3 E5:3 | G5:3 F#5:3 | F#5:3 D5:3 | B4:6 | G4:3 B4:3 | C#5:3 A4:3 | D5:3 B4:3 | B4:6', { volume: 88, pan: -0.25 })
    .melody('oboe', 20, 'mf G5:3 B5:3 | A5:2 F#5:1 D5:3 | E5:2 G5:1 C6:3 | B5:5 r:1 | G5:2 F#5:1 E5:3 | F#5:2 E5:1 D5:3 | C#5:2 E5:1 A5:2 G5:1 | F#5:3 D#5:3', { volume: 92, pan: 0.25 })
    .pad('slowStrings', 20, chordsB, { center: 59, dynamic: 'mp', volume: 90 })
    .melody('piccolo', 20, 'p r:6 | r:4 A6:1* r:1 | r:6 | r:2 B6:1* r:3 | r:6 | r:4 F#6:1* r:1 | r:6 | r:6', { swell: false })
    .drums(28, 16, { ...steps, tambourine: '...x..' })
    .melody('taiko', 28, Array(16).fill('p E3:3 E3:2 E3:1').join('|'), { swell: false, volume: 92 })
    .melody('flute', 28, jig)
    .melody('violin', 28, jig, { volume: 84, pan: -0.3 })
    .melody('flute', 36, jig, { octave: 0 })
    .melody('violin', 36, 'mf G5:3 B5:3 | E5:3 D5:3 | F#5:3 A5:3 | G5:6 | E5:3 B5:3 | A5:3 E5:3 | F#5:3 B5:3 | G5:6')
    .pad('slowStrings', 28, `${chordsA} ${chordsA}`, { center: 57, dynamic: 'p' });
  return song;
}

/** Burning sand: seven beats to the bar, hand drums and a desert scale. */
function wasteland() {
  const song = new Song({ tempo: 212, beats: 7, bars: 36, hall: 24 });
  const chant =
    'mf E5:3 F5:2 E5:2 | D5:1 C5:1 B4:1 C5:4 | B4:3 A4:2 G#4:2 | B4:6 r:1 | C5:3 D5:2 C5:2 | B4:1 A4:1 G#4:1 A4:4 | F4:3 A4:2 G#4:2 | E4:6 r:1';
  const chordsA = 'E Am E E Am F F E';
  const chordsB = 'Am F Dm E F Am F E';
  const hands = { congaLow: 'X.....x.......', congaHigh: '....x...x...xx', congaMute: '..o...o...o...', tambourine: '......x...x...' };
  song
    .figure('sitar', 0, 'E5 E5 E5 E5', "0' . 1 2 . 1 .", { from: 40, ring: 2.5, volume: 88, pan: -0.45 })
    .figure('contrabass', 0, Array(36).fill('E5').join(' '), "b' . . b . b .", { bassFrom: 28, ring: 1.4, dynamic: 'mf', volume: 104 })
    .drums(0, 36, hands, { volume: 104 })
    .drums(4, 32, { castanets: '........x.xx..' }, { every: 2 })
    .melody('guitar', 4, chant, { octave: -1, volume: 118, pan: -0.2, swell: false })
    .melody('oboe', 12, chant, { volume: 108, pan: 0.15 })
    .melody('guitar', 12, chant, { octave: -1, swell: false })
    .figure('guitar', 20, chordsB, "0+2+4' . 0 2+4 . 2+4 0", { from: 45, ring: 1, name: 'strum', dynamic: 'mp', volume: 92, pan: -0.5 })
    .melody('strings', 20, 'f A4:3 C5:2 E5:2 | F5:5 E5:2 | D5:3 F5:2 A5:2 | G#5:7 | A5:3 G5:2 F5:2 | E5:5 C5:2 | D5:3 C5:2 A4:2 | B4:7', { volume: 100, pan: 0.3 })
    .melody('strings', 20, 'f A3:3 C4:2 E4:2 | F4:5 E4:2 | D4:3 F4:2 A4:2 | G#4:7 | A4:3 G4:2 F4:2 | E4:5 C4:2 | D4:3 C4:2 A3:2 | B3:7')
    .melody('taiko', 20, Array(16).fill('f E3:3> E3:2 E3:2').join('|'), { swell: false, volume: 104 })
    .melody('oboe', 28, chant)
    .melody('flute', 28, chant, { octave: 1, volume: 80, pan: 0.45 })
    .melody('guitar', 28, chant, { octave: -1, swell: false })
    .pad('strings', 28, chordsA, { center: 57, voices: 3, dynamic: 'p' });
  return song;
}

/** Thunder over the peaks: a slow hymn for horns, timpani and choir. */
function mountain() {
  const song = new Song({ tempo: 148, beats: 8, bars: 28, hall: 52 });
  const hymn =
    'mf C4:4 G4:4 | Ab4:3 G4:1 Eb4:4 | F4:4 Ab4:2 Bb4:2 | G4:8 | f C5:4 Bb4:2 G4:2 | Ab4:4 F4:4 | Eb4:3 F4:1 D4:4 | C4:8';
  const chordsA = 'Cm Ab Fm Eb Cm Fm G Cm';
  const chordsB = 'Eb Bb Cm Ab Fm Eb Bb G';
  const thunder = 'f C3:3> C3:3 C3:1 C3:1';
  song
    .roll('timpani', 0, 'C3', { bars: 2, from: 22, to: 100, volume: 116 })
    .pad('tremolo', 0, `C5 C5 C5 C5 ${chordsA}`, { center: 60, dynamic: 'f', volume: 122, pan: -0.3 })
    .melody('timpani', 2, Array(10).fill(thunder).join('|'), { swell: false })
    .melody('horn', 4, hymn, { volume: 122, pan: -0.1 })
    .figure('tuba', 4, chordsA, 'b . . b', { bassFrom: 29, ring: 1.3, dynamic: 'mf', volume: 96 })
    .drums(4, 24, { crash: 'x.......' }, { every: 8, volume: 118 })
    .roll('timpani', 11, 'G2', { from: 30, to: 110 })
    .pad('choir', 12, chordsB, { center: 63, voices: 5, dynamic: 'f', volume: 112 })
    .melody('trumpet', 12, 'f Eb5:4 Bb4:2 Eb5:2 | F5:6 D5:2 | G5:4 F5:2 Eb5:2 | C5:8 | Ab5:4 G5:2 F5:2 | G5:4 Eb5:4 | F5:3 Eb5:1 D5:4 | G5:7 r:1', { volume: 112, pan: 0.25 })
    .figure('trombone', 12, chordsB, "0+2+3' . . . 0+2+3 . . .", { from: 43, ring: 3.6, dynamic: 'mf', volume: 80, pan: 0.4 })
    .figure('tuba', 12, chordsB, "b' . . b", { bassFrom: 29, ring: 1.3, dynamic: 'f' })
    .melody('timpani', 12, Array(8).fill(thunder).join('|'), { swell: false })
    .figure('harp', 12, chordsB, '0 1 2 3 4 5 6 7 8 7 6 5 4 3 2 1', { from: 51, ring: 2, dynamic: 'mf', volume: 88, pan: -0.5 })
    .melody('horn', 20, hymn)
    .melody('strings', 20, hymn, { octave: 1, volume: 104, pan: -0.3 })
    .pad('choir', 20, chordsA, { center: 60, dynamic: 'mf' })
    .figure('tuba', 20, chordsA, "b' . . b", { bassFrom: 29, ring: 1.3, dynamic: 'f' })
    .melody('timpani', 20, Array(8).fill(thunder).join('|'), { swell: false });
  return song;
}

/** Riding across the plains: a bright gallop with trumpet and guitar. */
function sogen() {
  const song = new Song({ tempo: 268, beats: 8, bars: 44, hall: 26 });
  const ride =
    'f D5:3 A4:1 D5:2 E5:2 | F#5:3 G5:1 A5:4 | G5:3 E5:1 C5:2 E5:2 | D5:7 r:1 | D5:3 A4:1 D5:2 F#5:2 | A5:3 B5:1 A5:2 G5:2 | F#5:2 E5:2 D5:2 C5:2 | E5:7 r:1';
  const chordsA = 'D D C G D G D A';
  const chordsB = 'G D Em G G D C A';
  const gallop = "0+2' . 0+2 0+2 3+4' . 0+2 0+2 0+2' . 0+2 0+2 3+4' . 0+2 0+2";
  const hooves = { kick: 'X.......X.......', snare: '....x.oo....x.oo', tambourine: 'x.xxx.xxx.xxx.xx' };
  song
    .figure('guitar', 0, `D D C D ${chordsA} ${chordsA} ${chordsB} ${chordsA} ${chordsA}`, gallop, { from: 45, ring: 0.95, dynamic: 'mf', volume: 108, pan: -0.45 })
    .drums(2, 18, hooves, { volume: 106 })
    .drums(4, 40, { crash: 'x...............' }, { every: 8 })
    .figure('pizzicato', 4, `${chordsA} ${chordsA}`, "b' . . b b . . b", { bassFrom: 38, dynamic: 'f', volume: 94, pan: 0.3 })
    .melody('horn', 4, ride, { octave: -1, volume: 112, pan: -0.1 })
    .melody('trumpet', 12, ride, { volume: 112, pan: 0.1 })
    .melody('horn', 12, ride, { octave: -1 })
    .melody('strings', 20, 'mf B4:4 D5:4 | F#5:6 E5:2 | G5:4 F#5:2 E5:2 | D5:8 | f B5:4 A5:2 G5:2 | F#5:4 D5:4 | C5:2 D5:2 E5:2 G5:2 | A5:8', { volume: 104, pan: -0.2 })
    .melody('flute', 20, 'mf r:8 | r:4 A5:1 B5:1 A5:2 | r:8 | r:4 G5:1 A5:1 B5:2 | r:8 | r:4 A5:1 B5:1 D6:2 | r:8 | r:4 A5:1 B5:1 C#6:2', { octave: 0, volume: 92, pan: 0.4 })
    .pad('horn', 20, chordsB, { center: 57, voices: 3, dynamic: 'mp' })
    .figure('pizzicato', 20, chordsB, "b' . . . b . . .", { bassFrom: 38, dynamic: 'mf' })
    .drums(20, 7, { tambourine: 'x...x...x...x...', kick: 'x.......x.......' })
    .roll('snare', 27, null)
    .drums(28, 16, hooves)
    .figure('pizzicato', 28, `${chordsA} ${chordsA}`, "b' . . b b . . b", { bassFrom: 38, dynamic: 'f' })
    .melody('trumpet', 28, ride)
    .melody('strings', 28, 'f F#4:4 A4:4 | D5:4 F#5:4 | E5:4 C5:4 | B4:8 | A4:4 D5:4 | D5:4 B4:4 | A4:4 F#4:4 | C#5:8')
    .melody('trumpet', 36, ride)
    .melody('strings', 36, ride, { octave: 1 })
    .melody('horn', 36, ride, { octave: -1 });
  return song;
}

/** Under the sea: a slow waltz of harp waves, celesta and far voices. No drums at all. */
function umi() {
  const song = new Song({ tempo: 164, beats: 6, bars: 34, hall: 60 });
  const tide = 'mp F#5:4 A5:2 | G#5:5 E5:1 | F#5:2 E5:2 C#5:2 | E5:6 | D5:4 F#5:2 | A5:3 G#5:1 F#5:2 | E5:2 F#5:2 B4:2 | C#5:6';
  const chordsA = 'Dmaj7 E F#m7 C#m7 Dmaj7 Bm7 Esus4 Amaj7';
  const chordsB = 'F#m7 E Dmaj7 Amaj7 Bm7 Dmaj7 C#m7 F#m7';
  const all = `Dmaj7 Esus4 ${chordsA} ${chordsB} ${chordsA} Dmaj7 Bm7 Esus4 Esus4 Dmaj7 Bm7 Dmaj7 Esus4`;
  song
    .figure('harp', 0, all, "0' 1 2 3 4 5 6 5 4 3 2 1", { from: 45, ring: 5, dynamic: 'p', volume: 106, pan: -0.35 })
    .melody('sea', 0, Array(17).fill('p C4:6 | r:6').join('|'), { volume: 64, legato: 1.8 })
    .pad('slowStrings', 0, all, { center: 57, dynamic: 'pp', volume: 110, pan: 0.2 })
    .melody('flute', 2, tide, { volume: 98, pan: 0.05 })
    .melody('celesta', 2, 'p r:2 A5:2 D6:2 | r:6 | r:2 C#6:2 F#6:2 | r:6 | r:2 F#5:2 A5:2 | r:6 | r:2 B5:2 E6:2 | r:4 G#6:2', { volume: 114, pan: 0.5, swell: false, legato: 2 })
    .melody('voices', 10, 'mp A4:4 C#5:2 | B4:5 G#4:1 | A4:2 F#4:2 D4:2 | E4:6 | F#4:4 E4:2 | D4:2 C#4:2 B3:2 | C#4:2 E4:2 G#4:2 | F#4:6', { octave: 1, volume: 96, pan: -0.15 })
    .melody('cello', 10, 'mp F#3:6 | E3:6 | D3:6 | A3:6 | B2:6 | D3:6 | C#3:6 | F#3:6', { volume: 92, pan: 0.35 })
    .melody('clarinet', 18, tide, { volume: 92, pan: -0.2 })
    .melody('celesta', 18, tide, { octave: 1, swell: false, legato: 2 })
    .melody('voices', 26, 'p F#4:6 | D5:6 | E5:6 | B4:6 | F#5:6 | D5:6 | A4:6 | B4:6')
    .melody('vibraphone', 26, 'p A5:2 F#5:2 D5:2 | r:6 | B5:2 A5:2 E5:2 | r:6 | A5:2 F#5:2 C#5:2 | r:6 | F#5:2 A5:2 C#6:2 | B5:6', { volume: 114, pan: 0.4, swell: false, legato: 2 });
  return song;
}

/** The dark: an organ, a choir that slides between neighbouring notes, a bell and a heartbeat. */
function yami() {
  const song = new Song({ tempo: 112, beats: 8, bars: 22, hall: 64 });
  const rite =
    'mf G4:3 Ab4:1 G4:4 | F#4:3 G4:1 C4:4 | Eb4:3 F4:1 F#4:4 | G4:8 | f C5:3 Db5:1 C5:4 | B4:3 C5:1 F#4:4 | Ab4:3 G4:1 F4:2 D4:2 | C4:8';
  const chordsA = 'Cm Cm Cdim G Ab Bdim Db Cm';
  const heart = 'mp C3:1 C3:3> C3:1 C3:3>';
  song
    .melody('taiko', 0, Array(22).fill(heart).join('|'), { swell: false, volume: 78 })
    .melody('bells', 0, Array(11).fill('mp C4:8 | r:8').join('|'), { swell: false, volume: 120, pan: 0.45, legato: 2 })
    .figure('contrabass', 0, `C5 C5 ${chordsA}`, 'b', { bassFrom: 24, dynamic: 'mf', volume: 90 })
    .pad('organ', 2, chordsA, { center: 53, voices: 3, dynamic: 'mp', volume: 76 })
    .melody('voices', 2, rite, { octave: 0, volume: 112, pan: -0.1 })
    .melody('voices', 2, rite, { octave: -1 })
    .melody('tremolo', 10, 'f Eb5:6 D5:2 | Db5:6 C5:2 | B4:4 D5:4 | F5:8', { volume: 96, pan: -0.35 })
    .melody('tremolo', 10, 'mf G4:8 | Ab4:8 | G4:8 | B4:8')
    .pad('trombone', 10, 'Cm Db G Bdim', { center: 48, voices: 3, dynamic: 'mf', volume: 92, pan: 0.35 })
    .figure('contrabass', 10, `Cm Db G Bdim ${chordsA}`, "b' . . b", { bassFrom: 24, dynamic: 'f' })
    .roll('timpani', 13, 'G2', { from: 20, to: 112, volume: 112 })
    .drums(14, 1, { china: 'x.......' }, { volume: 112 })
    .pad('organ', 14, chordsA, { center: 56, voices: 5, dynamic: 'f' })
    .melody('choir', 14, rite, { octave: 1, volume: 104, pan: 0.1 })
    .melody('voices', 14, rite, { octave: 0 })
    .melody('celesta', 14, Array(4).fill('p G5:1 Ab5:1 F#5:1 G5:1 C6:1 B5:1 Ab5:1 F#5:1 | r:8').join('|'), { swell: false, volume: 112, pan: 0.55, legato: 2 });
  return song;
}

/** You won: a fanfare and a march with the whole orchestra. */
function victory() {
  const song = new Song({ tempo: 252, beats: 8, bars: 26, hall: 32 });
  const march =
    'f G4:1 G4:1 C5:2 E5:2 G5:2 | A5:3 G5:1 F5:4 | B4:1 B4:1 D5:2 G5:2 F5:2 | E5:7 r:1 | C5:2 E5:2 A5:4 | A5:2 G5:2 F5:2 C5:2 | D5:2 F5:2 B5:2 D6:2 | G5:7 r:1';
  const chordsA = 'C F G C Am F G G';
  const chordsB = 'F G Em Am F G C C';
  const parade = { snare: 'X.xxx.x.X.x.xxxx', kick: 'X.......X.......' };
  song
    .melody('trumpet', 0, 'ff G4:1. G4:1. G4:1. C5:3> G4:2 | C5:1. C5:1. C5:1. E5:3> C5:2 | E5:2 F5:2 G5:4 | G5:8', { volume: 102, pan: 0.15 })
    .melody('horn', 0, 'ff E4:1. E4:1. E4:1. G4:3> E4:2 | G4:1. G4:1. G4:1. C5:3> G4:2 | C5:2 C5:2 D5:4 | B4:8', { volume: 108, pan: -0.25 })
    .roll('timpani', 2, 'G2', { bars: 2, from: 40, to: 112, volume: 112 })
    .drums(0, 26, { crash: 'X...............' }, { every: 4, volume: 106 })
    .drums(4, 22, parade)
    .melody('trumpet', 4, march)
    .melody('horn', 4, march, { octave: -1 })
    .figure('strings', 4, `${chordsA} ${chordsB}`, "0' 2 4 2 3' 2 4 2", { from: 60, ring: 1.1, dynamic: 'f', volume: 112, pan: -0.4 })
    .figure('tuba', 4, `${chordsA} ${chordsB}`, "b' . 1 .", { bassFrom: 36, from: 43, ring: 0.7, dynamic: 'f', volume: 100 })
    .melody('timpani', 4, Array(16).fill('f C3:4> G2:4').join('|'), { swell: false })
    .melody('strings', 12, 'f A5:3 G5:1 F5:2 C5:2 | B5:3 A5:1 G5:2 D5:2 | G5:4 E5:4 | C6:4 A5:4 | A5:2 F5:2 A5:2 C6:2 | D6:4 B5:4 | C6:7 r:1 | r:8', { name: 'violins', volume: 104, pan: -0.2 })
    .melody('glockenspiel', 12, 'mf A5:4 F5:4 | B5:4 G5:4 | G5:4 E5:4 | C6:4 A5:4 | A5:4 C6:4 | D6:4 B5:4 | C6:8 | r:8', { swell: false, volume: 104, pan: 0.5 })
    .melody('trumpet', 18, 'ff C5:2> C5:1. C5:1. E5:4> | G5:2> G5:1. G5:1. C6:4> | A5:3 G5:1 F5:4 | A5:3 B5:1 C6:4 | B5:4 A5:4 | G5:4 D5:4 | E5:8 | G4:8')
    .pad('brass', 20, 'F Am G G C G', { center: 58, dynamic: 'f', volume: 88 });
  return song;
}

/** You lost: a cello alone with a piano, and strings that only arrive to say goodbye. */
function defeat() {
  const song = new Song({ tempo: 116, beats: 8, bars: 20, hall: 46 });
  const chordsA = 'Am F Dm E Am C F E';
  const chordsB = 'Dm Am F E Dm Am E Am';
  song
    .figure('piano', 0, `Am Am ${chordsA} ${chordsB} F E`, 'b 2 3 4 5 4 3 2', { from: 45, bassFrom: 33, ring: 3, dynamic: 'p', volume: 124, pan: -0.15 })
    .melody('cello', 2, 'mp E4:4 C4:4 | A3:7 r:1 | mf F4:3 E4:1 D4:4 | B3:7 r:1 | C4:4 E4:4 | G4:4 E4:4 | F4:2 E4:2 C4:2 A3:2 | G#3:7 r:1', { volume: 118, pan: 0.15 })
    .melody('violin', 10, 'mf D5:4 F5:4 | E5:6 C5:2 | A4:4 C5:4 | B4:7 r:1 | D5:2 E5:2 F5:4 | E5:4 A4:4 | G#4:4 B4:4 | A4:8', { volume: 96, pan: -0.3 })
    .melody('cello', 10, 'mp A3:4 D4:4 | C4:8 | F3:4 A3:4 | G#3:8 | F3:4 A3:4 | C4:4 E3:4 | E3:4 G#3:4 | A3:8')
    .pad('slowStrings', 10, `${chordsB} F E`, { center: 57, dynamic: 'pp', volume: 112 })
    .melody('oboe', 18, 'p r:2 C5:2 A4:4 | B4:4 G#4:4', { volume: 84, pan: 0.35 });
  return song;
}

export const SCORES = { menu, normal, forest, wasteland, mountain, sogen, umi, yami, victory, defeat };
