import './style.css';
import { BOARD_HEIGHT, BOARD_WIDTH, DANGER_HOLD_SECONDS, TIERS } from './config/tiers';
import {
  drawTierSprite,
  getAssetUrl,
  preloadAllGameAssets,
  preloadGameAssets,
} from './graphics/sprites';
import { startBackgroundSnow } from './graphics/effects';
import { ChristmasSoundEngine, TrackMeta } from './audio/soundEngine';
import { BlindBoxUnlockPayload, ChristmasMergeGame, GameSnapshot } from './game/engine';
import { TiltGravityController } from './game/tiltController';
import { generateChristmasPoster } from './share/poster';

function mustGetEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el as T;
}

const snowCanvas = mustGetEl<HTMLCanvasElement>('snow-canvas');
const stageFrame = mustGetEl<HTMLDivElement>('stage-frame');
const stageWrap = stageFrame.parentElement as HTMLElement;
const gameCanvas = mustGetEl<HTMLCanvasElement>('game-canvas');
const nextCanvas = mustGetEl<HTMLCanvasElement>('next-canvas');
const scoreValue = mustGetEl<HTMLSpanElement>('score-value');
const bestValue = mustGetEl<HTMLSpanElement>('best-value');
const dangerPill = mustGetEl<HTMLDivElement>('danger-pill');
const dangerText = mustGetEl<HTMLSpanElement>('danger-text');
const feverPill = mustGetEl<HTMLDivElement>('fever-pill');
const feverTime = mustGetEl<HTMLSpanElement>('fever-time');
const musicNote = mustGetEl<HTMLSpanElement>('music-note');
const musicTitle = mustGetEl<HTMLSpanElement>('music-title');
const btnNextSong = mustGetEl<HTMLButtonElement>('btn-next-song');
const btnTilt = mustGetEl<HTMLButtonElement>('btn-tilt');
const tiltLabel = mustGetEl<HTMLSpanElement>('tilt-label');
const btnMagnet = mustGetEl<HTMLButtonElement>('btn-magnet');
const magnetText = mustGetEl<HTMLSpanElement>('magnet-text');
const magnetBanner = mustGetEl<HTMLDivElement>('magnet-banner');
const blindboxCard = mustGetEl<HTMLDivElement>('blindbox-card');
const blindboxBadge = mustGetEl<HTMLDivElement>('blindbox-badge');
const blindboxImg = mustGetEl<HTMLImageElement>('blindbox-img');
const blindboxName = mustGetEl<HTMLDivElement>('blindbox-name');
const blindboxProgress = mustGetEl<HTMLDivElement>('blindbox-progress');
const startOverlay = mustGetEl<HTMLDivElement>('start-overlay');
const startLogo = mustGetEl<HTMLImageElement>('start-logo');
const startPreviewRow = mustGetEl<HTMLDivElement>('start-preview-row');
const greetingBanner = mustGetEl<HTMLDivElement>('greeting-banner');

const btnStart = mustGetEl<HTMLButtonElement>('btn-start');
const btnSound = mustGetEl<HTMLButtonElement>('btn-sound');
const soundIconOn = mustGetEl<HTMLElement>('sound-icon-on');
const soundIconOff = mustGetEl<HTMLElement>('sound-icon-off');
const soundLabel = mustGetEl<HTMLSpanElement>('sound-label');
const btnGuide = mustGetEl<HTMLButtonElement>('btn-guide');
const btnRestart = mustGetEl<HTMLButtonElement>('btn-restart');
const restartLabel = mustGetEl<HTMLSpanElement>('restart-label');
const btnShake = mustGetEl<HTMLButtonElement>('btn-shake');
const shakeBadge = mustGetEl<HTMLSpanElement>('shake-badge');
const btnReroll = mustGetEl<HTMLButtonElement>('btn-reroll');
const rerollBadge = mustGetEl<HTMLSpanElement>('reroll-badge');
const btnShareNow = mustGetEl<HTMLButtonElement>('btn-share-now');
const btnCopyWish = mustGetEl<HTMLButtonElement>('btn-copy-wish');

const guideModal = mustGetEl<HTMLDivElement>('guide-modal');
const guideGrid = mustGetEl<HTMLDivElement>('guide-grid');
const resultModal = mustGetEl<HTMLDivElement>('result-modal');
const resultHeading = mustGetEl<HTMLHeadingElement>('result-heading');
const posterImg = mustGetEl<HTMLImageElement>('poster-img');
const posterLoading = mustGetEl<HTMLDivElement>('poster-loading');
const btnPlayAgain = mustGetEl<HTMLButtonElement>('btn-play-again');
const btnDownloadPoster = mustGetEl<HTMLButtonElement>('btn-download-poster');

const wishModal = mustGetEl<HTMLDivElement>('wish-modal');
const wishFromInput = mustGetEl<HTMLInputElement>('wish-from');
const wishTextInput = mustGetEl<HTMLInputElement>('wish-text');
const btnGenerateWish = mustGetEl<HTMLButtonElement>('btn-generate-wish');
const wishFeedback = mustGetEl<HTMLParagraphElement>('wish-feedback');
const toastEl = mustGetEl<HTMLDivElement>('toast');

// Apply cozy Christmas storybook background via BASE_URL-safe path (works on GitHub Pages subpaths)
document.body.style.backgroundImage = `url('${getAssetUrl('assets/bg-christmas.jpg')}')`;
startLogo.src = getAssetUrl('assets/sprites/gift-logo.png');

// Start full-screen ambient snow
const snowController = startBackgroundSnow(snowCanvas);

// Lock stage-frame to exact BOARD_WIDTH / BOARD_HEIGHT ratio on every viewport & WeChat WebView
function fitStageFrame(): void {
  const rect = stageWrap.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const aspect = BOARD_WIDTH / BOARD_HEIGHT;
  let width = rect.width;
  let height = width / aspect;
  if (height > rect.height) {
    height = rect.height;
    width = height * aspect;
  }
  stageFrame.style.width = `${Math.floor(width)}px`;
  stageFrame.style.height = `${Math.floor(height)}px`;
}

fitStageFrame();
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => fitStageFrame());
  ro.observe(stageWrap);
}
window.addEventListener('resize', fitStageFrame);

function updateTrackDisplay(track: TrackMeta, muted = false): void {
  if (muted) {
    musicNote.classList.add('paused');
    musicTitle.textContent = `已静音 · 《${track.title}》`;
  } else {
    musicNote.classList.remove('paused');
    musicTitle.textContent = `《${track.title}》`;
  }
}

// Audio engine (7-track randomized crossfade holiday playlist)
const sound = new ChristmasSoundEngine((track) => {
  updateTrackDisplay(track, sound.isMuted());
});
let toastTimer: number | null = null;
let blindboxTimer: number | null = null;
let restartConfirming = false;
let restartConfirmTimer: number | null = null;
let currentPosterDataUrl = '';
let lastRenderedNextTier: number | null = null;

function clearRestartConfirm(): void {
  if (!restartConfirming && restartConfirmTimer === null) return;
  restartConfirming = false;
  if (restartConfirmTimer !== null) {
    clearTimeout(restartConfirmTimer);
    restartConfirmTimer = null;
  }
  restartLabel.textContent = '重玩';
  btnRestart.classList.remove('confirming');
}

function showBlindBoxReveal(payload: BlindBoxUnlockPayload): void {
  const cfg = TIERS[payload.tier];
  const isGrandTree = payload.tier === TIERS.length - 1;
  blindboxBadge.textContent = isGrandTree
    ? '🎄 终极圣诞奇迹'
    : payload.isFirstTimeEver
      ? '🏆 首次点亮'
      : '✨ 解锁高阶';
  blindboxImg.src = getAssetUrl(`assets/sprites/tier-${payload.tier}.png`);
  blindboxName.textContent = cfg.name;
  blindboxProgress.textContent = `图鉴 ${payload.unlockedCount}/${payload.totalTiers}`;

  // Restart CSS pop animation cleanly
  blindboxCard.classList.add('hidden');
  void blindboxCard.offsetWidth;
  blindboxCard.classList.remove('hidden');

  if (blindboxTimer !== null) clearTimeout(blindboxTimer);
  blindboxTimer = window.setTimeout(() => {
    blindboxTimer = null;
    blindboxCard.classList.add('hidden');
  }, isGrandTree ? 3200 : 2400);
}

function hideToast(): void {
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  toastEl.classList.add('hidden');
}

function showToast(message: string, durationMs = 1550): void {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastTimer = null;
    toastEl.classList.add('hidden');
  }, durationMs);
}

function renderNextPreview(tier: number): void {
  const ctx = nextCanvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  drawTierSprite(ctx, tier, nextCanvas.width / 2, nextCanvas.height / 2, 0, 1, 1, 34, true);
}

function renderStartPreviewChain(): void {
  const showcaseTiers = [0, 2, 5, 8, 10];
  startPreviewRow.innerHTML = '';
  showcaseTiers.forEach((tier, idx) => {
    const img = document.createElement('img');
    img.src = getAssetUrl(`assets/sprites/tier-${tier}.png`);
    img.alt = TIERS[tier].name;
    img.className = 'preview-icon';
    startPreviewRow.appendChild(img);
    if (idx < showcaseTiers.length - 1) {
      const arrow = document.createElement('span');
      arrow.className = 'preview-arrow';
      arrow.textContent = '›';
      startPreviewRow.appendChild(arrow);
    }
  });
}

function renderGuideModal(unlockedMaxTier: number): void {
  guideGrid.innerHTML = '';
  for (const cfg of TIERS) {
    const card = document.createElement('div');
    const unlocked = cfg.tier <= unlockedMaxTier;
    card.className = `guide-item${unlocked ? ' unlocked' : ' locked'}`;

    const c = document.createElement('canvas');
    c.width = 144;
    c.height = 144;
    const ctx = c.getContext('2d');
    if (ctx) {
      drawTierSprite(ctx, cfg.tier, 72, 72, 0, 1, 1, 52, true);
    }

    const name = document.createElement('div');
    name.className = 'guide-name';
    name.textContent = cfg.name;

    const meta = document.createElement('div');
    meta.className = 'guide-meta';
    meta.textContent = unlocked
      ? `Lv.${cfg.tier + 1} · +${cfg.score}分`
      : `Lv.${cfg.tier + 1} · 待解锁`;

    card.append(c, name, meta);
    guideGrid.appendChild(card);
  }
}

function initCustomGreetingFromUrl(): void {
  const params = new URLSearchParams(window.location.search);
  const from = params.get('from')?.trim();
  const wish = params.get('wish')?.trim();
  if (!from && !wish) return;

  const text = from && wish
    ? `🎅 来自 ${from} 的祝福：${wish}`
    : from
      ? `🎅 ${from} 邀请你来挑战《合成大圣诞树》！`
      : `🎄 ${wish}`;
  greetingBanner.textContent = text;
  greetingBanner.classList.remove('hidden');
}

function getCleanShareUrl(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('from');
  url.searchParams.delete('wish');
  url.hash = '';
  return url.toString();
}

async function openPosterModal(snapshot: GameSnapshot, isGameOver: boolean): Promise<void> {
  resultHeading.textContent = isGameOver ? '🎄 本局结束 · 圣诞战绩海报' : '🎁 你的专属圣诞战绩海报';
  posterImg.style.opacity = '0.2';
  posterLoading.classList.remove('hidden');
  resultModal.classList.remove('hidden');

  try {
    currentPosterDataUrl = await generateChristmasPoster({
      score: snapshot.score,
      bestScore: snapshot.bestScore,
      maxTier: snapshot.maxTier,
      shareUrl: getCleanShareUrl(),
    });
    posterImg.src = currentPosterDataUrl;
    posterImg.style.opacity = '1';
    posterLoading.classList.add('hidden');
  } catch {
    posterLoading.textContent = '海报生成失败，请重试';
  }
}

function syncHud(snapshot: GameSnapshot): void {
  scoreValue.textContent = String(snapshot.score);
  bestValue.textContent = String(snapshot.bestScore);
  if (snapshot.nextTier !== lastRenderedNextTier) {
    lastRenderedNextTier = snapshot.nextTier;
    renderNextPreview(snapshot.nextTier);
  }

  shakeBadge.textContent = String(snapshot.shakesLeft);
  btnShake.disabled = !snapshot.started || snapshot.isGameOver || snapshot.shakesLeft <= 0;

  rerollBadge.textContent = String(snapshot.rerollsLeft);
  btnReroll.disabled = !snapshot.started || snapshot.isGameOver || snapshot.rerollsLeft <= 0;

  btnMagnet.classList.toggle('selecting', snapshot.magnetSelecting);
  btnMagnet.classList.toggle('ready', !snapshot.magnetSelecting && snapshot.magnetCharges > 0);
  if (snapshot.magnetSelecting) {
    magnetText.textContent = '选球中';
  } else if (snapshot.magnetCharges > 0) {
    magnetText.textContent = `磁力×${snapshot.magnetCharges}`;
  } else {
    magnetText.textContent = `${snapshot.magnetProgress}/${snapshot.magnetGoal}`;
  }
  magnetBanner.classList.toggle('hidden', !snapshot.magnetSelecting);

  if (snapshot.feverRemaining > 0 && !snapshot.isGameOver) {
    feverTime.textContent = `${snapshot.feverRemaining.toFixed(1)}s`;
    feverPill.classList.remove('hidden');
  } else {
    feverPill.classList.add('hidden');
  }

  if (snapshot.dangerRatio > 0.04 && !snapshot.isGameOver) {
    const leftSec = Math.max(0.1, (1 - snapshot.dangerRatio) * DANGER_HOLD_SECONDS);
    dangerText.textContent = `即将溢出 ${leftSec.toFixed(1)}s`;
    dangerPill.classList.remove('hidden');
  } else {
    dangerPill.classList.add('hidden');
  }
}

// Create core physics game
const game = new ChristmasMergeGame(gameCanvas, {
  onUpdate: (snapshot) => {
    syncHud(snapshot);
  },
  onDrop: () => {
    clearRestartConfirm();
    sound.playDrop();
  },
  onCollide: (speed, tierA, tierB) => {
    sound.playCollide(speed, tierA, tierB);
  },
  onMerge: (newTier, combo) => {
    sound.playMerge(newTier, combo);
  },
  onMagnetCharged: () => {
    sound.playMagnetCast();
    showToast('🧲 圣诞磁力充能完成！点击顶部「磁力」让同款互吸');
  },
  onMagnetCast: (tier) => {
    sound.playMagnetCast();
    showToast(`🧲 圣诞磁力发动！全场「${TIERS[tier].name}」互相吸引！`);
  },
  onBlindBoxUnlock: (payload) => {
    sound.playBlindBoxReveal();
    showBlindBoxReveal(payload);
  },
  onSleighGift: (rewardText) => {
    sound.playSleighJingle();
    showToast(`🛷 圣诞老人飞过空投：${rewardText}！`);
  },
  onBreezeStart: (dir) => {
    sound.playBreezeChime();
    showToast(dir === 1 ? '🌬️ 一阵暖冬轻风吹向右侧，小挂件动起来啦' : '🌬️ 一阵暖冬轻风吹向左侧，小挂件动起来啦');
  },
  onFeverStart: () => {
    sound.playFeverStart();
    showToast('✨ 3 连击触发「极光双倍时刻 ×2」8 秒！');
  },
  onGrandTree: () => {
    sound.playGrandTreeFanfare();
  },
  onShake: () => {
    sound.playShake();
    showToast('❄️ 圣诞雪橇摇晃了一下盒子！');
  },
  onReroll: (newTier) => {
    sound.playMerge(Math.min(4, newTier), 1);
    showToast(`✨ 已换成：${TIERS[newTier].name}`);
  },
  onGameOver: (snapshot) => {
    clearRestartConfirm();
    sound.playGameOver();
    void openPosterModal(snapshot, true);
  },
  onAtmosphereChange: (level) => {
    snowController.setAtmosphere(level);
  },
  onMeteor: () => {
    sound.playMeteorWhoosh();
  },
  onGrandFireworks: () => {
    sound.playDistantFirework();
  },
});

// Tilt gravity controller (mobile gyroscope + desktop arrow-key preview)
const tilt = new TiltGravityController(
  (tiltX, active) => {
    game.setTiltGravity(tiltX, active);
  },
  () => {
    showToast('🧭 手机端可左右倾斜体验（电脑端按 ← / → 键模拟倾斜）');
  }
);

// Pause physics & audio cleanly when WeChat/tab moves to background
function handleBackgroundPause(): void {
  clearRestartConfirm();
  game.setPaused(true);
  sound.pauseForBackground();
}

function handleForegroundResume(): void {
  game.setPaused(false);
  sound.resumeFromBackground();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    handleBackgroundPause();
  } else {
    handleForegroundResume();
  }
});

window.addEventListener('pagehide', () => {
  handleBackgroundPause();
});

window.addEventListener('pageshow', (e) => {
  if (e.persisted && !document.hidden) {
    handleForegroundResume();
  }
});

gameCanvas.addEventListener('pointerdown', () => {
  clearRestartConfirm();
});

// Render initial UI elements & refresh canvases as soon as 3D assets finish preloading
renderStartPreviewChain();
initCustomGreetingFromUrl();
syncHud(game.getSnapshot());
void preloadGameAssets().then(() => {
  renderStartPreviewChain();
  lastRenderedNextTier = null;
  syncHud(game.getSnapshot());
  if (!guideModal.classList.contains('hidden')) {
    renderGuideModal(game.getUnlockedMaxTier());
  }
});
void preloadAllGameAssets().then(() => {
  if (!guideModal.classList.contains('hidden')) {
    renderGuideModal(game.getUnlockedMaxTier());
  }
});

// Wire UI Controls
btnStart.addEventListener('click', () => {
  clearRestartConfirm();
  sound.unlock();
  startOverlay.classList.add('hidden');
  game.start();
});

btnSound.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  soundIconOn.classList.toggle('hidden', muted);
  soundIconOff.classList.toggle('hidden', !muted);
  soundLabel.textContent = muted ? '静音' : '音效';
  btnSound.classList.toggle('muted', muted);
  updateTrackDisplay(sound.getCurrentTrack(), muted);
  showToast(muted ? '已静音' : `♪ 已开启：《${sound.getCurrentTrack().title}》`);
});

btnNextSong.addEventListener('click', () => {
  const track = sound.nextRandomTrack();
  soundIconOn.classList.remove('hidden');
  soundIconOff.classList.add('hidden');
  soundLabel.textContent = '音效';
  btnSound.classList.remove('muted');
  updateTrackDisplay(track, false);
  showToast(`♪ 渐入切换：《${track.title}》`);
});

btnTilt.addEventListener('click', async () => {
  const res = await tilt.toggle();
  if (res === 'enabled') {
    btnTilt.classList.add('active');
    tiltLabel.textContent = '重力开';
    showToast('🧭 重力倾斜已开启！左右歪斜手机挂件会跟着滚');
  } else if (res === 'disabled') {
    btnTilt.classList.remove('active');
    tiltLabel.textContent = '重力';
    showToast('🧭 已关闭重力倾斜，恢复垂直下落');
  } else {
    btnTilt.classList.remove('active');
    tiltLabel.textContent = '重力';
    showToast('未能获取手机方向权限，请在系统或微信设置中允许动作与方向访问');
  }
});

btnGuide.addEventListener('click', () => {
  clearRestartConfirm();
  renderGuideModal(game.getUnlockedMaxTier());
  guideModal.classList.remove('hidden');
});

btnRestart.addEventListener('click', () => {
  sound.unlock();
  const snapshot = game.getSnapshot();
  if (snapshot.started && !snapshot.isGameOver && snapshot.score > 0 && !restartConfirming) {
    restartConfirming = true;
    restartLabel.textContent = '确认?';
    btnRestart.classList.add('confirming');
    showToast('再点一次「确认?」重新开始');
    if (restartConfirmTimer !== null) clearTimeout(restartConfirmTimer);
    restartConfirmTimer = window.setTimeout(() => {
      clearRestartConfirm();
    }, 3000);
    return;
  }

  clearRestartConfirm();
  startOverlay.classList.add('hidden');
  resultModal.classList.add('hidden');
  game.restart();
  showToast('🎄 已开启新一局！');
});

btnShake.addEventListener('click', () => {
  sound.unlock();
  const used = game.useChristmasShake();
  if (!used) {
    showToast('本局摇一摇次数已用完或盒内为空');
  }
});

btnMagnet.addEventListener('click', () => {
  sound.unlock();
  const res = game.toggleMagnetMode();
  if (res === 'entered') {
    hideToast();
  } else if (res === 'cancelled') {
    showToast('已取消磁力选球');
  } else if (res === 'no-pairs') {
    showToast('场上目前没有相同的挂件可以互吸哦～');
  } else {
    showToast('磁力充能中：每合成 10 次补满 +1 次');
  }
});

blindboxCard.addEventListener('click', () => {
  if (blindboxTimer !== null) {
    clearTimeout(blindboxTimer);
    blindboxTimer = null;
  }
  blindboxCard.classList.add('hidden');
});

btnReroll.addEventListener('click', () => {
  sound.unlock();
  const used = game.useRerollOrnament();
  if (!used) {
    showToast('本局换挂件次数已用完');
  }
});

btnShareNow.addEventListener('click', () => {
  void openPosterModal(game.getSnapshot(), game.getSnapshot().isGameOver);
});

btnPlayAgain.addEventListener('click', () => {
  clearRestartConfirm();
  sound.unlock();
  resultModal.classList.add('hidden');
  startOverlay.classList.add('hidden');
  game.restart();
});

btnDownloadPoster.addEventListener('click', () => {
  if (!currentPosterDataUrl) return;
  const link = document.createElement('a');
  link.href = currentPosterDataUrl;
  link.download = `合成大圣诞树-${game.getSnapshot().score}分.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast('已触发下载（微信内请直接长按海报保存）');
});

btnCopyWish.addEventListener('click', () => {
  wishFeedback.textContent = '';
  wishModal.classList.remove('hidden');
});

btnGenerateWish.addEventListener('click', async () => {
  const from = wishFromInput.value.trim();
  const wish = wishTextInput.value.trim();
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = '';
  if (from) url.searchParams.set('from', from);
  if (wish) url.searchParams.set('wish', wish);
  const finalUrl = url.toString();

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(finalUrl);
      wishFeedback.textContent = '✅ 专属链接已复制，快去微信粘贴发给好友吧！';
      showToast('祝福链接已复制');
    } else {
      throw new Error('Clipboard unavailable');
    }
  } catch {
    wishFeedback.textContent = `请长按复制链接：${finalUrl}`;
  }
});

// Close buttons & backdrop dismiss for modals
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    clearRestartConfirm();
    const targetId = btn.dataset.close;
    if (targetId) {
      document.getElementById(targetId)?.classList.add('hidden');
    }
  });
});

[guideModal, resultModal, wishModal].forEach((modal) => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      clearRestartConfirm();
      modal.classList.add('hidden');
    }
  });
});
