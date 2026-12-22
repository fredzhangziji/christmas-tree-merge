// Pure Web Audio API Christmas Sound & Music Box Engine
// Zero external MP3 dependencies — instant load & reliable on WeChat iOS/Android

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

// Gentle Jingle Bells chorus + We Wish You a Merry Christmas phrase (MIDI note, beats)
const BGM_MELODY: Array<[number, number]> = [
  // Jingle Bells chorus (E5 E5 E5 | E5 E5 E5 | E5 G5 C5 D5 | E5)
  [76, 1], [76, 1], [76, 2],
  [76, 1], [76, 1], [76, 2],
  [76, 1], [79, 1], [72, 1.5], [74, 0.5],
  [76, 3], [0, 1],
  // F5 F5 F5 F5 | F5 E5 E5 E5 | E5 D5 D5 E5 | D5 G5
  [77, 1], [77, 1], [77, 1.5], [77, 0.5],
  [77, 1], [76, 1], [76, 1], [76, 1],
  [76, 1], [74, 1], [74, 1], [76, 1],
  [74, 2], [79, 2],
  // Second half ending on C5
  [76, 1], [76, 1], [76, 2],
  [76, 1], [76, 1], [76, 2],
  [76, 1], [79, 1], [72, 1.5], [74, 0.5],
  [76, 3], [0, 1],
  [77, 1], [77, 1], [77, 1.5], [77, 0.5],
  [77, 1], [76, 1], [76, 1], [76, 1],
  [79, 1], [79, 1], [77, 1], [74, 1],
  [72, 3], [0, 1],
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class ChristmasSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private melodyIndex = 0;
  private lastCollideAt = 0;

  constructor() {
    // Support WeChat iOS WebView audio unlock hook
    document.addEventListener('WeixinJSBridgeReady', () => {
      this.unlock();
    });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    if (muted) {
      this.stopBgm();
    } else if (this.ctx) {
      this.startBgm();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.muted) {
      this.startBgm();
    }
  }

  public startBgm(): void {
    if (this.muted || !this.ctx || this.bgmTimer !== null) return;

    const beatMs = 310;
    const scheduleNext = () => {
      if (this.muted || !this.ctx) {
        this.bgmTimer = null;
        return;
      }
      const [midi, beats] = BGM_MELODY[this.melodyIndex];
      this.melodyIndex = (this.melodyIndex + 1) % BGM_MELODY.length;

      if (midi > 0 && this.ctx.state === 'running') {
        this.playMusicBoxNote(midiToHz(midi), 0.06, beats * (beatMs / 1000) * 1.15);
        // Soft warm harmony an octave below on accented beats
        if (beats >= 2) {
          this.playMusicBoxNote(midiToHz(midi - 12), 0.03, beats * (beatMs / 1000));
        }
      }

      this.bgmTimer = window.setTimeout(scheduleNext, beats * beatMs);
    };

    this.bgmTimer = window.setTimeout(scheduleNext, 180);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playMusicBoxNote(freq: number, volume: number, duration: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(volume * 0.22, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.6);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.18, duration));

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + Math.max(0.22, duration + 0.05));
    overtone.stop(now + Math.max(0.22, duration + 0.05));
  }

  public playDrop(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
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
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playCollide(speed: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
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
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playMerge(newTier: number, combo: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, newTier + Math.min(3, combo - 1)));
    const freq = PENTATONIC_HZ[idx];
    this.playMusicBoxNote(freq, 0.22, 0.42);
    // Sparkle fifth shimmer for juicy Christmas bell feedback
    setTimeout(() => {
      if (!this.muted) {
        this.playMusicBoxNote(freq * 1.5, 0.11, 0.35);
      }
    }, 45);
  }

  public playShake(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const bells = [1046.5, 1318.5, 1568, 1760, 2093];
    bells.forEach((hz, i) => {
      setTimeout(() => {
        this.playMusicBoxNote(hz, 0.11, 0.22);
      }, i * 42);
    });
  }

  public playGrandTreeFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    notes.forEach((hz, i) => {
      setTimeout(() => {
        this.playMusicBoxNote(hz, 0.22, 0.7);
      }, i * 75);
    });
  }

  public playGameOver(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const notes = [659.25, 587.33, 523.25, 392.0];
    notes.forEach((hz, i) => {
      setTimeout(() => {
        this.playMusicBoxNote(hz, 0.16, 0.55);
      }, i * 160);
    });
  }
}
