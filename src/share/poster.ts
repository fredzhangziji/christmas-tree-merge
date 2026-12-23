import QRCode from 'qrcode';
import { TIERS, getPlayerHonor } from '../config/tiers';
import { drawTierSprite, getBgImage, preloadAllGameAssets } from '../graphics/sprites';

export interface PosterPayload {
  score: number;
  bestScore: number;
  maxTier: number;
  shareUrl: string;
}

interface TextSegment {
  text: string;
  weight: number;
  size: number;
  color: string;
}

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FONT_DISPLAY =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Helvetica Neue", sans-serif';

const STARLIGHT_SPECKS: ReadonlyArray<readonly [number, number, number, number]> = [
  [186, 266, 2.2, 0.48],
  [564, 258, 2.5, 0.52],
  [154, 382, 1.8, 0.34],
  [598, 368, 2.0, 0.38],
  [214, 486, 2.1, 0.4],
  [538, 492, 1.8, 0.36],
  [272, 224, 1.5, 0.32],
  [486, 228, 1.6, 0.34],
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCenteredSegments(
  ctx: CanvasRenderingContext2D,
  segments: TextSegment[],
  centerX: number,
  y: number,
  maxWidth: number
): void {
  const measureTotal = (scale: number): number => {
    let total = 0;
    for (const seg of segments) {
      ctx.font = `${seg.weight} ${Math.round(seg.size * scale)}px ${FONT_SANS}`;
      total += ctx.measureText(seg.text).width;
    }
    return total;
  };

  const naturalWidth = measureTotal(1);
  const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
  const finalWidth = scale < 1 ? measureTotal(scale) : naturalWidth;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(6, 13, 26, 0.65)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;

  let cursorX = centerX - finalWidth / 2;
  for (const seg of segments) {
    ctx.font = `${seg.weight} ${Math.round(seg.size * scale)}px ${FONT_SANS}`;
    ctx.fillStyle = seg.color;
    ctx.fillText(seg.text, cursorX, y);
    cursorX += ctx.measureText(seg.text).width;
  }
  ctx.restore();
}

export async function generateChristmasPoster(payload: PosterPayload): Promise<string> {
  await preloadAllGameAssets();

  const W = 750;
  const H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const safeTier = Math.max(0, Math.min(TIERS.length - 1, Math.floor(payload.maxTier)));
  const score = Math.max(0, Math.floor(payload.score));
  const bestScore = Math.max(0, Math.floor(payload.bestScore));
  const tierCfg = TIERS[safeTier];
  const honor = getPlayerHonor(safeTier, score);

  // 1. Cozy Christmas backdrop (clean cover-crop or deep winter night fallback)
  const bgImg = getBgImage();
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const canvasRatio = W / H;
    let sx = 0;
    let sy = 0;
    let sw = bgImg.naturalWidth;
    let sh = bgImg.naturalHeight;
    if (imgRatio > canvasRatio) {
      sw = sh * canvasRatio;
      sx = (bgImg.naturalWidth - sw) / 2;
    } else {
      sh = sw / canvasRatio;
      sy = (bgImg.naturalHeight - sh) / 2;
    }
    ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, W, H);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1830');
    bg.addColorStop(0.55, '#132a46');
    bg.addColorStop(1, '#112938');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  // Balanced dark evening atmospheric veil so foreground elements glow cleanly
  const veil = ctx.createLinearGradient(0, 0, 0, H);
  veil.addColorStop(0, 'rgba(8, 16, 34, 0.42)');
  veil.addColorStop(0.36, 'rgba(10, 20, 40, 0.34)');
  veil.addColorStop(0.64, 'rgba(10, 20, 38, 0.62)');
  veil.addColorStop(1, 'rgba(8, 17, 32, 0.74)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, W, H);

  // Subtle peripheral vignette
  const edgeVignette = ctx.createRadialGradient(W / 2, H * 0.44, 150, W / 2, H * 0.5, 620);
  edgeVignette.addColorStop(0, 'rgba(8, 16, 32, 0)');
  edgeVignette.addColorStop(1, 'rgba(6, 13, 26, 0.34)');
  ctx.fillStyle = edgeVignette;
  ctx.fillRect(0, 0, W, H);

  // Single refined champagne-gold hairline frame
  drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 34);
  ctx.strokeStyle = 'rgba(255, 226, 152, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 2. Top Header: airy delicate gold caption + crisp title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.save();
  ctx.shadowColor = 'rgba(8, 15, 30, 0.55)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(255, 228, 158, 0.9)';
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillText('✦  MERRY CHRISTMAS  ✦', W / 2, 92);

  ctx.shadowColor = 'rgba(8, 16, 30, 0.6)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#fffdf6';
  ctx.font = `800 50px ${FONT_SANS}`;
  ctx.fillText('合成大圣诞树', W / 2, 154);
  ctx.restore();

  // 3. Hero Centerpiece: large radiant 3D blind-box ornament over warm champagne glow
  const centerY = 374;
  const halo = ctx.createRadialGradient(W / 2, centerY, 24, W / 2, centerY, 268);
  halo.addColorStop(0, 'rgba(255, 228, 152, 0.36)');
  halo.addColorStop(0.45, 'rgba(255, 206, 122, 0.14)');
  halo.addColorStop(0.8, 'rgba(255, 194, 110, 0.03)');
  halo.addColorStop(1, 'rgba(8, 16, 32, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Whisper-subtle champagne stardust around centerpiece
  for (const [sx, sy, sr, alpha] of STARLIGHT_SPECKS) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 236, 182, ${alpha})`;
    ctx.fill();
  }

  drawTierSprite(ctx, tierCfg.tier, W / 2, centerY, 0, 1, 1, 136, true);

  // 4. Minimal Score & Tier Block
  const scoreText = String(score);
  const scoreFontSize = scoreText.length >= 6 ? 74 : 86;
  const scoreBaselineY = 646;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.font = `800 ${scoreFontSize}px ${FONT_DISPLAY}`;
  const scoreWidth = ctx.measureText(scoreText).width;
  ctx.font = `600 25px ${FONT_SANS}`;
  const unitWidth = ctx.measureText('分').width;
  const unitGap = 8;
  const lockupStartX = (W - (scoreWidth + unitGap + unitWidth)) / 2;

  const scoreGrad = ctx.createLinearGradient(0, scoreBaselineY - scoreFontSize * 0.85, 0, scoreBaselineY + 4);
  scoreGrad.addColorStop(0, '#fff9e4');
  scoreGrad.addColorStop(0.48, '#ffe28b');
  scoreGrad.addColorStop(1, '#e6b650');

  ctx.shadowColor = 'rgba(8, 15, 30, 0.58)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.font = `800 ${scoreFontSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = scoreGrad;
  ctx.fillText(scoreText, lockupStartX, scoreBaselineY);

  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  ctx.font = `600 25px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 228, 158, 0.84)';
  ctx.fillText('分', lockupStartX + scoreWidth + unitGap, scoreBaselineY - 4);
  ctx.restore();

  // Single crisp uncluttered line beneath score: tier · honor (+ subtle record/best tag)
  const metaSegments: TextSegment[] = [
    {
      text: `${tierCfg.name} · ${honor.title}`,
      weight: 600,
      size: 25,
      color: 'rgba(255, 250, 240, 0.92)',
    },
  ];
  if (score >= bestScore && score > 0) {
    metaSegments.push({
      text: ' · 新纪录',
      weight: 700,
      size: 24,
      color: '#ffd978',
    });
  } else if (bestScore > score) {
    metaSegments.push({
      text: ` · 最高 ${bestScore}`,
      weight: 500,
      size: 23,
      color: 'rgba(226, 234, 246, 0.64)',
    });
  }
  drawCenteredSegments(ctx, metaSegments, W / 2, 706, W - 120);

  // 5. Sleek Frosted-Glass Footer Strip
  const footerX = 58;
  const footerY = 786;
  const footerW = W - footerX * 2;
  const footerH = 150;
  const footerR = 26;

  drawRoundedRect(ctx, footerX, footerY, footerW, footerH, footerR);
  ctx.fillStyle = 'rgba(12, 24, 42, 0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 152, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Neat rounded cream mini-card for high-contrast WeChat QR scanning
  const qrCardSize = 128;
  const qrCardPad = (footerH - qrCardSize) / 2;
  const qrCardX = footerX + qrCardPad;
  const qrCardY = footerY + qrCardPad;
  drawRoundedRect(ctx, qrCardX, qrCardY, qrCardSize, qrCardSize, 16);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();

  const qrSize = 118;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payload.shareUrl, {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#102238',
      light: '#fffaf0',
    },
  });
  ctx.drawImage(
    qrCanvas,
    qrCardX + (qrCardSize - qrSize) / 2,
    qrCardY + (qrCardSize - qrSize) / 2,
    qrSize,
    qrSize
  );

  // Two clean airy lines on the right
  const copyX = qrCardX + qrCardSize + 30;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#fffcf5';
  ctx.font = `700 32px ${FONT_SANS}`;
  ctx.fillText('扫码一起玩', copyX, footerY + 66);

  ctx.fillStyle = 'rgba(232, 224, 206, 0.72)';
  ctx.font = `500 22px ${FONT_SANS}`;
  ctx.fillText('长按识别 · 点开即玩', copyX, footerY + 106);
  ctx.restore();

  return canvas.toDataURL('image/png');
}
