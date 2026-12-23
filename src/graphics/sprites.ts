import { TIERS } from '../config/tiers';

// Matches RADIUS_RATIO = 0.385 in our sprite slicer:
// Physics sphere radius / sprite image width = 0.385
export const SPRITE_RADIUS_RATIO = 0.385;

const CRITICAL_MAX_TIER = 4;

const tierImages = new Map<number, HTMLImageElement>();
let logoImage: HTMLImageElement | null = null;
let bgImage: HTMLImageElement | null = null;
let shadowStampCanvas: HTMLCanvasElement | null = null;
let criticalPreloadPromise: Promise<void> | null = null;
let allPreloadPromise: Promise<void> | null = null;

function getShadowStamp(): HTMLCanvasElement | null {
  if (shadowStampCanvas) return shadowStampCanvas;
  if (typeof document === 'undefined') return null;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return null;

  const half = size / 2;
  const grad = g.createRadialGradient(half, half, half * 0.12, half, half, half);
  grad.addColorStop(0, 'rgba(7, 14, 28, 0.38)');
  grad.addColorStop(0.62, 'rgba(7, 14, 28, 0.34)');
  grad.addColorStop(0.82, 'rgba(7, 14, 28, 0.2)');
  grad.addColorStop(0.93, 'rgba(7, 14, 28, 0.07)');
  grad.addColorStop(1, 'rgba(7, 14, 28, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  shadowStampCanvas = canvas;
  return shadowStampCanvas;
}

export function getAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.endsWith('/') ? base : `${base}/`}${relativePath.replace(/^\/+/, '')}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function ensurePreloadStarted(): void {
  if (criticalPreloadPromise && allPreloadPromise) return;

  const criticalTasks: Array<Promise<void>> = [
    loadImage(getAssetUrl('assets/bg-christmas.jpg'))
      .then((img) => {
        bgImage = img;
      })
      .catch(() => {}),
    loadImage(getAssetUrl('assets/sprites/gift-logo.png'))
      .then((img) => {
        logoImage = img;
      })
      .catch(() => {}),
  ];

  const deferredTasks: Array<Promise<void>> = [];

  for (const cfg of TIERS) {
    if (cfg.tier <= CRITICAL_MAX_TIER) {
      criticalTasks.push(
        loadImage(getAssetUrl(`assets/sprites/tier-${cfg.tier}.png`))
          .then((img) => {
            tierImages.set(cfg.tier, img);
          })
          .catch(() => {
            // Graceful fallback handled in drawTierSprite
          })
      );
    }
  }

  for (const cfg of TIERS) {
    if (cfg.tier > CRITICAL_MAX_TIER) {
      deferredTasks.push(
        loadImage(getAssetUrl(`assets/sprites/tier-${cfg.tier}.png`))
          .then((img) => {
            tierImages.set(cfg.tier, img);
          })
          .catch(() => {
            // Graceful fallback handled in drawTierSprite
          })
      );
    }
  }

  criticalPreloadPromise = Promise.all(criticalTasks).then(() => undefined);
  allPreloadPromise = Promise.all([...criticalTasks, ...deferredTasks]).then(() => undefined);
}

export function preloadGameAssets(): Promise<void> {
  ensurePreloadStarted();
  return criticalPreloadPromise!;
}

export function preloadAllGameAssets(): Promise<void> {
  ensurePreloadStarted();
  return allPreloadPromise!;
}

export function getBgImage(): HTMLImageElement | null {
  return bgImage;
}

export function getLogoImage(): HTMLImageElement | null {
  return logoImage;
}

export function drawTierSprite(
  ctx: CanvasRenderingContext2D,
  tier: number,
  x: number,
  y: number,
  angle = 0,
  scaleX = 1,
  scaleY = scaleX,
  targetRadius?: number,
  withShadow = false
): void {
  const cfg = TIERS[tier];
  const r = targetRadius ?? cfg.radius;
  const img = tierImages.get(tier);

  ctx.save();
  ctx.translate(x, y);

  if (withShadow) {
    const sx = Math.abs(scaleX);
    const sy = Math.abs(scaleY);
    if (sx > 0.01 && sy > 0.01) {
      const shadowStamp = getShadowStamp();
      if (shadowStamp) {
        ctx.drawImage(
          shadowStamp,
          -r * 1.08 * sx,
          -r * 0.94 * sy,
          r * 2.16 * sx,
          r * 2.16 * sy
        );
      }
    }
  }

  if (angle !== 0) ctx.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);

  if (img && img.complete && img.naturalWidth > 0) {
    // Full sprite size so the inner circular sphere matches radius `r` cleanly
    const drawSize = r / SPRITE_RADIUS_RATIO;
    ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    // Soft glossy fallback sphere while asset streams in
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#fff7e6');
    grad.addColorStop(0.45, cfg.primaryColor);
    grad.addColorStop(1, cfg.accentColor);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.restore();
}
