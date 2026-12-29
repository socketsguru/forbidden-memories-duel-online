/**
 * Original themes, one per moment of the game, written as plain notes.
 *
 * Melody: `note:length`, in eighths of a bar, with `r` for silence and `|` between bars.
 * Harmony: one chord per bar. Each theme plays A, B and A again with a second voice.
 * `arp` walks over the notes of the chord; `bass` and `drums` mark hits with `x`, one per eighth.
 */
const ROLLING = '0 1 2 3 2 1 2 1';

export const SCORES = {
  menu: {
    tempo: 78, lead: 'bell', second: 'strings', pad: 'choir', arpVoice: 'harp', arp: '0 2 1 3 2 4 3 1',
    bass: 'x.......', drums: { timpani: 'x.......' },
    a: {
      chords: 'Dm C Bb A Dm F Gm A',
      melody: 'A4:4 D5:4 | E5:3 D5:1 C5:4 | D5:2 F5:2 Bb4:4 | A4:6 r:2 | A5:4 F5:2 D5:2 | C5:3 D5:1 F5:4 | G5:2 F5:2 D5:2 Bb4:2 | C#5:6 r:2',
    },
    b: {
      chords: 'Bb C Dm Dm Gm Dm A A',
      melody: 'F5:4 D5:2 Bb4:2 | G5:4 E5:4 | F5:2 E5:2 D5:2 A4:2 | D5:6 r:2 | Bb5:4 G5:4 | A5:4 F5:4 | E5:2 G5:2 C#5:2 E5:2 | A4:6 r:2',
    },
  },
  normal: {
    tempo: 116, lead: 'brass', second: 'strings', pad: 'strings', arpVoice: 'pluck', arp: '0 2 1 2 0 2 1 2',
    bass: 'x..xx.x.', drums: { kick: 'x...x.x.', snare: '..x...x.', hat: 'xxxxxxxx' },
    a: {
      chords: 'Dm Dm Bb A Dm Gm A A',
      melody: 'D5:3 E5:1 F5:2 E5:2 | D5:4 A4:4 | Bb4:3 D5:1 F5:2 D5:2 | C#5:6 r:2 | D5:3 E5:1 F5:2 G5:2 | Bb5:3 A5:1 G5:2 F5:2 | E5:3 F5:1 E5:2 C#5:2 | A4:6 r:2',
    },
    b: {
      chords: 'Gm Dm A Dm Gm Bb A A',
      melody: 'Bb5:4 A5:2 G5:2 | A5:3 F5:1 D5:4 | E5:2 F5:2 G5:2 E5:2 | F5:6 r:2 | Bb5:2 A5:2 G5:2 D5:2 | F5:4 D5:2 Bb4:2 | C#5:2 D5:2 E5:2 G5:2 | A5:6 r:2',
    },
  },
  forest: {
    tempo: 100, lead: 'flute', second: 'flute', pad: 'strings', arpVoice: 'harp', arp: '0 2 3 1 2 4 3 2',
    bass: 'x...x...', drums: { tom: 'x..x..x.', shaker: 'xxxxxxxx' },
    a: {
      chords: 'Am G Am D Am C D Em',
      melody: 'A4:2 C5:1 D5:1 E5:4 | D5:2 B4:2 G4:4 | A4:2 C5:1 E5:1 G5:2 E5:2 | F#5:6 r:2 | E5:2 D5:1 C5:1 A4:4 | G4:2 C5:2 E5:4 | F#5:2 E5:2 D5:2 A4:2 | B4:6 r:2',
    },
    b: {
      chords: 'F G Am Am F G E E',
      melody: 'C5:2 A4:2 F5:4 | D5:2 B4:2 G5:4 | E5:1 D5:1 C5:2 B4:2 C5:2 | A4:6 r:2 | A5:3 G5:1 F5:4 | B5:3 A5:1 G5:4 | G#5:2 F5:2 E5:2 D5:2 | E5:6 r:2',
    },
  },
  wasteland: {
    tempo: 104, lead: 'oud', second: 'flute', pad: 'strings', arpVoice: 'pluck', arp: '0 0 2 0 1 0 2 1',
    bass: 'x..x..x.', drums: { tom: 'x..x..x.', kick: 'x.....x.', shaker: '.xx.xx.x' },
    a: {
      chords: 'E F E E Am G F E',
      melody: 'E5:3 F5:1 G#5:2 F5:2 | E5:1 F5:1 E5:1 D5:1 C5:4 | B4:2 D5:2 F5:2 D5:2 | E5:6 r:2 | A5:3 G#5:1 A5:2 B5:2 | G5:3 F5:1 D5:4 | F5:2 E5:1 D5:1 C5:2 A4:2 | G#4:6 r:2',
    },
    b: {
      chords: 'Am Am F E Dm Am F E',
      melody: 'C5:2 E5:2 A5:4 | B5:1 A5:1 G#5:1 A5:1 E5:4 | F5:3 E5:1 C5:4 | B4:6 r:2 | D5:2 F5:2 A5:4 | C6:3 B5:1 A5:4 | A5:2 G#5:1 F5:1 E5:1 D5:1 C5:2 | E5:6 r:2',
    },
  },
  mountain: {
    tempo: 90, lead: 'brass', second: 'choir', pad: 'strings', arpVoice: 'harp', arp: '0 1 2 1 3 2 1 2',
    bass: 'x...x...', drums: { timpani: 'x..x..xx', snare: '....x...' },
    a: {
      chords: 'Em C G D Em Am B B',
      melody: 'E4:4 B4:4 | C5:3 B4:1 G4:4 | D5:4 B4:2 G4:2 | A4:6 r:2 | E5:4 G5:2 F#5:2 | E5:3 D5:1 C5:4 | B4:4 D#5:4 | F#5:6 r:2',
    },
    b: {
      chords: 'C D Em Em Am C B B',
      melody: 'G5:4 E5:4 | A5:4 F#5:4 | G5:2 F#5:2 E5:2 B4:2 | E5:6 r:2 | C5:4 E5:4 | G5:4 E5:4 | F#5:3 G5:1 F#5:2 D#5:2 | B4:6 r:2',
    },
  },
  sogen: {
    tempo: 122, lead: 'brass', second: 'flute', pad: 'strings', arpVoice: 'harp', arp: '0 2 1 2 3 2 1 2',
    bass: 'x..x..x.', drums: { kick: 'x..x..x.', snare: '....x.xx', hat: 'x.xxx.xx' },
    a: {
      chords: 'D C G D D C A A',
      melody: 'D5:3 D5:1 F#5:2 A5:2 | G5:4 E5:4 | D5:2 G5:2 B5:3 A5:1 | F#5:6 r:2 | A5:3 A5:1 F#5:2 D5:2 | C5:2 E5:2 G5:4 | E5:2 F#5:2 G5:2 C#5:2 | A4:6 r:2',
    },
    b: {
      chords: 'Bm G D A Bm G A A',
      melody: 'B5:4 F#5:2 D5:2 | G5:3 A5:1 B5:4 | A5:2 F#5:2 D5:4 | E5:6 r:2 | D5:2 F#5:2 B5:4 | B5:3 A5:1 G5:4 | A5:2 G5:2 E5:2 C#5:2 | A5:6 r:2',
    },
  },
  umi: {
    tempo: 92, lead: 'flute', second: 'bell', pad: 'choir', arpVoice: 'harp', arp: ROLLING,
    bass: 'x.....x.', drums: { shaker: 'x.x.x.x.', timpani: 'x.......' },
    a: {
      chords: 'Em D C D Em G A A',
      melody: 'E5:4 B4:2 D5:2 | A4:6 r:2 | G4:2 B4:2 C5:2 E5:2 | D5:6 r:2 | E5:3 F#5:1 G5:4 | D5:4 B4:4 | C#5:3 D5:1 E5:4 | A4:6 r:2',
    },
    b: {
      chords: 'C D Em Em C D B B',
      melody: 'G5:4 E5:2 C5:2 | F#5:4 D5:4 | E5:2 F#5:2 G5:2 B5:2 | B5:6 r:2 | E5:4 G5:4 | F#5:3 E5:1 D5:4 | D#5:4 F#5:4 | B4:6 r:2',
    },
  },
  yami: {
    tempo: 86, lead: 'choir', second: 'bell', pad: 'strings', arpVoice: 'bell', arp: '0 . 2 . 1 . 2 .',
    bass: 'x..x....', drums: { timpani: 'x..x....', tom: '......xx' },
    a: {
      chords: 'Cm Cm Ab G Cm Db G G',
      melody: 'G4:4 Ab4:4 | G4:6 r:2 | C5:3 B4:1 Ab4:4 | G4:8 | Eb5:4 D5:2 C5:2 | Db5:6 C5:2 | B4:4 Ab4:4 | G4:8',
    },
    b: {
      chords: 'Fm Cm Db G Fm Ab G G',
      melody: 'F5:4 Eb5:2 C5:2 | Eb5:6 r:2 | Db5:4 F5:2 Db5:2 | D5:6 r:2 | Ab5:4 G5:2 F5:2 | Eb5:4 C5:4 | B4:2 C5:2 D5:2 F5:2 | G5:6 r:2',
    },
  },
  victory: {
    tempo: 118, lead: 'brass', second: 'bell', pad: 'strings', arpVoice: 'harp', arp: ROLLING,
    bass: 'x...x.x.', drums: { timpani: 'x...x...', snare: '..x...xx', hat: 'xxxxxxxx' },
    a: {
      chords: 'C F G C Am F G G',
      melody: 'G4:1 G4:1 C5:2 E5:2 G5:2 | A5:3 G5:1 F5:4 | B4:1 B4:1 D5:2 G5:2 F5:2 | E5:6 r:2 | C5:2 E5:2 A5:4 | A5:2 G5:2 F5:2 C5:2 | D5:2 F5:2 B5:2 D6:2 | G5:6 r:2',
    },
    b: {
      chords: 'F G Em Am F G C C',
      melody: 'A5:3 G5:1 F5:2 C5:2 | B5:3 A5:1 G5:2 D5:2 | G5:4 E5:4 | C6:4 A5:4 | A5:2 F5:2 A5:2 C6:2 | D6:4 B5:4 | C6:6 r:2 | r:8',
    },
  },
  defeat: {
    tempo: 64, lead: 'strings', second: 'flute', pad: 'choir', arpVoice: 'harp', arp: '0 . 1 . 2 . 1 .',
    bass: 'x.......', drums: {},
    a: {
      chords: 'Am F Dm E Am C F E',
      melody: 'E5:4 C5:4 | A4:6 r:2 | F5:3 E5:1 D5:4 | B4:6 r:2 | C5:4 E5:4 | G5:4 E5:4 | F5:2 E5:2 C5:2 A4:2 | G#4:6 r:2',
    },
    b: {
      chords: 'Dm Am F E Dm Am E Am',
      melody: 'D5:4 F5:4 | E5:6 C5:2 | A4:4 C5:4 | B4:6 r:2 | D5:2 E5:2 F5:4 | E5:4 A4:4 | G#4:4 B4:4 | A4:6 r:2',
    },
  },
};
