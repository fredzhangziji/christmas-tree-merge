import { TIERS } from '../config/tiers';

// Matches RADIUS_RATIO = 0.385 in our sprite slicer:
// Physics sphere radius / sprite image width = 0.385
export const SPRITE_RADIUS_RATIO = 0.385;

const tierImages = new Map<number, HTMLImageElement>();
let logoImage: HTMLImageElement | null = null;
let bgImage: HTMLImageElement | null = null;
let preloadPromise: Promise<void> | null = null;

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

export function preloadGameAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;

  const tasks: Array<Promise<void>> = [];

  for (const cfg of TIERS) {
    tasks.push(
      loadImage(getAssetUrl(`assets/sprites/tier-${cfg.tier}.png`))
        .then((img) => {
          tierImages.set(cfg.tier, img);
        })
        .catch(() => {
          // Graceful fallback handled in drawTierSprite
        })
    );
  }

  tasks.push(
    loadImage(getAssetUrl('assets/sprites/gift-logo.png'))
      .then((img) => {
        logoImage = img;
      })
      .catch(() => {})
  );

  tasks.push(
    loadImage(getAssetUrl('assets/bg-christmas.jpg'))
      .then((img) => {
        bgImage = img;
      })
      .catch(() => {})
  );

  preloadPromise = Promise.all(tasks).then(() => undefined);
  return preloadPromise;
}

export function getBgImage(): HTMLImageElement | null {
  return bgImage;
}

export function getLogoImage(): HTMLImageElement | null {
  return logoImage;
}

export function drawWildGiftSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle = 0,
  scaleX = 1,
  scaleY = scaleX,
  withShadow = false
): void {
  ctx.save();
  ctx.translate(x, y);
  if (angle !== 0) ctx.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);

  if (withShadow) {
    ctx.shadowColor = 'rgba(255, 214, 110, 0.55)';
    ctx.shadowBlur = Math.max(8, radius * 0.35);
    ctx.shadowOffsetY = 2;
  }

  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const drawSize = radius / SPRITE_RADIUS_RATIO;
    ctx.drawImage(logoImage, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    const grad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius);
    grad.addColorStop(0, '#ff8594');
    grad.addColorStop(0.6, '#d92638');
    grad.addColorStop(1, '#8c1020');
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.restore();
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
  if (angle !== 0) ctx.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);

  if (withShadow) {
    ctx.shadowColor = 'rgba(7, 14, 28, 0.34)';
    ctx.shadowBlur = Math.max(6, r * 0.22);
    ctx.shadowOffsetY = Math.max(2, r * 0.08);
  }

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
