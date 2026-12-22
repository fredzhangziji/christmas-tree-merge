// Pure Web Audio API Multi-Voice Christmas Playlist & SFX Engine
// 6 Public-Domain Christmas Classics + 1 Original Cozy Christmas Lo-Fi Pop Track
// Features: Fisher-Yates shuffle, smooth crossfade (fade-out & fade-in), warm chords + sleigh-bell groove

export interface TrackMeta {
  id: string;
  title: string;
  subtitle: string;
}

interface NoteStep {
  melody: number; // MIDI pitch (0 = rest)
  beats: number;
  chord?: number[]; // Optional accompaniment chord triggered on this step
  bass?: number; // Optional warm bass note
  sleigh?: boolean; // Optional gentle sleigh-bell shimmer accent
}

interface SongChart extends TrackMeta {
  bpm: number;
  voice: 'celesta' | 'epiano' | 'harp' | 'musicbox';
  steps: NoteStep[];
}

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
  2093.0, // C7
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 100% Copyright-Safe Holiday Playlist (6 Public-Domain Classics + 1 Original Lo-Fi Pop)
const PLAYLIST: SongChart[] = [
  {
    id: 'jingle-bells',
    title: '铃儿响叮当',
    subtitle: 'Jingle Bells',
    bpm: 132,
    voice: 'celesta',
    steps: [
      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 76, beats: 2, chord: [60, 64, 67], sleigh: true },
      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 76, beats: 2, chord: [60, 64, 67], sleigh: true },
      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 79, beats: 1 },
      { melody: 72, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 74, beats: 0.5 },
      { melody: 76, beats: 3, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 0, beats: 1 },

      { melody: 77, beats: 1, chord: [60, 65, 69], bass: 53, sleigh: true },
      { melody: 77, beats: 1 },
      { melody: 77, beats: 1.5, chord: [60, 65, 69], sleigh: true },
      { melody: 77, beats: 0.5 },
      { melody: 77, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 76, beats: 1, sleigh: true },
      { melody: 76, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 76, beats: 1, chord: [62, 66, 69], bass: 50, sleigh: true },
      { melody: 74, beats: 1 },
      { melody: 74, beats: 1, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 74, beats: 2, chord: [59, 65, 67], bass: 43, sleigh: true },
      { melody: 79, beats: 2, sleigh: true },

      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 76, beats: 2, chord: [60, 64, 67], sleigh: true },
      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 76, beats: 2, chord: [60, 64, 67], sleigh: true },
      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 79, beats: 1 },
      { melody: 72, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 74, beats: 0.5 },
      { melody: 76, beats: 3, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 0, beats: 1 },

      { melody: 77, beats: 1, chord: [60, 65, 69], bass: 53, sleigh: true },
      { melody: 77, beats: 1 },
      { melody: 77, beats: 1.5, chord: [60, 65, 69], sleigh: true },
      { melody: 77, beats: 0.5 },
      { melody: 77, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 76, beats: 1, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 79, beats: 1, chord: [59, 65, 67], bass: 43, sleigh: true },
      { melody: 79, beats: 1 },
      { melody: 77, beats: 1, sleigh: true },
      { melody: 74, beats: 1 },
      { melody: 72, beats: 3.5, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 0, beats: 0.5 },
    ],
  },
  {
    id: 'we-wish',
    title: '祝你圣诞快乐',
    subtitle: 'We Wish You a Merry Christmas',
    bpm: 146,
    voice: 'celesta',
    steps: [
      { melody: 67, beats: 1 },
      { melody: 72, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 72, beats: 0.5 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 71, beats: 0.5 },
      { melody: 69, beats: 1, chord: [60, 65, 69], bass: 53, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 69, beats: 1 },
      { melody: 74, beats: 1, chord: [62, 65, 67], bass: 43, sleigh: true },
      { melody: 74, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 71, beats: 1, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 67, beats: 1 },
      { melody: 67, beats: 1 },
      { melody: 76, beats: 1, chord: [60, 64, 69], bass: 45, sleigh: true },
      { melody: 76, beats: 0.5 },
      { melody: 77, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 1, chord: [60, 65, 69], bass: 53, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 67, beats: 0.5 },
      { melody: 67, beats: 0.5 },
      { melody: 69, beats: 1, chord: [62, 65, 69], bass: 50, sleigh: true },
      { melody: 74, beats: 1, chord: [59, 62, 67], bass: 43 },
      { melody: 71, beats: 1 },
      { melody: 72, beats: 2, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 67, beats: 1 },

      { melody: 72, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 72, beats: 1 },
      { melody: 72, beats: 1 },
      { melody: 71, beats: 2, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 71, beats: 1 },
      { melody: 72, beats: 1, chord: [60, 65, 69], bass: 53, sleigh: true },
      { melody: 71, beats: 1 },
      { melody: 69, beats: 1 },
      { melody: 67, beats: 2, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 74, beats: 1 },
      { melody: 76, beats: 1, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 74, beats: 0.5 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 79, beats: 1, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 67, beats: 1 },
      { melody: 67, beats: 0.5 },
      { melody: 67, beats: 0.5 },
      { melody: 69, beats: 1, chord: [62, 65, 69], bass: 50, sleigh: true },
      { melody: 74, beats: 1, chord: [59, 62, 67], bass: 43 },
      { melody: 71, beats: 1 },
      { melody: 72, beats: 3, chord: [60, 64, 67], bass: 48, sleigh: true },
    ],
  },
  {
    id: 'deck-the-halls',
    title: '装饰大厅',
    subtitle: 'Deck the Halls',
    bpm: 136,
    voice: 'celesta',
    steps: [
      { melody: 74, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 72, beats: 0.5 },
      { melody: 71, beats: 1, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 67, beats: 1, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 71, beats: 1, sleigh: true },
      { melody: 67, beats: 1 },
      { melody: 69, beats: 0.5, chord: [60, 66, 69], bass: 50, sleigh: true },
      { melody: 71, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 69, beats: 0.5 },
      { melody: 71, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 69, beats: 0.5 },
      { melody: 67, beats: 1, chord: [62, 66, 69], bass: 50, sleigh: true },
      { melody: 66, beats: 1 },
      { melody: 67, beats: 2, chord: [59, 62, 67], bass: 43, sleigh: true },

      { melody: 74, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 72, beats: 0.5 },
      { melody: 71, beats: 1, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 67, beats: 1, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 71, beats: 1, sleigh: true },
      { melody: 67, beats: 1 },
      { melody: 69, beats: 0.5, chord: [60, 66, 69], bass: 50, sleigh: true },
      { melody: 71, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 69, beats: 0.5 },
      { melody: 71, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 69, beats: 0.5 },
      { melody: 67, beats: 1, chord: [62, 66, 69], bass: 50 },
      { melody: 66, beats: 1 },
      { melody: 67, beats: 2, chord: [59, 62, 67], bass: 43, sleigh: true },

      { melody: 69, beats: 1.5, chord: [60, 66, 69], bass: 50, sleigh: true },
      { melody: 71, beats: 0.5 },
      { melody: 72, beats: 1, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 71, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 72, beats: 0.5 },
      { melody: 74, beats: 1, chord: [62, 66, 69], bass: 50, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 71, beats: 0.5, chord: [61, 64, 69], bass: 45, sleigh: true },
      { melody: 73, beats: 0.5 },
      { melody: 74, beats: 1 },
      { melody: 76, beats: 0.5, chord: [62, 66, 69], bass: 50, sleigh: true },
      { melody: 78, beats: 0.5 },
      { melody: 79, beats: 1 },
      { melody: 78, beats: 1, chord: [61, 64, 69], bass: 45, sleigh: true },
      { melody: 76, beats: 1 },
      { melody: 74, beats: 2, chord: [62, 66, 69], bass: 50, sleigh: true },

      { melody: 74, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 72, beats: 0.5 },
      { melody: 71, beats: 1, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 67, beats: 1, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 71, beats: 1, sleigh: true },
      { melody: 67, beats: 1 },
      { melody: 76, beats: 0.5, chord: [60, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 1.5, chord: [59, 62, 67], bass: 43, sleigh: true },
      { melody: 72, beats: 0.5 },
      { melody: 71, beats: 1, chord: [62, 66, 69], bass: 50, sleigh: true },
      { melody: 69, beats: 1 },
      { melody: 67, beats: 2.5, chord: [59, 62, 67], bass: 43, sleigh: true },
    ],
  },
  {
    id: 'o-christmas-tree',
    title: '圣诞树之歌',
    subtitle: 'O Christmas Tree',
    bpm: 102,
    voice: 'harp',
    steps: [
      { melody: 67, beats: 1 },
      { melody: 72, beats: 0.75, chord: [60, 64, 67], bass: 48 },
      { melody: 72, beats: 0.25 },
      { melody: 72, beats: 1 },
      { melody: 74, beats: 1 },
      { melody: 76, beats: 0.75, chord: [60, 64, 67], bass: 48 },
      { melody: 76, beats: 0.25 },
      { melody: 76, beats: 1.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5, chord: [59, 65, 67], bass: 43 },
      { melody: 76, beats: 0.5 },
      { melody: 77, beats: 1 },
      { melody: 71, beats: 1 },
      { melody: 74, beats: 1, chord: [59, 62, 67], bass: 43 },
      { melody: 72, beats: 1.5, chord: [60, 64, 67], bass: 48 },
      { melody: 67, beats: 0.5 },

      { melody: 72, beats: 0.75, chord: [60, 64, 67], bass: 48 },
      { melody: 72, beats: 0.25 },
      { melody: 72, beats: 1 },
      { melody: 74, beats: 1 },
      { melody: 76, beats: 0.75, chord: [60, 64, 67], bass: 48 },
      { melody: 76, beats: 0.25 },
      { melody: 76, beats: 1.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5, chord: [59, 65, 67], bass: 43 },
      { melody: 76, beats: 0.5 },
      { melody: 77, beats: 1 },
      { melody: 71, beats: 1 },
      { melody: 74, beats: 1, chord: [59, 62, 67], bass: 43 },
      { melody: 72, beats: 2, chord: [60, 64, 67], bass: 48 },

      { melody: 79, beats: 0.5, chord: [60, 64, 67], bass: 48 },
      { melody: 79, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 81, beats: 1.5, chord: [60, 64, 69], bass: 45 },
      { melody: 79, beats: 0.5 },
      { melody: 79, beats: 0.5 },
      { melody: 77, beats: 0.5, chord: [62, 65, 69], bass: 50 },
      { melody: 77, beats: 1.5 },
      { melody: 77, beats: 0.5 },
      { melody: 77, beats: 0.5 },
      { melody: 74, beats: 0.5, chord: [59, 65, 67], bass: 43 },
      { melody: 79, beats: 1.5 },
      { melody: 77, beats: 0.5 },
      { melody: 77, beats: 0.5 },
      { melody: 76, beats: 0.5, chord: [60, 64, 67], bass: 48 },
      { melody: 76, beats: 1.5 },

      { melody: 67, beats: 0.5 },
      { melody: 72, beats: 0.75, chord: [60, 64, 67], bass: 48 },
      { melody: 72, beats: 0.25 },
      { melody: 72, beats: 1 },
      { melody: 74, beats: 1 },
      { melody: 76, beats: 0.75, chord: [60, 64, 67], bass: 48 },
      { melody: 76, beats: 0.25 },
      { melody: 76, beats: 1.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5, chord: [59, 65, 67], bass: 43 },
      { melody: 76, beats: 0.5 },
      { melody: 77, beats: 1 },
      { melody: 71, beats: 1 },
      { melody: 74, beats: 1, chord: [59, 62, 67], bass: 43 },
      { melody: 72, beats: 3, chord: [60, 64, 67], bass: 48 },
    ],
  },
  {
    id: 'silent-night',
    title: '平安夜',
    subtitle: 'Silent Night',
    bpm: 86,
    voice: 'harp',
    steps: [
      { melody: 72, beats: 1.5, chord: [57, 60, 65], bass: 41 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 1 },
      { melody: 69, beats: 3, chord: [57, 60, 65], bass: 41 },
      { melody: 72, beats: 1.5, chord: [57, 60, 65], bass: 41 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 1 },
      { melody: 69, beats: 3, chord: [57, 60, 65], bass: 41 },
      { melody: 79, beats: 2, chord: [58, 64, 67], bass: 48 },
      { melody: 79, beats: 1 },
      { melody: 76, beats: 3, chord: [58, 64, 67], bass: 48 },
      { melody: 77, beats: 2, chord: [57, 60, 65], bass: 41 },
      { melody: 77, beats: 1 },
      { melody: 72, beats: 3, chord: [57, 60, 65], bass: 41 },

      { melody: 74, beats: 2, chord: [58, 62, 65], bass: 46 },
      { melody: 74, beats: 1 },
      { melody: 77, beats: 1.5, chord: [58, 62, 65], bass: 46 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 1 },
      { melody: 72, beats: 1.5, chord: [57, 60, 65], bass: 41 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 1 },
      { melody: 69, beats: 3, chord: [57, 60, 65], bass: 41 },

      { melody: 74, beats: 2, chord: [58, 62, 65], bass: 46 },
      { melody: 74, beats: 1 },
      { melody: 77, beats: 1.5, chord: [58, 62, 65], bass: 46 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 1 },
      { melody: 72, beats: 1.5, chord: [57, 60, 65], bass: 41 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 1 },
      { melody: 69, beats: 3, chord: [57, 60, 65], bass: 41 },

      { melody: 79, beats: 2, chord: [58, 64, 67], bass: 48 },
      { melody: 79, beats: 1 },
      { melody: 82, beats: 1.5, chord: [58, 64, 67], bass: 48 },
      { melody: 79, beats: 0.5 },
      { melody: 76, beats: 1 },
      { melody: 77, beats: 3, chord: [57, 60, 65], bass: 41 },
      { melody: 81, beats: 3, chord: [57, 60, 65], bass: 41 },
      { melody: 77, beats: 1, chord: [57, 60, 65], bass: 41 },
      { melody: 72, beats: 1 },
      { melody: 69, beats: 1 },
      { melody: 72, beats: 1.5, chord: [58, 64, 67], bass: 48 },
      { melody: 70, beats: 0.5 },
      { melody: 67, beats: 1 },
      { melody: 65, beats: 3.5, chord: [57, 60, 65], bass: 41 },
    ],
  },
  {
    id: 'sugar-plum',
    title: '糖梅仙子之舞',
    subtitle: 'The Nutcracker · 1892',
    bpm: 108,
    voice: 'musicbox',
    steps: [
      { melody: 79, beats: 0.5, bass: 52 },
      { melody: 83, beats: 0.5 },
      { melody: 79, beats: 1, chord: [55, 59, 64] },
      { melody: 78, beats: 1, bass: 54 },
      { melody: 75, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5, chord: [54, 59, 62], bass: 55 },
      { melody: 74, beats: 0.5 },
      { melody: 74, beats: 1 },
      { melody: 73, beats: 0.5, chord: [55, 61, 64], bass: 57 },
      { melody: 73, beats: 0.5 },
      { melody: 73, beats: 1 },
      { melody: 72, beats: 0.5, chord: [57, 60, 64], bass: 57 },
      { melody: 72, beats: 0.5 },
      { melody: 72, beats: 1 },
      { melody: 71, beats: 0.5, chord: [55, 59, 64], bass: 59 },
      { melody: 76, beats: 0.5 },
      { melody: 72, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 71, beats: 2, chord: [54, 59, 63], bass: 47 },

      { melody: 79, beats: 0.5, bass: 52 },
      { melody: 83, beats: 0.5 },
      { melody: 79, beats: 1, chord: [55, 59, 64] },
      { melody: 78, beats: 1, bass: 54 },
      { melody: 76, beats: 0.5 },
      { melody: 78, beats: 0.5 },
      { melody: 79, beats: 0.5, chord: [55, 59, 64], bass: 52 },
      { melody: 81, beats: 0.5 },
      { melody: 83, beats: 1, chord: [55, 60, 64], bass: 48 },
      { melody: 81, beats: 0.5 },
      { melody: 79, beats: 0.5 },
      { melody: 78, beats: 0.5, chord: [54, 59, 63], bass: 47 },
      { melody: 76, beats: 0.5 },
      { melody: 75, beats: 1 },
      { melody: 78, beats: 1, chord: [54, 59, 63] },
      { melody: 76, beats: 2.5, chord: [55, 59, 64], bass: 52 },
      { melody: 0, beats: 1.5 },
    ],
  },
  {
    id: 'winter-cafe-lofi',
    title: '暖冬咖啡馆',
    subtitle: '原创圣诞轻流行 Lo-Fi',
    bpm: 96,
    voice: 'epiano',
    steps: [
      // Cozy Fmaj7 -> Dm9 -> Gm9 -> C13 modern holiday pop groove (100% original)
      { melody: 76, beats: 1, chord: [57, 60, 64, 65], bass: 41, sleigh: true },
      { melody: 77, beats: 0.5 },
      { melody: 76, beats: 0.5 },
      { melody: 72, beats: 1, sleigh: true },
      { melody: 69, beats: 1 },

      { melody: 72, beats: 1, chord: [57, 60, 64, 69], bass: 50, sleigh: true },
      { melody: 74, beats: 1 },
      { melody: 76, beats: 1.5, sleigh: true },
      { melody: 72, beats: 0.5 },

      { melody: 74, beats: 1, chord: [58, 62, 65, 69], bass: 43, sleigh: true },
      { melody: 77, beats: 1 },
      { melody: 76, beats: 1, sleigh: true },
      { melody: 74, beats: 1 },

      { melody: 72, beats: 1.5, chord: [58, 62, 64, 67], bass: 48, sleigh: true },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 1.5, sleigh: true },
      { melody: 0, beats: 0.5 },

      // Second upbeat phrase climbing warmly to A5
      { melody: 77, beats: 1, chord: [57, 60, 64, 65], bass: 41, sleigh: true },
      { melody: 79, beats: 0.5 },
      { melody: 81, beats: 0.5 },
      { melody: 79, beats: 1, sleigh: true },
      { melody: 76, beats: 1 },

      { melody: 77, beats: 1, chord: [57, 60, 64, 69], bass: 50, sleigh: true },
      { melody: 76, beats: 0.5 },
      { melody: 74, beats: 0.5 },
      { melody: 72, beats: 2, sleigh: true },

      { melody: 74, beats: 0.5, chord: [58, 62, 65, 69], bass: 43, sleigh: true },
      { melody: 76, beats: 0.5 },
      { melody: 77, beats: 1 },
      { melody: 79, beats: 1, chord: [58, 62, 64, 67], bass: 48, sleigh: true },
      { melody: 76, beats: 1 },

      { melody: 77, beats: 3, chord: [57, 60, 64, 65], bass: 41, sleigh: true },
      { melody: 0, beats: 1 },
    ],
  },
];

export class ChristmasSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private shuffleBag: number[] = [];
  private currentTrackIdx = -1;
  private activeSessionId = 0;
  private activeTimer: number | null = null;
  private activeTrackGain: GainNode | null = null;
  private lastCollideAt = 0;
  private onTrackChange?: (track: TrackMeta) => void;

  constructor(onTrackChange?: (track: TrackMeta) => void) {
    this.onTrackChange = onTrackChange;
    this.refillShuffleBag(-1);
    document.addEventListener('WeixinJSBridgeReady', () => {
      this.unlock();
    });
  }

  public getCurrentTrack(): TrackMeta {
    const idx = this.currentTrackIdx >= 0 ? this.currentTrackIdx : this.shuffleBag[0] ?? 0;
    const t = PLAYLIST[idx];
    return { id: t.id, title: t.title, subtitle: t.subtitle };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.04);
    }
    if (muted) {
      this.fadeOutActiveTrack(0.25);
    } else if (this.ctx) {
      this.startOrResumeBgm(0.65);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;
      this.masterGain.connect(this.ctx.destination);

      this.bgmBus = this.ctx.createGain();
      this.bgmBus.gain.value = 0.85;
      this.bgmBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;
      this.sfxBus.connect(this.masterGain);

      this.noiseBuffer = this.createSleighNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.muted && this.activeTimer === null) {
      this.startOrResumeBgm(0.95);
    }
  }

  /**
   * Smoothly crossfade to the next random Christmas track!
   */
  public nextRandomTrack(): TrackMeta {
    this.unlock();
    if (this.muted) {
      this.setMuted(false);
    }
    const nextIdx = this.popNextShuffleIndex();
    this.crossfadeToTrack(nextIdx, 0.75, 0.95);
    return this.getCurrentTrack();
  }

  private refillShuffleBag(avoidFirst: number): void {
    const indices = PLAYLIST.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    if (avoidFirst >= 0 && indices.length > 1 && indices[0] === avoidFirst) {
      [indices[0], indices[indices.length - 1]] = [indices[indices.length - 1], indices[0]];
    }
    this.shuffleBag = indices;
  }

  private popNextShuffleIndex(): number {
    if (this.shuffleBag.length === 0) {
      this.refillShuffleBag(this.currentTrackIdx);
    }
    return this.shuffleBag.shift() ?? 0;
  }

  private startOrResumeBgm(fadeInSec: number): void {
    if (this.muted || !this.ctx || !this.bgmBus) return;
    const idx = this.currentTrackIdx >= 0 ? this.currentTrackIdx : this.popNextShuffleIndex();
    this.crossfadeToTrack(idx, 0.5, fadeInSec);
  }

  private fadeOutActiveTrack(fadeOutSec: number): void {
    this.activeSessionId += 1;
    if (this.activeTimer !== null) {
      clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }

    const oldGain = this.activeTrackGain;
    this.activeTrackGain = null;
    if (oldGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeOutSec);
      } catch {
        // Ignore ramp edge errors
      }
      window.setTimeout(() => {
        try {
          oldGain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }, Math.ceil((fadeOutSec + 0.25) * 1000));
    }
  }

  private crossfadeToTrack(trackIdx: number, fadeOutSec: number, fadeInSec: number): void {
    if (!this.ctx || !this.bgmBus || this.muted) return;

    // Fade out outgoing track smoothly while incoming track fades in
    this.fadeOutActiveTrack(fadeOutSec);

    const sessionId = ++this.activeSessionId;
    this.currentTrackIdx = trackIdx;
    const song = PLAYLIST[trackIdx];
    this.onTrackChange?.({ id: song.id, title: song.title, subtitle: song.subtitle });

    const trackGain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    trackGain.gain.setValueAtTime(0.0001, now);
    trackGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
    trackGain.connect(this.bgmBus);
    this.activeTrackGain = trackGain;

    const beatMs = 60000 / song.bpm;
    let stepIdx = 0;

    const scheduleStep = () => {
      if (sessionId !== this.activeSessionId || this.muted || !this.ctx) return;

      if (stepIdx >= song.steps.length) {
        // Song finished -> smoothly crossfade into next random song!
        const nextIdx = this.popNextShuffleIndex();
        this.crossfadeToTrack(nextIdx, 0.9, 1.1);
        return;
      }

      const step = song.steps[stepIdx++];
      const durSec = (step.beats * beatMs) / 1000;

      if (this.ctx.state === 'running') {
        if (step.melody > 0) {
          this.playBgmVoice(trackGain, song.voice, midiToHz(step.melody), 0.068, durSec * 1.18);
        }
        if (step.chord) {
          const chordDur = Math.max(0.45, durSec * 1.85);
          step.chord.forEach((m, ci) => {
            const strumDelay = song.voice === 'harp' ? ci * 0.028 : ci * 0.01;
            this.playWarmChordTone(trackGain, midiToHz(m), 0.022, chordDur, strumDelay);
          });
        }
        if (step.bass) {
          this.playSoftBass(trackGain, midiToHz(step.bass), 0.048, Math.max(0.45, durSec * 1.7));
        }
        if (step.sleigh) {
          this.playSleighShaker(trackGain, song.voice === 'epiano' ? 0.014 : 0.018);
        }
      }

      this.activeTimer = window.setTimeout(scheduleStep, step.beats * beatMs);
    };

    // Slight breath before first note starts fading in
    this.activeTimer = window.setTimeout(scheduleStep, 120);
  }

  private createSleighNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    return buffer;
  }

  private playSleighShaker(dest: AudioNode, volume: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(6800, now);
    filter.Q.setValueAtTime(3.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + 0.08);
  }

  private playBgmVoice(
    dest: AudioNode,
    voice: SongChart['voice'],
    freq: number,
    volume: number,
    duration: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    if (voice === 'epiano') {
      osc.type = 'sine';
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 3, now);
      overGain.gain.setValueAtTime(volume * 0.14, now);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.22, duration * 0.4));
    } else if (voice === 'harp') {
      osc.type = 'triangle';
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);
      overGain.gain.setValueAtTime(volume * 0.24, now);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.65);
    } else if (voice === 'musicbox') {
      osc.type = 'sine';
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 4, now);
      overGain.gain.setValueAtTime(volume * 0.18, now);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.18, duration * 0.45));
    } else {
      // Warm shimmering celesta
      osc.type = 'sine';
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, now);
      overGain.gain.setValueAtTime(volume * 0.22, now);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);
    }

    osc.frequency.setValueAtTime(freq, now);
    const totalDur = Math.max(0.22, duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(dest);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + totalDur + 0.04);
    overtone.stop(now + totalDur + 0.04);
  }

  private playWarmChordTone(
    dest: AudioNode,
    freq: number,
    volume: number,
    duration: number,
    delaySec: number
  ): void {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private playSoftBass(dest: AudioNode, freq: number, volume: number, duration: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private playSfxBell(freq: number, volume: number, duration: number): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    this.playBgmVoice(this.sfxBus, 'celesta', freq, volume, duration);
  }

  public playDrop(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playCollide(speed: number): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastCollideAt < 75) return;
    this.lastCollideAt = nowMs;

    const now = this.ctx.currentTime;
    const vol = Math.min(0.12, Math.max(0.02, speed * 0.014));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160 + Math.min(180, speed * 22), now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.055);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playMerge(newTier: number, combo: number): void {
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, newTier + Math.min(3, combo - 1)));
    const freq = PENTATONIC_HZ[idx];
    this.playSfxBell(freq, 0.22, 0.42);
    setTimeout(() => {
      if (!this.muted) this.playSfxBell(freq * 1.5, 0.11, 0.35);
    }, 45);
  }

  public playMagnetCast(): void {
    const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.17, 0.48), i * 44);
    });
  }

  public playBlindBoxReveal(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.19, 0.62), i * 62);
    });
  }

  public playSleighJingle(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.ctx.state !== 'running') return;
    [0, 110, 220, 360].forEach((delay, idx) => {
      setTimeout(() => {
        if (!this.sfxBus || this.muted) return;
        this.playSleighShaker(this.sfxBus, 0.055);
        this.playSfxBell(idx % 2 === 0 ? 1567.98 : 1760, 0.08, 0.18);
      }, delay);
    });
  }

  public playBreezeChime(): void {
    const notes = [1046.5, 1174.66, 1318.51, 1567.98];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.09, 0.45), i * 95);
    });
  }

  public playFeverStart(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.15, 0.38), i * 48);
    });
  }

  public playShake(): void {
    const bells = [1046.5, 1318.5, 1568, 1760, 2093];
    bells.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.11, 0.22), i * 42);
    });
  }

  public playGrandTreeFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.22, 0.7), i * 75);
    });
  }

  public playGameOver(): void {
    const notes = [659.25, 587.33, 523.25, 392.0];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.16, 0.55), i * 160);
    });
  }
}
