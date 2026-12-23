import { TIERS } from '../config/tiers';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'flake';
  rotation: number;
  vRot: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  subText?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SnowPuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  kind: 'mist' | 'fleck';
  tone: 'white' | 'ice';
  baseAlpha: number;
  drag: number;
  gravity: number;
}

type MoodEmblem = 'heart' | 'sparkle' | 'blushStar' | 'bumpStar';

interface MoodPop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  size: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  kind: 'happy' | 'bump';
  emblem: MoodEmblem;
  drag: number;
  gravity: number;
}

interface ShootingStar {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  dir: 1 | -1;
  elapsed: number;
  duration: number;
  dustAccum: number;
  glintPhase: number;
}

interface BgStardustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  twinklePhase: number;
  color: string;
}

type FireworkPalette = 'champagne' | 'rose' | 'emerald';

interface DistantFireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  peakAlpha: number;
  twinklePhase: number;
  palette: FireworkPalette;
}

interface DistantFirework {
  targetX: number;
  targetY: number;
  startY: number;
  delay: number;
  riseElapsed: number;
  riseDuration: number;
  bloomed: boolean;
  bloomElapsed: number;
  bloomDuration: number;
  palette: FireworkPalette;
  secondaryPalette: FireworkPalette;
  sparks: DistantFireworkSpark[];
}

interface EffectsStampCache {
  mistWhite: HTMLCanvasElement;
  mistIce: HTMLCanvasElement;
  bokehChampagne: HTMLCanvasElement;
  bokehRose: HTMLCanvasElement;
  bokehEmerald: HTMLCanvasElement;
  glowGold: HTMLCanvasElement;
  glowRose: HTMLCanvasElement;
  glowEmerald: HTMLCanvasElement;
  glowWhite: HTMLCanvasElement;
  moodHeart: HTMLCanvasElement;
  moodSparkle: HTMLCanvasElement;
  moodBlushStar: HTMLCanvasElement;
  moodBumpStar: HTMLCanvasElement;
}

const FIREWORK_TAIL_COLORS: Record<FireworkPalette, string> = {
  champagne: 'rgba(255, 228, 152, 1)',
  rose: 'rgba(250, 178, 198, 1)',
  emerald: 'rgba(136, 234, 190, 1)',
};

const MAX_MOOD_POPS = 24;

const STARDUST_COLORS = ['#fff7d4', '#ffe38a', '#ffd36b'];

function evalQuadBezier(p0: number, c: number, p1: number, t: number): number {
  const inv = 1 - t;
  return inv * inv * p0 + 2 * inv * t * c + t * t * p1;
}

function createRadialGlowStamp(size: number, stops: ReadonlyArray<readonly [number, string]>): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

function createSoftSnowStamp(size: number, tint: string): HTMLCanvasElement {
  return createRadialGlowStamp(size, [
    [0, tint],
    [0.38, tint.replace(/[\d.]+\)$/, '0.78)')],
    [0.72, tint.replace(/[\d.]+\)$/, '0.22)')],
    [1, tint.replace(/[\d.]+\)$/, '0)')],
  ]);
}

function createGoldenStarSparkleStamp(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    g.translate(half, half);

    const halo = g.createRadialGradient(0, 0, 0, 0, 0, half * 0.85);
    halo.addColorStop(0, 'rgba(255, 250, 224, 0.92)');
    halo.addColorStop(0.32, 'rgba(255, 224, 134, 0.42)');
    halo.addColorStop(1, 'rgba(255, 210, 102, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, half * 0.85, 0, Math.PI * 2);
    g.fill();

    // Delicate 4-point warm champagne-gold star glint
    const outer = half * 0.9;
    const inner = half * 0.14;
    g.fillStyle = 'rgba(255, 252, 232, 0.95)';
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a1 = (i * Math.PI) / 2;
      const a2 = a1 + Math.PI / 4;
      const ox = Math.cos(a1) * outer;
      const oy = Math.sin(a1) * outer;
      const ix = Math.cos(a2) * inner;
      const iy = Math.sin(a2) * inner;
      if (i === 0) g.moveTo(ox, oy);
      else g.lineTo(ox, oy);
      g.lineTo(ix, iy);
    }
    g.closePath();
    g.fill();
  }
  return c;
}

function createCrystalSnowflakeStamp(
  size: number,
  variant: 'ice' | 'gold' | 'rose' = 'ice'
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const arm = half * 0.78;
    g.translate(half, half);

    const glow = g.createRadialGradient(0, 0, 0, 0, 0, half);
    if (variant === 'gold') {
      glow.addColorStop(0, 'rgba(255, 246, 206, 0.58)');
      glow.addColorStop(0.62, 'rgba(255, 216, 122, 0.22)');
      glow.addColorStop(1, 'rgba(255, 202, 92, 0)');
    } else if (variant === 'rose') {
      glow.addColorStop(0, 'rgba(255, 236, 242, 0.56)');
      glow.addColorStop(0.62, 'rgba(248, 174, 194, 0.2)');
      glow.addColorStop(1, 'rgba(238, 146, 174, 0)');
    } else {
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
      glow.addColorStop(0.65, 'rgba(215, 240, 255, 0.14)');
      glow.addColorStop(1, 'rgba(215, 240, 255, 0)');
    }
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, half, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle =
      variant === 'gold'
        ? 'rgba(255, 244, 204, 0.95)'
        : variant === 'rose'
          ? 'rgba(255, 230, 238, 0.94)'
          : 'rgba(246, 252, 255, 0.94)';
    g.lineWidth = Math.max(1.2, size * 0.045);
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -arm);
      g.moveTo(0, -arm * 0.45);
      g.lineTo(-arm * 0.24, -arm * 0.64);
      g.moveTo(0, -arm * 0.45);
      g.lineTo(arm * 0.24, -arm * 0.64);

      g.moveTo(0, -arm * 0.72);
      g.lineTo(-arm * 0.16, -arm * 0.86);
      g.moveTo(0, -arm * 0.72);
      g.lineTo(arm * 0.16, -arm * 0.86);
      g.stroke();
      g.restore();
    }
  }
  return c;
}

function createMoodHeartStamp(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const s = size / 48;
    g.translate(half, half);
    g.scale(s, s);

    const aura = g.createRadialGradient(0, 0, 2, 0, 0, 23);
    aura.addColorStop(0, 'rgba(255, 134, 168, 0.36)');
    aura.addColorStop(0.65, 'rgba(255, 114, 152, 0.12)');
    aura.addColorStop(1, 'rgba(255, 114, 152, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, 0, 23, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.moveTo(0, 12.5);
    g.bezierCurveTo(-2.5, 10.5, -14.5, 3.5, -14.5, -4.5);
    g.bezierCurveTo(-14.5, -11.5, -8.5, -14.5, -3.8, -11.5);
    g.bezierCurveTo(-1.5, -10, -0.5, -8, 0, -6.8);
    g.bezierCurveTo(0.5, -8, 1.5, -10, 3.8, -11.5);
    g.bezierCurveTo(8.5, -14.5, 14.5, -11.5, 14.5, -4.5);
    g.bezierCurveTo(14.5, 3.5, 2.5, 10.5, 0, 12.5);
    g.closePath();

    const fillGrad = g.createRadialGradient(-4, -5, 1.5, 0, 1, 16);
    fillGrad.addColorStop(0, '#ffd0de');
    fillGrad.addColorStop(0.42, '#ff6d8f');
    fillGrad.addColorStop(1, '#e13a64');
    g.fillStyle = fillGrad;
    g.fill();

    g.lineWidth = 2.3;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(138, 24, 58, 0.86)';
    g.stroke();

    // Cute glossy highlight on upper-left lobe
    g.save();
    g.translate(-6.6, -5.5);
    g.rotate(-0.55);
    g.fillStyle = 'rgba(255, 250, 252, 0.88)';
    g.beginPath();
    g.ellipse(0, 0, 3.3, 1.7, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.fillStyle = 'rgba(255, 250, 252, 0.82)';
    g.beginPath();
    g.arc(-9.6, -1.6, 1.15, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function createMoodSparkleStamp(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const s = size / 48;
    g.translate(half, half);
    g.scale(s, s);

    const aura = g.createRadialGradient(0, 0, 2, 0, 0, 22);
    aura.addColorStop(0, 'rgba(255, 234, 140, 0.44)');
    aura.addColorStop(0.62, 'rgba(255, 206, 94, 0.14)');
    aura.addColorStop(1, 'rgba(255, 206, 94, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.moveTo(0, -15);
    g.quadraticCurveTo(3.4, -3.4, 15, 0);
    g.quadraticCurveTo(3.4, 3.4, 0, 15);
    g.quadraticCurveTo(-3.4, 3.4, -15, 0);
    g.quadraticCurveTo(-3.4, -3.4, 0, -15);
    g.closePath();

    const fillGrad = g.createRadialGradient(0, 0, 1, 0, 0, 15);
    fillGrad.addColorStop(0, '#fffef2');
    fillGrad.addColorStop(0.45, '#ffe573');
    fillGrad.addColorStop(1, '#f2ac24');
    g.fillStyle = fillGrad;
    g.fill();

    g.lineWidth = 2.0;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(168, 92, 10, 0.84)';
    g.stroke();

    g.fillStyle = 'rgba(255, 255, 250, 0.94)';
    g.beginPath();
    g.arc(0, 0, 2.8, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function createMoodBlushStarStamp(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const s = size / 48;
    g.translate(half, half);
    g.scale(s, s);

    const aura = g.createRadialGradient(0, 0, 2, 0, 0, 21);
    aura.addColorStop(0, 'rgba(255, 178, 204, 0.36)');
    aura.addColorStop(0.65, 'rgba(255, 146, 180, 0.11)');
    aura.addColorStop(1, 'rgba(255, 146, 180, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, 0, 21, 0, Math.PI * 2);
    g.fill();

    const outer = 13.5;
    const inner = 6.8;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      const ox = Math.cos(a1) * outer;
      const oy = Math.sin(a1) * outer;
      const ix = Math.cos(a2) * inner;
      const iy = Math.sin(a2) * inner;
      if (i === 0) g.moveTo(ox, oy);
      else g.lineTo(ox, oy);
      g.lineTo(ix, iy);
    }
    g.closePath();

    const fillGrad = g.createRadialGradient(-2, -2.5, 1, 0, 0, 14);
    fillGrad.addColorStop(0, '#fff5f8');
    fillGrad.addColorStop(0.48, '#ffa8c2');
    fillGrad.addColorStop(1, '#ef6a93');
    g.fillStyle = fillGrad;
    g.fill();

    g.lineWidth = 2.0;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(156, 44, 82, 0.82)';
    g.stroke();

    g.fillStyle = 'rgba(255, 252, 254, 0.9)';
    g.beginPath();
    g.arc(-2.2, -2.5, 1.8, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function createMoodBumpStarStamp(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const s = size / 48;
    g.translate(half, half);
    g.scale(s, s);

    const aura = g.createRadialGradient(0, 0, 2, 0, 0, 22);
    aura.addColorStop(0, 'rgba(255, 218, 92, 0.4)');
    aura.addColorStop(0.65, 'rgba(255, 184, 52, 0.13)');
    aura.addColorStop(1, 'rgba(255, 184, 52, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.fill();

    const outer = 15;
    const inner = 6.4;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      const ox = Math.cos(a1) * outer;
      const oy = Math.sin(a1) * outer;
      const ix = Math.cos(a2) * inner;
      const iy = Math.sin(a2) * inner;
      if (i === 0) g.moveTo(ox, oy);
      else g.lineTo(ox, oy);
      g.lineTo(ix, iy);
    }
    g.closePath();

    const fillGrad = g.createRadialGradient(-2, -2, 1, 0, 0, 15);
    fillGrad.addColorStop(0, '#fffee4');
    fillGrad.addColorStop(0.45, '#ffe14a');
    fillGrad.addColorStop(1, '#f49918');
    g.fillStyle = fillGrad;
    g.fill();

    g.lineWidth = 2.5;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(142, 64, 8, 0.9)';
    g.stroke();

    g.fillStyle = 'rgba(255, 255, 248, 0.94)';
    g.beginPath();
    g.arc(-1.5, -1.8, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

export class EffectsManager {
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private rings: Shockwave[] = [];
  private snowPuffs: SnowPuffParticle[] = [];
  private moodPops: MoodPop[] = [];
  private shootingStars: ShootingStar[] = [];
  private bgStardust: BgStardustMote[] = [];
  private fireworks: DistantFirework[] = [];
  private stamps: EffectsStampCache | null = null;
  public shakeTime = 0;
  public shakeIntensity = 0;

  constructor() {
    // Pre-render all reusable offscreen glow/mist/mood stamps once at startup
    this.getStamps();
  }

  private getStamps(): EffectsStampCache | null {
    if (this.stamps) return this.stamps;
    if (typeof document === 'undefined') return null;

    this.stamps = {
      mistWhite: createRadialGlowStamp(48, [
        [0, 'rgba(255, 255, 255, 0.98)'],
        [0.42, 'rgba(242, 250, 255, 0.72)'],
        [0.74, 'rgba(220, 242, 255, 0.24)'],
        [1, 'rgba(220, 242, 255, 0)'],
      ]),
      mistIce: createRadialGlowStamp(48, [
        [0, 'rgba(228, 247, 255, 0.96)'],
        [0.42, 'rgba(180, 228, 255, 0.68)'],
        [0.74, 'rgba(146, 210, 252, 0.22)'],
        [1, 'rgba(146, 210, 252, 0)'],
      ]),
      bokehChampagne: createRadialGlowStamp(36, [
        [0, 'rgba(255, 249, 224, 0.95)'],
        [0.34, 'rgba(255, 224, 142, 0.62)'],
        [0.68, 'rgba(245, 196, 98, 0.2)'],
        [1, 'rgba(245, 196, 98, 0)'],
      ]),
      bokehRose: createRadialGlowStamp(36, [
        [0, 'rgba(255, 240, 245, 0.94)'],
        [0.34, 'rgba(248, 174, 196, 0.6)'],
        [0.68, 'rgba(235, 142, 170, 0.18)'],
        [1, 'rgba(235, 142, 170, 0)'],
      ]),
      bokehEmerald: createRadialGlowStamp(36, [
        [0, 'rgba(236, 255, 246, 0.94)'],
        [0.34, 'rgba(122, 228, 182, 0.58)'],
        [0.68, 'rgba(78, 202, 152, 0.18)'],
        [1, 'rgba(78, 202, 152, 0)'],
      ]),
      glowGold: createRadialGlowStamp(64, [
        [0, 'rgba(255, 250, 224, 0.96)'],
        [0.38, 'rgba(255, 220, 122, 0.54)'],
        [0.72, 'rgba(248, 204, 108, 0.16)'],
        [1, 'rgba(248, 204, 108, 0)'],
      ]),
      glowRose: createRadialGlowStamp(64, [
        [0, 'rgba(255, 236, 242, 0.94)'],
        [0.42, 'rgba(252, 182, 202, 0.5)'],
        [0.74, 'rgba(238, 146, 174, 0.15)'],
        [1, 'rgba(238, 146, 174, 0)'],
      ]),
      glowEmerald: createRadialGlowStamp(64, [
        [0, 'rgba(232, 255, 244, 0.94)'],
        [0.42, 'rgba(136, 236, 192, 0.48)'],
        [0.74, 'rgba(84, 206, 156, 0.15)'],
        [1, 'rgba(84, 206, 156, 0)'],
      ]),
      glowWhite: createRadialGlowStamp(64, [
        [0, 'rgba(255, 255, 255, 0.96)'],
        [0.4, 'rgba(244, 250, 255, 0.52)'],
        [0.74, 'rgba(226, 242, 255, 0.14)'],
        [1, 'rgba(226, 242, 255, 0)'],
      ]),
      moodHeart: createMoodHeartStamp(48),
      moodSparkle: createMoodSparkleStamp(48),
      moodBlushStar: createMoodBlushStarStamp(48),
      moodBumpStar: createMoodBumpStarStamp(48),
    };
    return this.stamps;
  }

  spawnMergeBurst(x: number, y: number, tier: number, points: number, combo: number): void {
    const cfg = TIERS[tier];
    const isGrand = tier >= 10;
    const count = isGrand ? 56 : Math.min(28, 10 + tier * 2);

    const palette = [cfg.primaryColor, cfg.accentColor, '#ffe484', '#ffffff'];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (isGrand ? 110 : 55) + Math.random() * (isGrand ? 180 : 105);
      const maxLife = (isGrand ? 1.15 : 0.55) + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isGrand ? 40 : 16),
        size: (isGrand ? 5.5 : 3) + Math.random() * 4.5,
        color: palette[i % palette.length],
        alpha: 1,
        life: maxLife,
        maxLife,
        shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'flake' : 'circle',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 6,
      });
    }

    this.rings.push({
      x,
      y,
      radius: cfg.radius * 0.45,
      maxRadius: cfg.radius * (isGrand ? 2.1 : 1.55),
      color: cfg.glowColor,
      life: isGrand ? 0.65 : 0.38,
      maxLife: isGrand ? 0.65 : 0.38,
    });

    if (points > 0) {
      this.texts.push({
        x,
        y: y - cfg.radius * 0.35,
        text: `+${points}`,
        subText: combo >= 2 ? `COMBO x${combo}!` : tier >= 7 ? cfg.name : undefined,
        color: isGrand || combo >= 2 ? '#ffe570' : '#fff7e0',
        life: isGrand ? 1.4 : 0.9,
        maxLife: isGrand ? 1.4 : 0.9,
        scale: isGrand ? 1.35 : combo >= 2 ? 1.15 : 1,
      });
    }

    if (tier >= 5 || combo >= 3) {
      this.triggerShake(isGrand ? 0.42 : 0.16, isGrand ? 8 : Math.min(5, 2 + tier * 0.3));
    }
  }

  spawnGrandCelebration(boardWidth: number, boardHeight: number): void {
    const colors = ['#ffe56b', '#ff5967', '#5ce1a6', '#8cd8ff', '#ffffff'];
    for (let i = 0; i < 72; i++) {
      const x = Math.random() * boardWidth;
      const y = boardHeight * (0.1 + Math.random() * 0.4);
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      const maxLife = 1.4 + Math.random() * 0.9;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        alpha: 1,
        life: maxLife,
        maxLife,
        shape: i % 2 === 0 ? 'star' : 'flake',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 5,
      });
    }
  }

  public spawnMoodPop(x: number, y: number, kind: 'happy' | 'bump', radius: number): void {
    const clampedR = Math.max(15, Math.min(100, radius));
    const rScale = Math.max(0.9, Math.min(1.32, 0.78 + clampedR / 118));

    if (kind === 'happy') {
      const baseY = y - clampedR * 0.65;
      const side = Math.random() < 0.5 ? -1 : 1;
      const lateralReach = Math.max(8, clampedR * 0.34);

      // Hero rosy-coral heart emblem drifting gently upward
      this.moodPops.push({
        x: x + side * Math.max(4, clampedR * 0.14),
        y: baseY,
        vx: side * (8 + Math.random() * 10),
        vy: -(34 + Math.random() * 10),
        swayAmp: 6 + Math.random() * 4,
        swayFreq: 5.2 + Math.random() * 1.4,
        swayPhase: Math.random() * Math.PI * 2,
        size: (16 + Math.random() * 2.5) * rScale,
        rotation: side * (0.06 + Math.random() * 0.12),
        vRot: side * 0.32,
        life: 0.85,
        maxLife: 0.85,
        kind: 'happy',
        emblem: 'heart',
        drag: 1.65,
        gravity: -4,
      });

      // Companion warm golden sparkle
      this.moodPops.push({
        x: x - side * lateralReach,
        y: baseY + 3 + Math.random() * 4,
        vx: -side * (12 + Math.random() * 11),
        vy: -(38 + Math.random() * 12),
        swayAmp: 4.5 + Math.random() * 3.5,
        swayFreq: 6.0 + Math.random() * 1.5,
        swayPhase: Math.random() * Math.PI * 2,
        size: (13 + Math.random() * 2) * rScale,
        rotation: (Math.random() - 0.5) * 0.4,
        vRot: -side * 1.4,
        life: 0.82,
        maxLife: 0.82,
        kind: 'happy',
        emblem: 'sparkle',
        drag: 1.8,
        gravity: -2,
      });

      // Third tiny blush star for medium/larger ornaments (or playful 60% sprinkle on small ones)
      if (clampedR >= 24 || Math.random() < 0.6) {
        this.moodPops.push({
          x: x + side * (lateralReach * 1.05),
          y: baseY + 5 + Math.random() * 4,
          vx: side * (16 + Math.random() * 10),
          vy: -(28 + Math.random() * 10),
          swayAmp: 4 + Math.random() * 3,
          swayFreq: 5.8 + Math.random() * 1.4,
          swayPhase: Math.random() * Math.PI * 2,
          size: (10.5 + Math.random() * 2) * rScale,
          rotation: Math.random() * Math.PI * 2,
          vRot: side * 1.8,
          life: 0.78,
          maxLife: 0.78,
          kind: 'happy',
          emblem: 'blushStar',
          drag: 1.9,
          gravity: 0,
        });
      }
    } else {
      // 'bump': 2 crisp golden cartoon impact stars popping out cleanly near top
      const baseY = y - clampedR * 0.55;
      const spreadX = Math.max(6, clampedR * 0.24);
      const leadSide = Math.random() < 0.5 ? -1 : 1;

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? leadSide : -leadSide;
        const maxLife = i === 0 ? 0.45 : 0.42;
        this.moodPops.push({
          x: x + side * spreadX,
          y: baseY + (i === 0 ? -1 : 2.5),
          vx: side * (36 + Math.random() * 22),
          vy: -(42 + Math.random() * 20),
          swayAmp: 0,
          swayFreq: 0,
          swayPhase: 0,
          size: (i === 0 ? 14.5 : 11.2) * rScale,
          rotation: Math.random() * Math.PI * 2,
          vRot: side * (4.8 + Math.random() * 3.2),
          life: maxLife,
          maxLife,
          kind: 'bump',
          emblem: 'bumpStar',
          drag: 4.3,
          gravity: 78,
        });
      }
    }

    if (this.moodPops.length > MAX_MOOD_POPS) {
      this.moodPops.splice(0, this.moodPops.length - MAX_MOOD_POPS);
    }
  }

  public spawnSnowPuff(x: number, y: number, radius: number): void {
    const clampedRadius = Math.max(15, Math.min(100, radius));
    const norm = (clampedRadius - 15) / 85;
    const scale = 0.8 + norm * 0.68;
    const spreadBase = Math.max(13, clampedRadius * 0.48);
    const mistCount = Math.max(6, Math.min(9, Math.round(6 + norm * 3)));
    const fleckCount = Math.max(7, Math.min(11, Math.round(7 + norm * 4)));

    for (let i = 0; i < mistCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spreadX = side * spreadBase * (0.28 + Math.random() * 0.72);
      const startSize = (8.8 + Math.random() * 4.8) * scale;
      const maxLife = 0.48 + Math.random() * 0.24;
      this.snowPuffs.push({
        x: x + spreadX,
        y: y - 2 - Math.random() * 5.5,
        vx: side * (26 + Math.random() * 38) * scale,
        vy: -(22 + Math.random() * 26) * scale,
        size: startSize,
        endSize: startSize * (1.52 + Math.random() * 0.42),
        life: maxLife,
        maxLife,
        kind: 'mist',
        tone: i % 2 === 0 ? 'white' : 'ice',
        baseAlpha: 0.64 + Math.random() * 0.22,
        drag: 3.6,
        gravity: 12,
      });
    }

    for (let i = 0; i < fleckCount; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const spreadX = side * spreadBase * (0.2 + Math.random() * 0.8);
      const startSize = (1.65 + Math.random() * 1.9) * Math.min(1.25, 0.86 + norm * 0.4);
      const maxLife = 0.44 + Math.random() * 0.24;
      const burstScale = Math.max(0.86, scale);
      this.snowPuffs.push({
        x: x + spreadX,
        y: y - 1.5 - Math.random() * 5,
        vx: side * (32 + Math.random() * 50) * burstScale,
        vy: -(46 + Math.random() * 50) * burstScale,
        size: startSize,
        endSize: startSize * 0.62,
        life: maxLife,
        maxLife,
        kind: 'fleck',
        tone: i % 3 === 0 ? 'ice' : 'white',
        baseAlpha: 0.84 + Math.random() * 0.16,
        drag: 1.75,
        gravity: 170,
      });
    }

    if (this.snowPuffs.length > 96) {
      this.snowPuffs.splice(0, this.snowPuffs.length - 96);
    }
  }

  public spawnShootingStar(boardWidth: number): void {
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const x0 = dir === 1 ? -14 : boardWidth + 14;
    const x1 = dir === 1 ? boardWidth + 18 : -18;
    const y0 = 50 + Math.random() * 34;
    const y1 = Math.min(134, y0 + 28 + Math.random() * 24);
    const cx = boardWidth * (0.44 + Math.random() * 0.12);
    const cy = Math.max(45, (y0 + y1) * 0.5 - (12 + Math.random() * 10));

    this.shootingStars.push({
      x0,
      y0,
      cx,
      cy,
      x1,
      y1,
      dir,
      elapsed: 0,
      duration: 1.05 + Math.random() * 0.14,
      dustAccum: 0,
      glintPhase: Math.random() * Math.PI * 2,
    });

    if (this.shootingStars.length > 4) {
      this.shootingStars.shift();
    }
  }

  public spawnDistantFireworks(boardWidth: number, boardHeight: number): void {
    const minY = Math.min(95, boardHeight * 0.2);
    const maxY = Math.min(230, Math.max(minY + 40, boardHeight * 0.48));
    const spanY = maxY - minY;
    const mirror = Math.random() < 0.5;

    const specs: ReadonlyArray<{
      xNorm: number;
      yNorm: number;
      delay: number;
      palette: FireworkPalette;
      secondary: FireworkPalette;
    }> = [
      { xNorm: 0.24, yNorm: 0.22, delay: 0.06, palette: 'champagne', secondary: 'champagne' },
      { xNorm: 0.76, yNorm: 0.12, delay: 0.74, palette: 'rose', secondary: 'champagne' },
      { xNorm: 0.35, yNorm: 0.72, delay: 1.46, palette: 'emerald', secondary: 'champagne' },
      { xNorm: 0.65, yNorm: 0.48, delay: 2.16, palette: 'champagne', secondary: 'rose' },
    ];

    for (const spec of specs) {
      const baseNormX = mirror ? 1 - spec.xNorm : spec.xNorm;
      const jitterX = (Math.random() - 0.5) * 0.08 * boardWidth;
      const targetX = Math.max(
        boardWidth * 0.16,
        Math.min(boardWidth * 0.84, baseNormX * boardWidth + jitterX)
      );
      const jitterY = (Math.random() - 0.5) * 18;
      const targetY = Math.max(minY, Math.min(maxY, minY + spec.yNorm * spanY + jitterY));

      this.fireworks.push({
        targetX,
        targetY,
        startY: targetY + 34 + Math.random() * 12,
        delay: Math.max(0, spec.delay + (Math.random() - 0.5) * 0.1),
        riseElapsed: 0,
        riseDuration: 0.26,
        bloomed: false,
        bloomElapsed: 0,
        bloomDuration: 1.55 + Math.random() * 0.2,
        palette: spec.palette,
        secondaryPalette: spec.secondary,
        sparks: [],
      });
    }

    if (this.fireworks.length > 12) {
      this.fireworks.splice(0, this.fireworks.length - 12);
    }
  }

  private bloomFirework(fw: DistantFirework): void {
    fw.bloomed = true;

    const outerCount = 16;
    for (let i = 0; i < outerCount; i++) {
      const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.24;
      const speed = 44 + Math.random() * 30;
      const maxLife = 1.15 + Math.random() * 0.45;
      fw.sparks.push({
        x: fw.targetX,
        y: fw.targetY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 7.5 + Math.random() * 4.5,
        life: maxLife,
        maxLife,
        peakAlpha: 0.5 + Math.random() * 0.24,
        twinklePhase: Math.random() * Math.PI * 2,
        palette: fw.palette,
      });
    }

    const innerCount = 7;
    for (let i = 0; i < innerCount; i++) {
      const angle = (Math.PI * 2 * i) / innerCount + Math.random() * 0.4;
      const speed = 18 + Math.random() * 18;
      const maxLife = 0.95 + Math.random() * 0.38;
      fw.sparks.push({
        x: fw.targetX,
        y: fw.targetY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 5.5 + Math.random() * 3,
        life: maxLife,
        maxLife,
        peakAlpha: 0.45 + Math.random() * 0.18,
        twinklePhase: Math.random() * Math.PI * 2,
        palette: fw.secondaryPalette,
      });
    }
  }

  triggerShake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  update(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      p.vx *= 0.98;
      p.rotation += p.vRot * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.snowPuffs.length - 1; i >= 0; i--) {
      const puff = this.snowPuffs[i];
      puff.life -= dt;
      if (puff.life <= 0) {
        this.snowPuffs.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-puff.drag * dt);
      puff.vx *= damp;
      puff.vy = puff.vy * damp + puff.gravity * dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
    }

    for (let i = this.moodPops.length - 1; i >= 0; i--) {
      const pop = this.moodPops[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.moodPops.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-pop.drag * dt);
      pop.vx *= damp;
      pop.vy = pop.vy * damp + pop.gravity * dt;
      pop.x += pop.vx * dt;
      pop.y += pop.vy * dt;
      pop.rotation += pop.vRot * dt;
      if (pop.swayFreq !== 0) {
        pop.swayPhase += dt * pop.swayFreq;
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.life -= dt;
      if (ring.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const progress = 1 - ring.life / ring.maxLife;
      ring.radius = ring.maxRadius * (0.35 + 0.65 * (1 - Math.pow(1 - progress, 3)));
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y -= 34 * dt;
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const star = this.shootingStars[i];
      star.elapsed += dt;
      star.glintPhase += dt * 11;
      if (star.elapsed >= star.duration) {
        this.shootingStars.splice(i, 1);
        continue;
      }

      const raw = star.elapsed / star.duration;
      if (raw < 0.88) {
        star.dustAccum += dt;
        const headU = 1 - Math.pow(1 - raw, 1.45);
        const hx = evalQuadBezier(star.x0, star.cx, star.x1, headU);
        const hy = evalQuadBezier(star.y0, star.cy, star.y1, headU);
        while (star.dustAccum >= 0.03) {
          star.dustAccum -= 0.03;
          const maxLife = 0.55 + Math.random() * 0.55;
          this.bgStardust.push({
            x: hx + (Math.random() - 0.5) * 6,
            y: hy + (Math.random() - 0.5) * 5,
            vx: star.dir * (6 + Math.random() * 14) + (Math.random() - 0.5) * 8,
            vy: 6 + Math.random() * 11,
            size: 0.85 + Math.random() * 1.35,
            life: maxLife,
            maxLife,
            twinklePhase: Math.random() * Math.PI * 2,
            color: STARDUST_COLORS[Math.floor(Math.random() * STARDUST_COLORS.length)],
          });
        }
      }
    }

    if (this.bgStardust.length > 90) {
      this.bgStardust.splice(0, this.bgStardust.length - 90);
    }

    for (let i = this.bgStardust.length - 1; i >= 0; i--) {
      const dust = this.bgStardust[i];
      dust.life -= dt;
      if (dust.life <= 0) {
        this.bgStardust.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-1.5 * dt);
      dust.vx *= damp;
      dust.x += dust.vx * dt;
      dust.y += dust.vy * dt;
      dust.twinklePhase += dt * 7.5;
    }

    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      if (fw.delay > 0) {
        fw.delay -= dt;
        continue;
      }

      if (!fw.bloomed) {
        fw.riseElapsed += dt;
        if (fw.riseElapsed >= fw.riseDuration) {
          this.bloomFirework(fw);
        }
        continue;
      }

      fw.bloomElapsed += dt;
      const drag = Math.exp(-2.35 * dt);
      for (let j = fw.sparks.length - 1; j >= 0; j--) {
        const s = fw.sparks[j];
        s.life -= dt;
        if (s.life <= 0) {
          fw.sparks.splice(j, 1);
          continue;
        }
        s.vx *= drag;
        s.vy = s.vy * drag + 19 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.twinklePhase += dt * 7.2;
      }

      if (fw.bloomElapsed >= fw.bloomDuration && fw.sparks.length === 0) {
        this.fireworks.splice(i, 1);
      }
    }
  }

  public renderBackground(ctx: CanvasRenderingContext2D): void {
    if (
      this.fireworks.length === 0 &&
      this.bgStardust.length === 0 &&
      this.shootingStars.length === 0
    ) {
      return;
    }

    const stamps = this.getStamps();
    ctx.save();

    // 1. Distant soft-bokeh celebratory fireworks
    for (const fw of this.fireworks) {
      if (fw.delay > 0) continue;

      const tailColor = FIREWORK_TAIL_COLORS[fw.palette];

      if (!fw.bloomed) {
        const p = Math.min(1, fw.riseElapsed / fw.riseDuration);
        const eased = 1 - Math.pow(1 - p, 2);
        const curY = fw.startY + (fw.targetY - fw.startY) * eased;
        const tailY = Math.min(fw.startY, curY + 18 * (1 - p * 0.35));
        const riseAlpha = Math.sin(p * Math.PI) * 0.44;

        ctx.globalAlpha = Math.max(0, riseAlpha);
        ctx.strokeStyle = tailColor;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fw.targetX, tailY);
        ctx.lineTo(fw.targetX, curY);
        ctx.stroke();

        const bokeh = this.getFireworkStamp(stamps, fw.palette);
        if (bokeh) {
          ctx.drawImage(bokeh, fw.targetX - 5, curY - 5, 10, 10);
        }
        continue;
      }

      // Soft dreamy night-sky atmospheric halo behind the bloom (cached offscreen stamp)
      const bloomT = Math.min(1, fw.bloomElapsed / fw.bloomDuration);
      if (bloomT < 0.85 && stamps) {
        const haloEnv =
          bloomT < 0.14
            ? bloomT / 0.14
            : Math.max(0, 1 - (bloomT - 0.14) / 0.71);
        const haloR = 16 + 52 * (1 - Math.pow(1 - bloomT, 2.2));
        const haloStamp = this.getFireworkHaloStamp(stamps, fw.palette);
        ctx.globalAlpha = haloEnv * 0.28;
        ctx.drawImage(
          haloStamp,
          fw.targetX - haloR,
          fw.targetY - haloR,
          haloR * 2,
          haloR * 2
        );
      }

      // Soft-focus bokeh sparks + delicate whisper trails
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      for (const s of fw.sparks) {
        const progress = 1 - s.life / s.maxLife;
        const fadeIn = Math.min(1, progress / 0.1);
        const fadeOut = progress < 0.4 ? 1 : Math.pow(Math.max(0, 1 - (progress - 0.4) / 0.6), 1.35);
        const twinkle = 0.82 + 0.18 * Math.sin(s.twinklePhase);
        const alpha = Math.min(0.75, s.peakAlpha * fadeIn * fadeOut * twinkle);
        if (alpha <= 0.01) continue;

        const speedSq = s.vx * s.vx + s.vy * s.vy;
        if (speedSq > 90) {
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = FIREWORK_TAIL_COLORS[s.palette];
          ctx.beginPath();
          ctx.moveTo(s.x - s.vx * 0.085, s.y - s.vy * 0.085);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        const bokeh = this.getFireworkStamp(stamps, s.palette);
        const diameter = s.size * (0.85 + 0.45 * progress);
        ctx.globalAlpha = alpha;
        if (bokeh) {
          const half = diameter * 0.5;
          ctx.drawImage(bokeh, s.x - half, s.y - half, diameter, diameter);
        } else {
          ctx.fillStyle = FIREWORK_TAIL_COLORS[s.palette];
          ctx.beginPath();
          ctx.arc(s.x, s.y, diameter * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 2. Drifting warm gold stardust motes left behind by shooting stars
    for (const dust of this.bgStardust) {
      const ratio = dust.life / dust.maxLife;
      const twinkle = 0.65 + 0.35 * Math.sin(dust.twinklePhase);
      const alpha = Math.min(0.76, ratio * twinkle * 0.82);
      if (alpha <= 0.01) continue;

      if (stamps) {
        const glowSize = dust.size * 5.2;
        ctx.globalAlpha = alpha * 0.55;
        ctx.drawImage(
          stamps.bokehChampagne,
          dust.x - glowSize * 0.5,
          dust.y - glowSize * 0.5,
          glowSize,
          glowSize
        );
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = dust.color;
      ctx.beginPath();
      ctx.arc(dust.x, dust.y, dust.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Active golden Christmas shooting star(s)
    for (const star of this.shootingStars) {
      const raw = Math.min(1, star.elapsed / star.duration);
      const fadeIn = Math.min(1, raw / 0.1);
      const fadeOut = raw < 0.72 ? 1 : Math.max(0, 1 - (raw - 0.72) / 0.28);
      const env = fadeIn * fadeOut;
      if (env <= 0.01) continue;

      const headU = 1 - Math.pow(1 - raw, 1.45);
      const tailSpan = 0.29 * Math.min(1, raw * 3.1) * (0.45 + 0.55 * fadeOut);
      const tailStartU = Math.max(0, headU - tailSpan);

      const segments = 16;
      ctx.lineCap = 'round';
      for (let s = 0; s < segments; s++) {
        const f0 = s / segments;
        const f1 = (s + 1) / segments;
        const u0 = tailStartU + (headU - tailStartU) * f0;
        const u1 = tailStartU + (headU - tailStartU) * f1;
        const ax = evalQuadBezier(star.x0, star.cx, star.x1, u0);
        const ay = evalQuadBezier(star.y0, star.cy, star.y1, u0);
        const bx = evalQuadBezier(star.x0, star.cx, star.x1, u1);
        const by = evalQuadBezier(star.y0, star.cy, star.y1, u1);
        const weight = Math.pow(f1, 1.65);

        // Outer warm golden glow tail
        ctx.globalAlpha = env * weight * 0.42;
        ctx.strokeStyle = '#ffd573';
        ctx.lineWidth = 0.6 + weight * 5.2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        // Crisp luminous champagne-ivory core tail
        ctx.globalAlpha = env * weight * 0.86;
        ctx.strokeStyle = '#fff9e2';
        ctx.lineWidth = 0.35 + weight * 1.9;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      const hx = evalQuadBezier(star.x0, star.cx, star.x1, headU);
      const hy = evalQuadBezier(star.y0, star.cy, star.y1, headU);

      // Luminous golden aura around star head (cached offscreen stamps)
      if (stamps) {
        ctx.globalAlpha = env * 0.82;
        ctx.drawImage(stamps.glowGold, hx - 16, hy - 16, 32, 32);
        ctx.globalAlpha = env * 0.52;
        ctx.drawImage(stamps.glowWhite, hx - 8, hy - 8, 16, 16);
      }

      // Delicate 4-point star glint at the head
      const glintR = 8.5 + Math.sin(star.glintPhase) * 2.2;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(star.glintPhase * 0.08);
      ctx.globalAlpha = env * 0.86;
      ctx.strokeStyle = '#fff8dc';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-glintR, 0);
      ctx.lineTo(glintR, 0);
      ctx.moveTo(0, -glintR);
      ctx.lineTo(0, glintR);
      ctx.stroke();

      const diagR = glintR * 0.48;
      ctx.globalAlpha = env * 0.55;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-diagR, -diagR);
      ctx.lineTo(diagR, diagR);
      ctx.moveTo(-diagR, diagR);
      ctx.lineTo(diagR, -diagR);
      ctx.stroke();

      ctx.globalAlpha = env * 0.95;
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private getFireworkStamp(
    stamps: EffectsStampCache | null,
    palette: FireworkPalette
  ): HTMLCanvasElement | null {
    if (!stamps) return null;
    if (palette === 'rose') return stamps.bokehRose;
    if (palette === 'emerald') return stamps.bokehEmerald;
    return stamps.bokehChampagne;
  }

  private getFireworkHaloStamp(
    stamps: EffectsStampCache,
    palette: FireworkPalette
  ): HTMLCanvasElement {
    if (palette === 'rose') return stamps.glowRose;
    if (palette === 'emerald') return stamps.glowEmerald;
    return stamps.glowGold;
  }

  private getMoodStamp(
    stamps: EffectsStampCache,
    emblem: MoodEmblem
  ): HTMLCanvasElement {
    if (emblem === 'heart') return stamps.moodHeart;
    if (emblem === 'sparkle') return stamps.moodSparkle;
    if (emblem === 'blushStar') return stamps.moodBlushStar;
    return stamps.moodBumpStar;
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const alpha = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.stroke();
      ctx.restore();
    }

    if (this.snowPuffs.length > 0) {
      const stamps = this.getStamps();
      ctx.save();
      for (const puff of this.snowPuffs) {
        const progress = 1 - puff.life / puff.maxLife;
        if (puff.kind === 'mist') {
          const fadeIn = Math.min(1, progress / 0.12);
          const fadeOut = Math.pow(Math.max(0, 1 - progress), 1.45);
          const alpha = puff.baseAlpha * fadeIn * fadeOut;
          if (alpha <= 0.01) continue;

          const easeOut = 1 - Math.pow(1 - progress, 2);
          const radius = puff.size + (puff.endSize - puff.size) * easeOut;
          const diameter = radius * 2;
          ctx.globalAlpha = alpha;
          if (stamps) {
            const stamp = puff.tone === 'ice' ? stamps.mistIce : stamps.mistWhite;
            ctx.drawImage(stamp, puff.x - radius, puff.y - radius, diameter, diameter);
          } else {
            ctx.fillStyle = puff.tone === 'ice' ? '#d4eeff' : '#f4faff';
            ctx.beginPath();
            ctx.arc(puff.x, puff.y, radius * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const fadeOut = progress < 0.55 ? 1 : Math.max(0, 1 - (progress - 0.55) / 0.45);
          const alpha = puff.baseAlpha * fadeOut;
          if (alpha <= 0.01) continue;
          const radius = puff.size + (puff.endSize - puff.size) * progress;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = puff.tone === 'ice' ? '#d8f1ff' : '#ffffff';
          ctx.beginPath();
          ctx.arc(puff.x, puff.y, Math.max(0.6, radius), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
          const a2 = a1 + Math.PI / 5;
          ctx.lineTo(Math.cos(a1) * p.size, Math.sin(a1) * p.size);
          ctx.lineTo(Math.cos(a2) * p.size * 0.45, Math.sin(a2) * p.size * 0.45);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.lineTo(p.size, 0);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    if (this.moodPops.length > 0) {
      const stamps = this.getStamps();
      if (stamps) {
        ctx.save();
        for (const pop of this.moodPops) {
          const progress = 1 - pop.life / pop.maxLife;
          let scale = 1;
          let alpha = 1;

          if (pop.kind === 'happy') {
            if (progress < 0.22) {
              const t = progress / 0.22;
              const u = t - 1;
              // Snappy elastic pop-in with gentle ~1.18 overshoot
              scale = 0.25 + 0.75 * (1 + 3.6 * u * u * u + 2.6 * u * u);
              alpha = Math.min(1, t * 2.2);
            } else if (progress < 0.72) {
              scale = 1 + 0.04 * Math.sin((progress - 0.22) * Math.PI * 4);
              alpha = 1;
            } else {
              const fade = Math.max(0, 1 - (progress - 0.72) / 0.28);
              scale = 0.8 + 0.2 * fade;
              alpha = Math.pow(fade, 1.3);
            }
          } else {
            if (progress < 0.18) {
              const t = progress / 0.18;
              const u = t - 1;
              scale = 0.3 + 0.7 * (1 + 3.8 * u * u * u + 2.8 * u * u);
              alpha = 1;
            } else if (progress < 0.58) {
              scale = 1 - 0.06 * ((progress - 0.18) / 0.4);
              alpha = 1;
            } else {
              const fade = Math.max(0, 1 - (progress - 0.58) / 0.42);
              scale = 0.45 + 0.49 * fade;
              alpha = Math.pow(fade, 1.25);
            }
          }

          if (alpha <= 0.01) continue;

          const drawSize = pop.size * scale;
          const half = drawSize * 0.5;
          const swayX = pop.swayAmp !== 0 ? Math.sin(pop.swayPhase) * pop.swayAmp : 0;
          const stamp = this.getMoodStamp(stamps, pop.emblem);

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.translate(pop.x + swayX, pop.y);
          if (pop.rotation !== 0) ctx.rotate(pop.rotation);
          ctx.drawImage(stamp, -half, -half, drawSize, drawSize);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    for (const t of this.texts) {
      const progress = 1 - t.life / t.maxLife;
      const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      const pop = progress < 0.16 ? 0.7 + (progress / 0.16) * 0.42 : 1.05;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(t.x, t.y);
      ctx.scale(t.scale * pop, t.scale * pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 22, 36, 0.75)';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);

      if (t.subText) {
        ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.strokeText(t.subText, 0, -18);
        ctx.fillStyle = '#ff9aa8';
        ctx.fillText(t.subText, 0, -18);
      }
      ctx.restore();
    }
  }

  clear(): void {
    this.particles = [];
    this.texts = [];
    this.rings = [];
    this.snowPuffs = [];
    this.moodPops = [];
    this.shootingStars = [];
    this.bgStardust = [];
    this.fireworks = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }
}

export interface BackgroundSnowController {
  destroy: () => void;
  setAtmosphere: (level: 0 | 1 | 2) => void;
}

/**
 * Realistic 3-layer parallax winter snowfall with gentle wind gusts,
 * soft out-of-focus foreground bokeh flakes, spinning crystalline snowflakes,
 * and smooth festive golden stardust atmosphere transitions.
 */
export function startBackgroundSnow(canvas: HTMLCanvasElement): BackgroundSnowController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      destroy: () => {},
      setAtmosphere: () => {},
    };
  }

  const softWhiteStamp = createSoftSnowStamp(32, 'rgba(255, 255, 255, 1)');
  const coolBlueStamp = createSoftSnowStamp(32, 'rgba(218, 240, 255, 1)');
  const bokehStamp = createSoftSnowStamp(48, 'rgba(248, 252, 255, 0.95)');
  const crystalStamp = createCrystalSnowflakeStamp(40, 'ice');

  // Pre-rendered festive warm champagne-gold & soft rose-gold glow stamps
  const champagneGoldStamp = createRadialGlowStamp(36, [
    [0, 'rgba(255, 250, 226, 1)'],
    [0.34, 'rgba(255, 224, 134, 0.86)'],
    [0.68, 'rgba(245, 192, 86, 0.28)'],
    [1, 'rgba(245, 192, 86, 0)'],
  ]);
  const roseGoldStamp = createRadialGlowStamp(36, [
    [0, 'rgba(255, 242, 246, 1)'],
    [0.34, 'rgba(250, 178, 198, 0.84)'],
    [0.68, 'rgba(236, 144, 172, 0.26)'],
    [1, 'rgba(236, 144, 172, 0)'],
  ]);
  const goldBokehStamp = createRadialGlowStamp(52, [
    [0, 'rgba(255, 246, 214, 0.96)'],
    [0.38, 'rgba(255, 216, 122, 0.64)'],
    [0.72, 'rgba(246, 192, 86, 0.18)'],
    [1, 'rgba(246, 192, 86, 0)'],
  ]);
  const roseBokehStamp = createRadialGlowStamp(52, [
    [0, 'rgba(255, 238, 244, 0.94)'],
    [0.38, 'rgba(248, 174, 194, 0.6)'],
    [0.72, 'rgba(236, 142, 168, 0.17)'],
    [1, 'rgba(236, 142, 168, 0)'],
  ]);
  const goldCrystalStamp = createCrystalSnowflakeStamp(40, 'gold');
  const roseCrystalStamp = createCrystalSnowflakeStamp(40, 'rose');
  const goldSparkleStamp = createGoldenStarSparkleStamp(36);

  interface SnowFlake {
    x: number;
    y: number;
    size: number;
    speedY: number;
    windFactor: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
    alpha: number;
    twinklePhase: number;
    rot: number;
    vRot: number;
    kind: 'far' | 'mid' | 'crystal' | 'bokeh';
    magicRoll: number;
    isRoseTone: boolean;
    goldWeight: number;
  }

  let width = 0;
  let height = 0;
  let flakes: SnowFlake[] = [];
  let rafId = 0;
  let destroyed = false;
  let clock = 0;
  let targetAtmosphere: 0 | 1 | 2 = 0;
  let atmosphereBlend = 0;

  const getActiveGoldRatio = (blend: number): number => {
    if (blend <= 1) return 0.22 * Math.max(0, blend);
    return 0.22 + 0.2 * Math.min(1, blend - 1);
  };

  const spawnFlake = (randomY: boolean): SnowFlake => {
    const roll = Math.random();
    const magicRoll = Math.random();
    const isRoseTone = Math.random() < 0.36;
    const initialGoldWeight = magicRoll < getActiveGoldRatio(atmosphereBlend) ? 1 : 0;

    if (roll < 0.48) {
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12,
        size: 3 + Math.random() * 3.5,
        speedY: 16 + Math.random() * 18,
        windFactor: 0.45 + Math.random() * 0.25,
        swayAmp: 6 + Math.random() * 8,
        swayFreq: 0.6 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.26 + Math.random() * 0.34,
        twinklePhase: Math.random() * Math.PI * 2,
        rot: 0,
        vRot: 0,
        kind: 'far',
        magicRoll,
        isRoseTone,
        goldWeight: initialGoldWeight,
      };
    }
    if (roll < 0.8) {
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -16,
        size: 6 + Math.random() * 5.5,
        speedY: 28 + Math.random() * 24,
        windFactor: 0.8 + Math.random() * 0.35,
        swayAmp: 12 + Math.random() * 14,
        swayFreq: 0.8 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.48 + Math.random() * 0.36,
        twinklePhase: Math.random() * Math.PI * 2,
        rot: 0,
        vRot: 0,
        kind: 'mid',
        magicRoll,
        isRoseTone,
        goldWeight: initialGoldWeight,
      };
    }
    if (roll < 0.92) {
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -20,
        size: 10 + Math.random() * 8,
        speedY: 22 + Math.random() * 18,
        windFactor: 0.9 + Math.random() * 0.3,
        swayAmp: 16 + Math.random() * 14,
        swayFreq: 0.7 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.38,
        twinklePhase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.4,
        kind: 'crystal',
        magicRoll,
        isRoseTone,
        goldWeight: initialGoldWeight,
      };
    }
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -34,
      size: 18 + Math.random() * 18,
      speedY: 42 + Math.random() * 26,
      windFactor: 1.25 + Math.random() * 0.4,
      swayAmp: 20 + Math.random() * 16,
      swayFreq: 0.5 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.18,
      twinklePhase: Math.random() * Math.PI * 2,
      rot: 0,
      vRot: 0,
      kind: 'bokeh',
      magicRoll,
      isRoseTone,
      goldWeight: initialGoldWeight,
    };
  };

  const drawFlakeStamp = (
    f: SnowFlake,
    stamp: HTMLCanvasElement,
    alpha: number,
    sizeScale = 1
  ): void => {
    if (alpha <= 0.005) return;
    const drawSize = f.size * sizeScale;
    const half = drawSize * 0.5;
    ctx.globalAlpha = Math.max(0.01, Math.min(1, alpha));
    if (f.kind === 'crystal') {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.drawImage(stamp, -half, -half, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.drawImage(stamp, f.x - half, f.y - half, drawSize, drawSize);
    }
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(70, Math.max(45, Math.floor((width * height) / 7600)));
    flakes = Array.from({ length: targetCount }, () => spawnFlake(true));
  };

  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  const loop = (now: number) => {
    if (destroyed || document.hidden) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    clock += dt;

    // Smoothly transition atmosphere blend without resetting snowflakes on screen
    if (atmosphereBlend < targetAtmosphere) {
      atmosphereBlend = Math.min(targetAtmosphere, atmosphereBlend + dt * 0.72);
    } else if (atmosphereBlend > targetAtmosphere) {
      atmosphereBlend = Math.max(targetAtmosphere, atmosphereBlend - dt * 0.85);
    }

    const activeGoldRatio = getActiveGoldRatio(atmosphereBlend);
    const warmLuminosityBoost =
      1 + 0.08 * Math.min(1, atmosphereBlend) + 0.07 * Math.max(0, atmosphereBlend - 1);
    const carnivalStrength = Math.max(0, Math.min(1, atmosphereBlend - 1));

    // Smooth organic winter breeze gust field (gentle sway + occasional soft gusts)
    const wind =
      Math.sin(clock * 0.28) * 18 +
      Math.sin(clock * 0.73 + 1.4) * 10 +
      Math.cos(clock * 0.13) * 8;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.phase += dt * f.swayFreq;
      f.twinklePhase += dt * (1.9 + f.goldWeight * 0.55);
      f.y += f.speedY * dt;
      f.x += (wind * f.windFactor + Math.sin(f.phase) * f.swayAmp) * dt;
      if (f.vRot !== 0) f.rot += f.vRot * dt;

      if (f.y > height + f.size) {
        flakes[i] = spawnFlake(false);
        continue;
      }
      if (f.x < -f.size - 10) f.x = width + f.size + 6;
      if (f.x > width + f.size + 10) f.x = -f.size - 6;

      // Gently blend individual flake's warm golden weight toward active atmosphere
      const wantGold = f.magicRoll < activeGoldRatio ? 1 : 0;
      if (f.goldWeight < wantGold) {
        f.goldWeight = Math.min(1, f.goldWeight + dt * 1.15);
      } else if (f.goldWeight > wantGold) {
        f.goldWeight = Math.max(0, f.goldWeight - dt * 1.15);
      }

      const shimmerAmp = 0.16 + f.goldWeight * 0.08;
      const shimmer = 1 - shimmerAmp + shimmerAmp * Math.sin(f.twinklePhase);
      const baseAlpha = Math.max(
        0.04,
        Math.min(0.98, f.alpha * shimmer * (1 + (warmLuminosityBoost - 1) * (0.45 + 0.55 * f.goldWeight)))
      );

      const baseStamp =
        f.kind === 'crystal'
          ? crystalStamp
          : f.kind === 'bokeh'
            ? bokehStamp
            : f.kind === 'far'
              ? coolBlueStamp
              : softWhiteStamp;

      if (f.goldWeight <= 0.01) {
        drawFlakeStamp(f, baseStamp, baseAlpha);
      } else {
        const useRose = f.isRoseTone && carnivalStrength > 0.05;
        const champagneStamp =
          f.kind === 'crystal'
            ? goldCrystalStamp
            : f.kind === 'bokeh'
              ? goldBokehStamp
              : champagneGoldStamp;
        const warmSizeScale = f.kind === 'far' || f.kind === 'mid' ? 1.16 : 1.04;

        if (f.goldWeight < 0.99) {
          drawFlakeStamp(f, baseStamp, baseAlpha * (1 - f.goldWeight));
        }

        if (useRose) {
          const roseStamp =
            f.kind === 'crystal'
              ? roseCrystalStamp
              : f.kind === 'bokeh'
                ? roseBokehStamp
                : roseGoldStamp;
          if (carnivalStrength < 0.99) {
            drawFlakeStamp(
              f,
              champagneStamp,
              baseAlpha * f.goldWeight * (1 - carnivalStrength),
              warmSizeScale
            );
          }
          drawFlakeStamp(
            f,
            roseStamp,
            baseAlpha * f.goldWeight * carnivalStrength,
            warmSizeScale
          );
        } else {
          drawFlakeStamp(f, champagneStamp, baseAlpha * f.goldWeight, warmSizeScale);
        }

        // Level 2 Carnival: gentle golden star-snow sparkle glint on twinkling golden flakes
        if (carnivalStrength > 0.05 && f.kind !== 'bokeh') {
          const glintWave = Math.sin(f.twinklePhase * 1.35 + f.magicRoll * 14);
          if (glintWave > 0.64) {
            const peak = (glintWave - 0.64) / 0.36;
            const sparkleAlpha = Math.min(0.75, peak * 0.68 * carnivalStrength * f.goldWeight * (0.45 + f.alpha));
            const sparkleSize = f.size * (1.25 + peak * 0.45);
            const half = sparkleSize * 0.5;
            ctx.globalAlpha = sparkleAlpha;
            ctx.drawImage(goldSparkleStamp, f.x - half, f.y - half, sparkleSize, sparkleSize);
          }
        }
      }
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(loop);
  };

  const handleVisibilityChange = () => {
    if (destroyed) return;
    if (document.hidden) {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      last = performance.now();
      if (rafId === 0) {
        rafId = requestAnimationFrame(loop);
      }
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  if (!document.hidden) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    destroy: () => {
      destroyed = true;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    },
    setAtmosphere: (level: 0 | 1 | 2) => {
      targetAtmosphere = level;
    },
  };
}
