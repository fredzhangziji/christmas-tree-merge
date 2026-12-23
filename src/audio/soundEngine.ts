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
  private longNoiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private backgroundPaused = false;
  private suspendTimer: number | null = null;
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
    const reviveOnGesture = () => {
      if (
        this.ctx &&
        !this.muted &&
        !document.hidden &&
        (this.backgroundPaused || (this.ctx.state !== 'running' && this.ctx.state !== 'closed'))
      ) {
        this.unlock();
      }
    };
    document.addEventListener('pointerdown', reviveOnGesture, { passive: true });
    document.addEventListener('touchstart', reviveOnGesture, { passive: true });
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
      const target = muted || this.backgroundPaused ? 0 : 0.78;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(target, now, 0.04);
    }
    if (muted) {
      this.fadeOutActiveTrack(0.25);
    } else if (this.ctx && !this.backgroundPaused) {
      this.startOrResumeBgm(0.65);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public pauseForBackground(): void {
    const wasBackgroundPaused = this.backgroundPaused;
    this.backgroundPaused = true;

    // Stop scheduling new BGM notes & fade out cleanly without changing `this.muted`
    if (!wasBackgroundPaused || this.activeTimer !== null || this.activeTrackGain !== null) {
      this.fadeOutActiveTrack(0.1);
    }

    if (!this.ctx) return;

    if (!wasBackgroundPaused && this.masterGain) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.08);
      } catch {
        // Ignore ramp edge errors
      }
    }

    if (this.ctx.state === 'running' && this.suspendTimer === null) {
      this.suspendTimer = window.setTimeout(() => {
        this.suspendTimer = null;
        if (this.backgroundPaused && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 100);
    }
  }

  public resumeFromBackground(): void {
    const wasBackgroundPaused = this.backgroundPaused;
    this.backgroundPaused = false;
    if (this.suspendTimer !== null) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }

    if (!this.ctx || this.muted) return;

    if (this.masterGain && (wasBackgroundPaused || this.masterGain.gain.value < 0.75)) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(0.78, now + 0.08);
      } catch {
        this.masterGain.gain.setTargetAtTime(0.78, now, 0.03);
      }
    }

    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx.resume().catch(() => {});
    }

    if (this.activeTimer === null) {
      this.startOrResumeBgm(0.55);
    }
  }

  public unlock(): void {
    const wasBackgroundPaused = this.backgroundPaused;
    this.backgroundPaused = false;
    if (this.suspendTimer !== null) {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }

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
      this.longNoiseBuffer = this.createLongNoiseBuffer(this.ctx);
    } else if (
      this.masterGain &&
      !this.muted &&
      (wasBackgroundPaused || this.masterGain.gain.value < 0.75)
    ) {
      const now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(0.78, now + 0.08);
      } catch {
        this.masterGain.gain.setTargetAtTime(0.78, now, 0.03);
      }
    }

    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.muted && this.activeTimer === null) {
      this.startOrResumeBgm(wasBackgroundPaused ? 0.55 : 0.95);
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
    if (this.muted || this.backgroundPaused || !this.ctx || !this.bgmBus) return;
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
    if (!this.ctx || !this.bgmBus || this.muted || this.backgroundPaused) return;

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
      if (sessionId !== this.activeSessionId || this.muted || this.backgroundPaused || !this.ctx) return;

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

  private createLongNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.9);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Safely ignore on unsupported environments (e.g. iOS Safari / WeChat WebView)
      }
    }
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
    duration: number,
    delaySec = 0
  ): void {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overGain = this.ctx.createGain();

    if (voice === 'epiano') {
      osc.type = 'sine';
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(Math.min(16000, freq * 3), start);
      overGain.gain.setValueAtTime(Math.max(0.0001, volume * 0.14), start);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.22, duration * 0.4));
    } else if (voice === 'harp') {
      osc.type = 'triangle';
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(Math.min(16000, freq * 2), start);
      overGain.gain.setValueAtTime(Math.max(0.0001, volume * 0.24), start);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.65);
    } else if (voice === 'musicbox') {
      osc.type = 'sine';
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(Math.min(16000, freq * 4), start);
      overGain.gain.setValueAtTime(Math.max(0.0001, volume * 0.18), start);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.18, duration * 0.45));
    } else {
      // Warm shimmering celesta
      osc.type = 'sine';
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(Math.min(16000, freq * 2), start);
      overGain.gain.setValueAtTime(Math.max(0.0001, volume * 0.22), start);
      overGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.55);
    }

    osc.frequency.setValueAtTime(freq, start);
    const totalDur = Math.max(0.22, duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + totalDur);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(dest);

    osc.start(start);
    overtone.start(start);
    osc.stop(start + totalDur + 0.04);
    overtone.stop(start + totalDur + 0.04);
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

  private playSfxVoice(
    voice: SongChart['voice'],
    freq: number,
    volume: number,
    duration: number,
    delaySec = 0
  ): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;
    this.playBgmVoice(this.sfxBus, voice, freq, volume, duration, delaySec);
  }

  private playSfxBell(freq: number, volume: number, duration: number, delaySec = 0): void {
    this.playSfxVoice('celesta', freq, volume, duration, delaySec);
  }

  public playDrop(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;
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

  public playCollide(speed: number, tierA?: number, tierB?: number): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastCollideAt < 75) return;
    this.lastCollideAt = nowMs;

    const now = this.ctx.currentTime;
    const clampedSpeed = Math.max(0, speed);
    const vol = Math.min(0.11, Math.max(0.018, clampedSpeed * 0.013));
    const jitter = 0.96 + Math.random() * 0.08;
    const dominantTier = Math.max(tierA ?? -1, tierB ?? -1);

    if (
      dominantTier === 0 ||
      dominantTier === 1 ||
      dominantTier === 2 ||
      dominantTier === 9 ||
      dominantTier === 10
    ) {
      // Glass / Metal: crisp delicate glass/bell clink (short high sine + subtle bell overtone)
      const isLargeCrystal = dominantTier >= 9;
      const baseFreq =
        (isLargeCrystal
          ? 1260 + Math.min(200, clampedSpeed * 20)
          : 1680 + Math.min(260, clampedSpeed * 26)) * jitter;
      const overtoneRatio = dominantTier === 0 ? 2.756 : 2.42;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.68, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      const over = this.ctx.createOscillator();
      const overGain = this.ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(Math.min(14000, baseFreq * overtoneRatio), now);

      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(vol * 0.24, now + 0.002);
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      over.connect(overGain);
      overGain.connect(this.sfxBus);

      osc.start(now);
      over.start(now);
      osc.stop(now + 0.11);
      over.stop(now + 0.068);
      return;
    }

    if (dominantTier === 3 || dominantTier === 4) {
      // Baked / Cookie: warm cozy crisp wooden/biscuit tap (mid-low triangle with warm fast decay)
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime((340 + Math.min(130, clampedSpeed * 15)) * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(160 * jitter, now + 0.036);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1350, now);
      filter.Q.setValueAtTime(1.1, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 0.95, now + 0.0025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.054);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.064);

      // Subtle crisp biscuit transient
      const crisp = this.ctx.createOscillator();
      const crispGain = this.ctx.createGain();
      crisp.type = 'sine';
      crisp.frequency.setValueAtTime(780 * jitter, now);
      crisp.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.018);

      crispGain.gain.setValueAtTime(0.0001, now);
      crispGain.gain.linearRampToValueAtTime(vol * 0.22, now + 0.002);
      crispGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

      crisp.connect(crispGain);
      crispGain.connect(this.sfxBus);
      crisp.start(now);
      crisp.stop(now + 0.03);
      return;
    }

    if (dominantTier >= 5 && dominantTier <= 8) {
      // Plush / Soft: soft velvety cushioned thump/poof (gentle low sine pitch drop)
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime((158 + Math.min(48, clampedSpeed * 6.5)) * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(64 * jitter, now + 0.085);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol * 1.05, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.098);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.11);

      if (this.longNoiseBuffer) {
        const poof = this.ctx.createBufferSource();
        poof.buffer = this.longNoiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(580, now);
        filter.Q.setValueAtTime(0.7, now);

        const poofGain = this.ctx.createGain();
        poofGain.gain.setValueAtTime(0.0001, now);
        poofGain.gain.linearRampToValueAtTime(vol * 0.15, now + 0.005);
        poofGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);

        poof.connect(filter);
        filter.connect(poofGain);
        poofGain.connect(this.sfxBus);
        poof.start(now);
        poof.stop(now + 0.072);
      }
      return;
    }

    // Fallback (undefined tier): soft warm tap
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime((175 + Math.min(165, clampedSpeed * 20)) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.055);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol * 0.88, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.064);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.074);
  }

  public playMerge(newTier: number, combo: number): void {
    // Keep subtle tactile feedback even when audio is muted
    if (combo >= 3) {
      this.vibrate([14, 28, 22]);
    } else if (newTier >= 5) {
      this.vibrate(22);
    } else {
      this.vibrate(10);
    }

    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;

    const safeCombo = Math.max(1, combo);
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, newTier + Math.min(3, safeCombo - 1)));
    const freq = PENTATONIC_HZ[idx];

    // Keep harmonic chord layers in a lush, sparkling celesta register
    let chordRoot = freq;
    while (chordRoot > 880) {
      chordRoot *= 0.5;
    }

    if (safeCombo === 1) {
      // Combo 1: bright sparkling celesta bell + soft 5th shimmer
      this.playSfxVoice('celesta', freq, 0.21, 0.44, 0);
      const fifthHz = freq * 1.4983 > 2650 ? freq * 0.7492 : freq * 1.4983;
      this.playSfxVoice('celesta', fifthHz, 0.11, 0.36, 0.045);
    } else if (safeCombo === 2) {
      // Combo 2: bright celesta bell + warm 2-note interval / bright triad shimmer
      this.playSfxVoice('celesta', freq, 0.21, 0.46, 0);
      this.playSfxVoice('celesta', chordRoot * Math.pow(2, 4 / 12), 0.115, 0.42, 0.038);
      this.playSfxVoice('celesta', chordRoot * Math.pow(2, 7 / 12), 0.12, 0.46, 0.076);
      this.playSfxVoice('musicbox', chordRoot * 2, 0.08, 0.4, 0.116);
    } else {
      // Combo 3+: lush ascending Christmas Major-9th chime flourish (lighting up tree rings!)
      this.playSfxVoice('celesta', freq, 0.2, 0.5, 0);
      const comboLift = Math.pow(2, Math.min(4, (safeCombo - 3) * 2) / 12);
      let flourishRoot = chordRoot * comboLift;
      while (flourishRoot > 880) {
        flourishRoot *= 0.5;
      }

      const maj9Semitones = [0, 4, 7, 11, 14, 19];
      maj9Semitones.forEach((semi, stepIdx) => {
        const noteHz = flourishRoot * Math.pow(2, semi / 12);
        const voice: SongChart['voice'] = stepIdx < 3 ? 'celesta' : 'musicbox';
        const stepVol = stepIdx === 5 ? 0.085 : 0.105 + Math.min(stepIdx, 3) * 0.008;
        const stepDur = 0.42 + stepIdx * 0.045;
        this.playSfxVoice(voice, noteHz, stepVol, stepDur, 0.032 + stepIdx * 0.038);
      });
    }

    // Extra warm festive harp/bell grace chord for Santa (8) and Snow Globe (9)
    if (newTier === 8 || newTier === 9) {
      let graceRoot = chordRoot * 0.5;
      while (graceRoot < 260) graceRoot *= 2;
      while (graceRoot > 460) graceRoot *= 0.5;

      const isSnowGlobe = newTier === 9;
      const graceSemitones = isSnowGlobe ? [0, 4, 7, 11, 14, 19, 24] : [0, 4, 7, 11, 14, 19];
      const haloVoice: SongChart['voice'] = isSnowGlobe ? 'musicbox' : 'celesta';
      const haloStartIdx = isSnowGlobe ? graceSemitones.length - 3 : graceSemitones.length - 2;

      graceSemitones.forEach((semi, i) => {
        const hz = graceRoot * Math.pow(2, semi / 12);
        const delay = 0.045 + i * 0.044;
        this.playSfxVoice('harp', hz, isSnowGlobe ? 0.105 : 0.11, isSnowGlobe ? 0.85 : 0.76, delay);
        if (i >= haloStartIdx) {
          this.playSfxVoice(haloVoice, hz, 0.075, isSnowGlobe ? 0.68 : 0.62, delay + 0.015);
        }
      });
    }
  }

  public playMagnetCast(): void {
    this.vibrate([12, 24, 14]);
    const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.17, 0.48), i * 44);
    });
  }

  public playMeteorWhoosh(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Soft dreamy airy rising-falling bandpass sweep
    if (this.longNoiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.longNoiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.4, now);
      filter.frequency.setValueAtTime(720, now);
      filter.frequency.exponentialRampToValueAtTime(3300, now + 0.28);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.78);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.052, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.85);
    }

    // 2. Silky crystalline sine glide arc
    const glide = this.ctx.createOscillator();
    const glideGain = this.ctx.createGain();
    glide.type = 'sine';
    glide.frequency.setValueAtTime(880, now);
    glide.frequency.exponentialRampToValueAtTime(1760, now + 0.26);
    glide.frequency.exponentialRampToValueAtTime(1174.66, now + 0.72);

    glideGain.gain.setValueAtTime(0.0001, now);
    glideGain.gain.linearRampToValueAtTime(0.04, now + 0.22);
    glideGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.76);

    glide.connect(glideGain);
    glideGain.connect(this.sfxBus);
    glide.start(now);
    glide.stop(now + 0.79);

    // 3. Rising-falling stardust music-box shimmer trail
    const stardust = [1046.5, 1318.51, 1567.98, 1975.53, 1760.0, 1318.51];
    stardust.forEach((hz, i) => {
      const vol = i === 3 ? 0.072 : 0.056;
      this.playSfxVoice('musicbox', hz, vol, 0.42, 0.04 + i * 0.072);
    });
  }

  public playDistantFirework(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;
    this.scheduleDistantFireworkBurst(0.06, 1.0);
    this.scheduleDistantFireworkBurst(0.52, 0.82);
    this.scheduleDistantFireworkBurst(1.02, 0.72);
  }

  private scheduleDistantFireworkBurst(startOffset: number, scale: number): void {
    if (!this.ctx || !this.sfxBus) return;
    const start = this.ctx.currentTime + startOffset;

    // 1. Soft warm muffled distant firework pop (low sine drop + snow-muffled lowpass bloom)
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118 + Math.random() * 18, start);
    thump.frequency.exponentialRampToValueAtTime(45, start + 0.2);

    thumpGain.gain.setValueAtTime(0.0001, start);
    thumpGain.gain.linearRampToValueAtTime(0.105 * scale, start + 0.014);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);

    thump.connect(thumpGain);
    thumpGain.connect(this.sfxBus);
    thump.start(start);
    thump.stop(start + 0.28);

    if (this.longNoiseBuffer) {
      const bloom = this.ctx.createBufferSource();
      bloom.buffer = this.longNoiseBuffer;

      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(460, start);
      lowpass.Q.setValueAtTime(0.7, start);

      const bloomGain = this.ctx.createGain();
      bloomGain.gain.setValueAtTime(0.0001, start);
      bloomGain.gain.linearRampToValueAtTime(0.052 * scale, start + 0.024);
      bloomGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

      bloom.connect(lowpass);
      lowpass.connect(bloomGain);
      bloomGain.connect(this.sfxBus);
      bloom.start(start);
      bloom.stop(start + 0.39);

      // 2a. Whisper-soft high airy sparkle shimmer tail
      const fizzStart = start + 0.1;
      const fizz = this.ctx.createBufferSource();
      fizz.buffer = this.longNoiseBuffer;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(5200, fizzStart);
      bandpass.Q.setValueAtTime(2.0, fizzStart);

      const fizzGain = this.ctx.createGain();
      fizzGain.gain.setValueAtTime(0.0001, fizzStart);
      fizzGain.gain.linearRampToValueAtTime(0.017 * scale, fizzStart + 0.05);
      fizzGain.gain.exponentialRampToValueAtTime(0.0001, fizzStart + 0.46);

      fizz.connect(bandpass);
      bandpass.connect(fizzGain);
      fizzGain.connect(this.sfxBus);
      fizz.start(fizzStart);
      fizz.stop(fizzStart + 0.49);
    }

    // 2b. Gentle high crystalline sparkle cascade
    const sparkles = [2093.0, 2349.32, 1760.0, 1567.98, 1318.51];
    sparkles.forEach((hz, i) => {
      const jitter = 0.985 + Math.random() * 0.03;
      const delay = startOffset + 0.11 + i * 0.072 + Math.random() * 0.02;
      this.playSfxVoice('musicbox', hz * jitter, 0.032 * scale, 0.28, delay);
    });
  }

  public playBlindBoxReveal(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((hz, i) => {
      setTimeout(() => this.playSfxBell(hz, 0.19, 0.62), i * 62);
    });
  }

  public playSleighJingle(): void {
    if (!this.ctx || !this.sfxBus || this.muted || this.backgroundPaused || this.ctx.state !== 'running') return;
    [0, 110, 220, 360].forEach((delay, idx) => {
      setTimeout(() => {
        if (!this.sfxBus || this.muted || this.backgroundPaused) return;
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
    this.vibrate([18, 28, 18, 28, 36]);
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
