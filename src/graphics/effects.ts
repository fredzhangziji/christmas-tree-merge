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

export class EffectsManager {
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private rings: Shockwave[] = [];
  public shakeTime = 0;
  public shakeIntensity = 0;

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
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }
}

function createSoftSnowStamp(size: number, tint: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, tint);
    grad.addColorStop(0.38, tint.replace(/[\d.]+\)$/, '0.78)'));
    grad.addColorStop(0.72, tint.replace(/[\d.]+\)$/, '0.22)'));
    grad.addColorStop(1, tint.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

function createCrystalSnowflakeStamp(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size / 2;
    const arm = half * 0.78;
    g.translate(half, half);

    // Subtle frosty aura behind crystal
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, half);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    glow.addColorStop(0.65, 'rgba(215, 240, 255, 0.14)');
    glow.addColorStop(1, 'rgba(215, 240, 255, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, half, 0, Math.PI * 2);
    g.fill();

    // Crisp 6-pointed dendrite crystal arms
    g.strokeStyle = 'rgba(246, 252, 255, 0.94)';
    g.lineWidth = Math.max(1.2, size * 0.045);
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -arm);
      // Two delicate crystal branches per arm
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

/**
 * Realistic 3-layer parallax winter snowfall with gentle wind gusts,
 * soft out-of-focus foreground bokeh flakes, and spinning crystalline snowflakes.
 */
export function startBackgroundSnow(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const softWhiteStamp = createSoftSnowStamp(32, 'rgba(255, 255, 255, 1)');
  const coolBlueStamp = createSoftSnowStamp(32, 'rgba(218, 240, 255, 1)');
  const bokehStamp = createSoftSnowStamp(48, 'rgba(248, 252, 255, 0.95)');
  const crystalStamp = createCrystalSnowflakeStamp(40);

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
  }

  let width = 0;
  let height = 0;
  let flakes: SnowFlake[] = [];
  let rafId = 0;
  let clock = 0;

  const spawnFlake = (randomY: boolean): SnowFlake => {
    const roll = Math.random();
    if (roll < 0.48) {
      // Far fine winter snow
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
      };
    }
    if (roll < 0.8) {
      // Mid soft luminous snowflakes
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
      };
    }
    if (roll < 0.92) {
      // Delicate spinning 6-point crystalline flakes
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
      };
    }
    // Large soft out-of-focus foreground bokeh snowflakes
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
    };
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(115, Math.max(68, Math.floor((width * height) / 6200)));
    flakes = Array.from({ length: targetCount }, () => spawnFlake(true));
  };

  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    // Smooth organic winter breeze gust field (gentle sway + occasional soft gusts)
    const wind =
      Math.sin(clock * 0.28) * 18 +
      Math.sin(clock * 0.73 + 1.4) * 10 +
      Math.cos(clock * 0.13) * 8;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.phase += dt * f.swayFreq;
      f.twinklePhase += dt * 1.9;
      f.y += f.speedY * dt;
      f.x += (wind * f.windFactor + Math.sin(f.phase) * f.swayAmp) * dt;
      if (f.vRot !== 0) f.rot += f.vRot * dt;

      if (f.y > height + f.size) {
        flakes[i] = spawnFlake(false);
        continue;
      }
      if (f.x < -f.size - 10) f.x = width + f.size + 6;
      if (f.x > width + f.size + 10) f.x = -f.size - 6;

      const shimmer = 0.84 + 0.16 * Math.sin(f.twinklePhase);
      ctx.globalAlpha = Math.max(0.04, Math.min(1, f.alpha * shimmer));

      const half = f.size / 2;
      if (f.kind === 'crystal') {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(crystalStamp, -half, -half, f.size, f.size);
        ctx.restore();
      } else if (f.kind === 'bokeh') {
        ctx.drawImage(bokehStamp, f.x - half, f.y - half, f.size, f.size);
      } else if (f.kind === 'far') {
        ctx.drawImage(coolBlueStamp, f.x - half, f.y - half, f.size, f.size);
      } else {
        ctx.drawImage(softWhiteStamp, f.x - half, f.y - half, f.size, f.size);
      }
    }
    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(loop);
  };

  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
  };
}
