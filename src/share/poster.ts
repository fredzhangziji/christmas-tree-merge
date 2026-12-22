import QRCode from 'qrcode';
import { TIERS, getPlayerHonor } from '../config/tiers';
import { drawTierSprite, getBgImage, preloadGameAssets } from '../graphics/sprites';

export interface PosterPayload {
  score: number;
  bestScore: number;
  maxTier: number;
  shareUrl: string;
}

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

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    const candidate = line + ch;
    if (ctx.measureText(candidate).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function generateChristmasPoster(payload: PosterPayload): Promise<string> {
  await preloadGameAssets();

  const W = 750;
  const H = 1180;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const tierCfg = TIERS[Math.max(0, Math.min(TIERS.length - 1, payload.maxTier))];
  const honor = getPlayerHonor(payload.maxTier, payload.score);

  // 1. Cozy Christmas storybook backdrop image (or warm night fallback)
  const bgImg = getBgImage();
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const canvasRatio = W / H;
    let sx = 0, sy = 0, sw = bgImg.naturalWidth, sh = bgImg.naturalHeight;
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
    bg.addColorStop(0, '#0a1830');
    bg.addColorStop(0.55, '#123348');
    bg.addColorStop(1, '#143c3f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  }

  // Soft cozy vignette to keep centerpiece & text crisp
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(10, 18, 36, 0.36)');
  shade.addColorStop(0.42, 'rgba(11, 24, 42, 0.56)');
  shade.addColorStop(1, 'rgba(10, 24, 34, 0.68)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Golden radial halo behind centerpiece ornament
  const aurora = ctx.createRadialGradient(W / 2, 434, 30, W / 2, 434, 290);
  aurora.addColorStop(0, 'rgba(255, 224, 134, 0.38)');
  aurora.addColorStop(0.52, 'rgba(255, 198, 108, 0.12)');
  aurora.addColorStop(1, 'rgba(8, 23, 41, 0)');
  ctx.fillStyle = aurora;
  ctx.fillRect(0, 0, W, H);

  // 2. Ornate double champagne-gold storybook frame
  drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 38);
  ctx.strokeStyle = 'rgba(255, 226, 150, 0.58)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 28);
  ctx.strokeStyle = 'rgba(255, 235, 178, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3. Header typography
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe28f';
  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('✦  MERRY CHRISTMAS · 暖冬合成战绩  ✦', W / 2, 106);

  ctx.save();
  ctx.shadowColor = 'rgba(12, 18, 34, 0.65)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fffcf2';
  ctx.font = '900 58px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('合成大圣诞树', W / 2, 178);
  ctx.restore();

  // Tactile crimson velvet honor pill
  drawRoundedRect(ctx, W / 2 - 196, 206, 392, 56, 28);
  const pillGrad = ctx.createLinearGradient(0, 206, 0, 262);
  pillGrad.addColorStop(0, '#ec4758');
  pillGrad.addColorStop(1, '#b82032');
  ctx.fillStyle = pillGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 229, 152, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#fff9ea';
  ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`称号 · ${honor.title}`, W / 2, 243);

  // 4. Giant 3D Blind-Box Ornament Centerpiece
  const centerY = 434;
  drawTierSprite(ctx, tierCfg.tier, W / 2, centerY, 0, 1, 1, 126, true);

  ctx.fillStyle = '#ffebb3';
  ctx.font = '800 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`最高解锁：${tierCfg.name}（第 ${tierCfg.tier + 1} / ${TIERS.length} 阶）`, W / 2, 616);

  // 5. Frosted glass score card
  drawRoundedRect(ctx, 74, 646, W - 148, 138, 26);
  ctx.fillStyle = 'rgba(18, 36, 56, 0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 226, 150, 0.36)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W / 2, 672);
  ctx.lineTo(W / 2, 758);
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.24)';
  ctx.stroke();

  ctx.fillStyle = 'rgba(242, 247, 255, 0.84)';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('本局得分', W * 0.3, 692);
  ctx.fillText('历史最高', W * 0.7, 692);

  ctx.fillStyle = '#ffe37a';
  ctx.font = '900 50px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(String(payload.score), W * 0.3, 756);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(payload.bestScore), W * 0.7, 756);

  // 6. Warm Christmas blessing text
  ctx.fillStyle = '#fff9ec';
  ctx.font = '600 25px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const lines = wrapText(ctx, `“${honor.blessing}”`, W - 156);
  lines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, W / 2, 836 + idx * 38);
  });

  // 7. Warm parchment QR card footer
  drawRoundedRect(ctx, 74, 920, W - 148, 198, 28);
  ctx.fillStyle = 'rgba(255, 249, 238, 0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(235, 190, 98, 0.75)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const qrSize = 156;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payload.shareUrl, {
    width: qrSize,
    margin: 1,
    color: {
      dark: '#142a40',
      light: '#fff9ee',
    },
  });
  ctx.drawImage(qrCanvas, 102, 941, qrSize, qrSize);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1b2b3c';
  ctx.font = '800 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('扫码挑战我的圣诞纪录', 282, 995);

  ctx.fillStyle = '#5a6b7c';
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('微信长按识别二维码 · 点开直接玩', 282, 1038);

  ctx.fillStyle = '#cc2c3e';
  ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('🎄 一起合出璀璨大圣诞树！', 282, 1084);

  return canvas.toDataURL('image/png');
}
