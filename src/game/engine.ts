import Matter from 'matter-js';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  DANGER_HOLD_SECONDS,
  DANGER_Y,
  DROP_Y,
  MAX_TIER,
  TIERS,
} from '../config/tiers';
import { drawTierSprite } from '../graphics/sprites';
import { EffectsManager } from '../graphics/effects';

export const MERGES_FOR_MAGNET = 10;
export const MAX_MAGNET_STOCK = 3;
export const BLIND_BOX_MIN_TIER = 5; // Tier 5 (胖雪人, Lv.6) and above trigger 3D Blind-Box Showcase!

interface OrnamentBody extends Matter.Body {
  ornamentTier?: number;
  spawnedAt?: number;
  hasCollided?: boolean;
  lastSnowPuffAt?: number;
  popScale?: number;
  popVel?: number;
  squash?: number;
  squashVel?: number;
  merging?: boolean;
}

interface BokehMote {
  x: number;
  y: number;
  r: number;
  speedY: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
  hue: 'gold' | 'ice';
}

interface LandingPrediction {
  x: number;
  y: number;
  hitBody: OrnamentBody | null;
  canMerge: boolean;
}

interface FairyBulb {
  x: number;
  y: number;
  tilt: number;
  sagWeight: number;
  core: string;
  glass: string;
  edge: string;
  glow: string;
  scale: number;
}

interface ActiveMagnetState {
  tier: number;
  anchor: OrnamentBody;
  remaining: number;
}

interface SleighEventState {
  dir: 1 | -1;
  progress: number; // 0..1 across screen
  duration: number;
  droppedReward: boolean;
}

interface BreezeEventState {
  dir: 1 | -1;
  remaining: number;
  duration: number;
}

export interface BlindBoxUnlockPayload {
  tier: number;
  isFirstTimeEver: boolean;
  unlockedCount: number;
  totalTiers: number;
}

export interface GameSnapshot {
  score: number;
  bestScore: number;
  nextTier: number;
  maxTier: number;
  shakesLeft: number;
  rerollsLeft: number;
  magnetCharges: number;
  magnetProgress: number; // 0..MERGES_FOR_MAGNET
  magnetGoal: number;
  magnetSelecting: boolean;
  feverRemaining: number;
  dangerRatio: number;
  isGameOver: boolean;
  started: boolean;
}

export interface GameCallbacks {
  onUpdate: (snapshot: GameSnapshot) => void;
  onDrop: (tier: number) => void;
  onCollide: (speed: number, tierA?: number, tierB?: number) => void;
  onMerge: (newTier: number, combo: number, points: number) => void;
  onMagnetCharged: () => void;
  onMagnetCast: (tier: number, pairCount: number) => void;
  onBlindBoxUnlock: (payload: BlindBoxUnlockPayload) => void;
  onSleighGift: (rewardText: string) => void;
  onBreezeStart: (dir: 1 | -1) => void;
  onFeverStart: () => void;
  onGrandTree: () => void;
  onShake: () => void;
  onReroll: (newTier: number) => void;
  onGameOver: (snapshot: GameSnapshot) => void;
  onAtmosphereChange?: (level: 0 | 1 | 2) => void;
  onMeteor?: () => void;
  onGrandFireworks?: () => void;
}

const STORAGE_BEST_KEY = 'xmas_merge_best_v1';
const STORAGE_UNLOCKED_KEY = 'xmas_merge_unlocked_v1';
const FIXED_STEP_MS = 1000 / 60;
const DROP_COOLDOWN_MS = 340;
const INITIAL_SHAKES = 3;
const INITIAL_REROLLS = 3;
const INITIAL_MAGNETS = 1;
const MAGNET_DURATION_SEC = 1.75;
const FEVER_DURATION_SEC = 8.0;
const BASE_GRAVITY = 1.58;
const MAX_TILT_RAD = (38 * Math.PI) / 180;
const FLOOR_Y = BOARD_HEIGHT - 8;

// Random ambient Christmas events every 35–90 seconds
const MIN_EVENT_INTERVAL_SEC = 35;
const MAX_EVENT_INTERVAL_SEC = 90;

function pickNextEventDelay(): number {
  return MIN_EVENT_INTERVAL_SEC + Math.random() * (MAX_EVENT_INTERVAL_SEC - MIN_EVENT_INTERVAL_SEC);
}

function buildFairyGarland(): FairyBulb[] {
  const palette = [
    { core: '#fffdf2', glass: '#ffd966', edge: '#c77c12', glow: 'rgba(255, 214, 102, 0.9)' },
    { core: '#fff0f2', glass: '#ff5268', edge: '#9e1326', glow: 'rgba(255, 92, 114, 0.88)' },
    { core: '#f0fff7', glass: '#4de09d', edge: '#0e784c', glow: 'rgba(84, 232, 164, 0.85)' },
    { core: '#fff9eb', glass: '#ffae42', edge: '#b85a0c', glow: 'rgba(255, 178, 78, 0.88)' },
  ];

  const count = 10;
  const bulbs: FairyBulb[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = 16 + t * (BOARD_WIDTH - 32);
    const localU = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const sag = 4 * localU * (1 - localU);
    const y = 7 + sag * 11;
    const slope = (localU - 0.5) * -0.24;
    const col = palette[i % palette.length];
    bulbs.push({
      x,
      y,
      tilt: slope,
      sagWeight: 2 * localU * (1 - localU),
      ...col,
      scale: i % 2 === 0 ? 1.0 : 0.9,
    });
  }
  return bulbs;
}

const FAIRY_LIGHTS: FairyBulb[] = buildFairyGarland();

export class ChristmasMergeGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private effects = new EffectsManager();

  private engine: Matter.Engine;
  private walls: Matter.Body[] = [];
  private bodies = new Set<OrnamentBody>();
  private pendingMerges: Array<[OrnamentBody, OrnamentBody]> = [];
  private motes: BokehMote[] = [];

  private score = 0;
  private bestScore = 0;
  private maxTierThisRun = 0;
  private unlockedMaxTier = 0;
  private runRevealedTiers = new Set<number>();
  private grandTreeNotified = false;

  private currentTier = 0;
  private nextTier = 1;
  private recentSpawns: number[] = [];

  // Magnet Magic ("圣诞磁力 · 同款互吸")
  private magnetCharges = INITIAL_MAGNETS;
  private magnetProgress = 0;
  private magnetSelecting = false;
  private activeMagnet: ActiveMagnetState | null = null;

  // Fever x2 & Ambient 35–90s Christmas Events
  private feverRemaining = 0;
  private nextEventCountdown = pickNextEventDelay();
  private sleighEvent: SleighEventState | null = null;
  private breezeEvent: BreezeEventState | null = null;

  // Tilt Gravity
  private tiltEnabled = false;
  private targetTiltX = 0;
  private currentTiltX = 0;

  private aimX = BOARD_WIDTH / 2;
  private previewPop = 1;
  private isPointerAiming = false;
  private isDropCancelled = false;
  private activePointerId: number | null = null;
  private cleanupInputListeners: (() => void) | null = null;
  private canDrop = true;
  private dropReadyAt = 0;
  private shakesLeft = INITIAL_SHAKES;
  private rerollsLeft = INITIAL_REROLLS;

  private lastMergeTime = 0;
  private comboCount = 0;
  private dangerElapsed = 0;
  private nervousBodies = new Set<OrnamentBody>();

  // Sensory & Tactile Polish State
  private hitStopRemaining = 0;
  private garlandSway = 0;
  private garlandSwayVel = 0;
  private atmosphereLevel: 0 | 1 | 2 = 0;

  private started = false;
  private isGameOver = false;
  private paused = false;
  private pausedAt = 0;
  private rafId = 0;
  private lastFrameTime = 0;
  private physicsAccumulator = 0;
  private pulseClock = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.bestScore = this.loadNumber(STORAGE_BEST_KEY, 0);
    this.unlockedMaxTier = this.loadNumber(STORAGE_UNLOCKED_KEY, 0);

    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: BASE_GRAVITY, scale: 0.001 },
      positionIterations: 8,
      velocityIterations: 6,
    });

    this.initMotes();
    this.setupWalls();
    this.setupCollisionHandler();
    this.setupCanvasResolution();
    this.setupInputListeners();

    this.resetBoard(false);
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private initMotes(): void {
    this.motes = Array.from({ length: 22 }, (_, idx) => ({
      x: Math.random() * BOARD_WIDTH,
      y: Math.random() * BOARD_HEIGHT,
      r: 1.1 + Math.random() * 2.4,
      speedY: 7 + Math.random() * 14,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.12 + Math.random() * 0.24,
      hue: idx % 3 === 0 ? 'gold' : 'ice',
    }));
  }

  private blastMotes(x: number, y: number, radius: number): void {
    const blastRange = Math.max(96, radius * 2.8);
    for (const m of this.motes) {
      const dx = m.x - x;
      const dy = m.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist >= blastRange) continue;

      let nx: number;
      let ny: number;
      if (dist < 0.001) {
        const randAng = Math.random() * Math.PI * 2;
        nx = Math.cos(randAng);
        ny = Math.sin(randAng);
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }

      const falloff = 1 - dist / blastRange;
      const impulse = (115 + radius * 2.4) * (0.35 + 0.65 * falloff);
      m.vx += nx * impulse;
      m.vy += ny * impulse;

      const speed = Math.hypot(m.vx, m.vy);
      const maxSpeed = 340;
      if (speed > maxSpeed) {
        m.vx = (m.vx / speed) * maxSpeed;
        m.vy = (m.vy / speed) * maxSpeed;
      }
    }
  }

  private computeAtmosphereLevel(maxTier: number): 0 | 1 | 2 {
    if (maxTier >= 10) return 2;
    if (maxTier >= 8) return 1;
    return 0;
  }

  private kickGarlandSway(sourceX: number, strength: number): void {
    const dir =
      Math.abs(sourceX - BOARD_WIDTH / 2) < 8
        ? Math.random() < 0.5
          ? 1
          : -1
        : sourceX < BOARD_WIDTH / 2
          ? 1
          : -1;
    this.garlandSwayVel += dir * strength;
  }

  private loadNumber(key: string, fallback: number): number {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? Number(raw) : NaN;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  private saveNumber(key: string, value: number): void {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Ignore storage quota or private mode errors
    }
  }

  public getUnlockedMaxTier(): number {
    return Math.max(this.unlockedMaxTier, this.maxTierThisRun);
  }

  public getSnapshot(): GameSnapshot {
    return {
      score: this.score,
      bestScore: this.bestScore,
      nextTier: this.nextTier,
      maxTier: this.maxTierThisRun,
      shakesLeft: this.shakesLeft,
      rerollsLeft: this.rerollsLeft,
      magnetCharges: this.magnetCharges,
      magnetProgress: this.magnetProgress,
      magnetGoal: MERGES_FOR_MAGNET,
      magnetSelecting: this.magnetSelecting,
      feverRemaining: this.feverRemaining,
      dangerRatio: Math.min(1, this.dangerElapsed / DANGER_HOLD_SECONDS),
      isGameOver: this.isGameOver,
      started: this.started,
    };
  }

  private emitSnapshot(): void {
    this.callbacks.onUpdate(this.getSnapshot());
  }

  private setupCanvasResolution(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(BOARD_WIDTH * dpr);
    this.canvas.height = Math.round(BOARD_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private setupWalls(): void {
    const thickness = 50;
    const wallOptions: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      restitution: 0.18,
      friction: 0.16,
      label: 'wall',
    };

    const floor = Matter.Bodies.rectangle(
      BOARD_WIDTH / 2,
      FLOOR_Y + thickness / 2,
      BOARD_WIDTH + thickness * 2,
      thickness,
      { ...wallOptions, label: 'floor' }
    );
    const leftWall = Matter.Bodies.rectangle(
      -thickness / 2,
      BOARD_HEIGHT / 2,
      thickness,
      BOARD_HEIGHT * 2,
      { ...wallOptions, label: 'side-wall' }
    );
    const rightWall = Matter.Bodies.rectangle(
      BOARD_WIDTH + thickness / 2,
      BOARD_HEIGHT / 2,
      thickness,
      BOARD_HEIGHT * 2,
      { ...wallOptions, label: 'side-wall' }
    );

    this.walls = [floor, leftWall, rightWall];
    Matter.Composite.add(this.engine.world, this.walls);
  }

  /**
   * Returns a map of tier -> count for tiers that currently have >= 2 ornaments on board
   */
  private getMagnetizableTiers(): Set<number> {
    const counts = new Map<number, number>();
    for (const b of this.bodies) {
      if (b.ornamentTier === undefined || b.merging) continue;
      counts.set(b.ornamentTier, (counts.get(b.ornamentTier) ?? 0) + 1);
    }
    const result = new Set<number>();
    for (const [tier, count] of counts.entries()) {
      if (count >= 2) result.add(tier);
    }
    return result;
  }

  public toggleMagnetMode(): 'entered' | 'cancelled' | 'no-charges' | 'no-pairs' {
    if (!this.started || this.isGameOver) return 'no-charges';
    if (this.magnetSelecting) {
      this.magnetSelecting = false;
      this.emitSnapshot();
      return 'cancelled';
    }
    if (this.magnetCharges <= 0) return 'no-charges';
    if (this.getMagnetizableTiers().size === 0) return 'no-pairs';

    this.magnetSelecting = true;
    this.clearPointerDrag();
    this.emitSnapshot();
    return 'entered';
  }

  public cancelMagnetMode(): void {
    if (this.magnetSelecting) {
      this.magnetSelecting = false;
      this.emitSnapshot();
    }
  }

  private tryCastMagnetAt(boardX: number, boardY: number): boolean {
    const validTiers = this.getMagnetizableTiers();
    let bestBody: OrnamentBody | null = null;
    let bestDist = Infinity;

    for (const b of this.bodies) {
      const t = b.ornamentTier;
      if (t === undefined || b.merging || !validTiers.has(t)) continue;
      const r = TIERS[t].radius;
      const dist = Math.hypot(boardX - b.position.x, boardY - b.position.y);
      // Generous finger tap hitbox (+12px tolerance)
      if (dist <= r + 12 && dist < bestDist) {
        bestDist = dist;
        bestBody = b;
      }
    }

    if (!bestBody || bestBody.ornamentTier === undefined) {
      return false;
    }

    const tier = bestBody.ornamentTier;
    const peers = Array.from(this.bodies).filter((b) => b.ornamentTier === tier && !b.merging);
    if (peers.length < 2) return false;

    this.magnetCharges = Math.max(0, this.magnetCharges - 1);
    this.magnetSelecting = false;
    this.activeMagnet = {
      tier,
      anchor: bestBody,
      remaining: MAGNET_DURATION_SEC,
    };

    // Give every same-tier ornament an initial playful hop so they tumble cleanly over blockers
    for (const peer of peers) {
      if (peer !== bestBody) {
        Matter.Body.applyForce(peer, peer.position, {
          x: 0,
          y: -0.045 * peer.mass,
        });
      }
      peer.squashVel = (peer.squashVel ?? 0) + 1.8;
    }

    this.effects.triggerShake(0.22, 4);
    this.callbacks.onMagnetCast(tier, peers.length);
    this.emitSnapshot();
    return true;
  }

  /**
   * Board-Aware Smart Weighted Spawner:
   * Preserves authentic randomness while gently nudging odds toward helpful, reachable merges
   * on the top layer and easing heavy-piece pressure when the board gets tall.
   */
  private pickSmartSpawnTier(excludeTier?: number): number {
    const spawnable = [0, 1, 2, 3, 4];
    const weights = spawnable.map((t) => TIERS[t].spawnWeight);

    let minTopY = BOARD_HEIGHT;
    const totalCounts = [0, 0, 0, 0, 0];
    const exposedCounts = [0, 0, 0, 0, 0];
    const bodyList = Array.from(this.bodies);

    for (const b of bodyList) {
      const bt = b.ornamentTier;
      if (bt === undefined || b.merging) continue;
      const br = TIERS[bt].radius;
      const topY = b.position.y - br;
      if (topY < minTopY) minTopY = topY;

      if (bt >= 0 && bt <= 4) {
        totalCounts[bt] += 1;
        let blocked = false;
        for (const other of bodyList) {
          if (other === b || other.ornamentTier === undefined || other.merging) continue;
          const or = TIERS[other.ornamentTier].radius;
          if (other.position.y < b.position.y - br * 0.25) {
            if (Math.abs(other.position.x - b.position.x) < (br + or) * 0.68) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          exposedCounts[bt] += 1;
        }
      }
    }

    const isCrowded = bodyList.length >= 11 || minTopY < 215;

    for (let t = 0; t <= 4; t++) {
      if (exposedCounts[t] > 0) {
        const lonelyBoost = totalCounts[t] % 2 === 1 ? (isCrowded ? 1.8 : 1.55) : 1.18;
        weights[t] *= lonelyBoost;
      }
    }

    if (isCrowded) {
      if (exposedCounts[3] === 0) weights[3] *= 0.55;
      if (exposedCounts[4] === 0) weights[4] *= 0.35;
      weights[0] *= 1.12;
      weights[1] *= 1.12;
    }

    const len = this.recentSpawns.length;
    if (len >= 2 && this.recentSpawns[len - 1] === this.recentSpawns[len - 2]) {
      const streakTier = this.recentSpawns[len - 1];
      if (streakTier >= 0 && streakTier <= 4) {
        weights[streakTier] *= 0.35;
      }
    }

    if (excludeTier !== undefined && excludeTier >= 0 && excludeTier <= 4) {
      weights[excludeTier] = 0;
    }

    const rawTotal = weights.reduce((a, b) => a + b, 0);
    if (rawTotal > 0) {
      const cap = rawTotal * 0.48;
      for (let i = 0; i < weights.length; i++) {
        if (weights[i] > cap) weights[i] = cap;
      }
    }

    const finalTotal = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * finalTotal;
    let chosen = 0;
    for (let i = 0; i < weights.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosen = spawnable[i];
        break;
      }
    }

    this.recentSpawns.push(chosen);
    if (this.recentSpawns.length > 6) this.recentSpawns.shift();
    return chosen;
  }

  private triggerJellySquash(body: OrnamentBody, impactSpeed: number): void {
    if (body.ornamentTier === undefined) return;
    const impulse = Math.min(0.14, impactSpeed * 0.014);
    body.squashVel = (body.squashVel ?? 0) - impulse * 18;
  }

  private setupCollisionHandler(): void {
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      if (this.isGameOver) return;

      const now = performance.now();
      let strongestImpact = 0;
      let strongestTierA: number | undefined;
      let strongestTierB: number | undefined;

      for (const pair of event.pairs) {
        const a = pair.bodyA as OrnamentBody;
        const b = pair.bodyB as OrnamentBody;

        if (a.ornamentTier !== undefined) a.hasCollided = true;
        if (b.ornamentTier !== undefined) b.hasCollided = true;

        const dvx = a.velocity.x - b.velocity.x;
        const dvy = a.velocity.y - b.velocity.y;
        const relSpeed = Math.hypot(dvx, dvy);
        if (relSpeed > strongestImpact) {
          strongestImpact = relSpeed;
          strongestTierA = a.ornamentTier;
          strongestTierB = b.ornamentTier;
        }

        if (relSpeed > 1.8) {
          if (
            a.label === 'floor' &&
            b.ornamentTier !== undefined &&
            b.ornamentTier >= 5 &&
            now - (b.lastSnowPuffAt ?? 0) > 140
          ) {
            b.lastSnowPuffAt = now;
            this.effects.spawnSnowPuff(b.position.x, FLOOR_Y, TIERS[b.ornamentTier].radius);
          } else if (
            b.label === 'floor' &&
            a.ornamentTier !== undefined &&
            a.ornamentTier >= 5 &&
            now - (a.lastSnowPuffAt ?? 0) > 140
          ) {
            a.lastSnowPuffAt = now;
            this.effects.spawnSnowPuff(a.position.x, FLOOR_Y, TIERS[a.ornamentTier].radius);
          }
        }

        if (relSpeed > 2.2) {
          this.triggerJellySquash(a, relSpeed);
          this.triggerJellySquash(b, relSpeed);
        }

        if (
          a.ornamentTier !== undefined &&
          b.ornamentTier !== undefined &&
          a.ornamentTier === b.ornamentTier &&
          !a.merging &&
          !b.merging
        ) {
          a.merging = true;
          b.merging = true;
          this.pendingMerges.push([a, b]);
        }
      }

      if (strongestImpact > 1.8) {
        this.callbacks.onCollide(strongestImpact, strongestTierA, strongestTierB);
      }
    });
  }

  private clientToBoard(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2 };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_WIDTH,
      y: ((clientY - rect.top) / rect.height) * BOARD_HEIGHT,
    };
  }

  private isPointerOutsideCancelZone(clientY: number): boolean {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    return clientY < rect.top - 12 || clientY > rect.bottom + 14;
  }

  private clearPointerDrag(): void {
    if (this.activePointerId !== null) {
      try {
        this.canvas.releasePointerCapture(this.activePointerId);
      } catch {
        // Ignore if capture is not active or unsupported
      }
    }
    this.isPointerAiming = false;
    this.isDropCancelled = false;
    this.activePointerId = null;
  }

  private clampAimX(x: number, tier: number): number {
    const margin = TIERS[tier].radius + 6;
    return Math.max(margin, Math.min(BOARD_WIDTH - margin, x));
  }

  private setupInputListeners(): void {
    const onPointerDown = (e: PointerEvent) => {
      if (!this.started || this.isGameOver || this.paused) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();

      const pt = this.clientToBoard(e.clientX, e.clientY);

      // In Magnet Selection Mode, tapping any glowing same-tier ornament triggers Magnet Magic!
      if (this.magnetSelecting) {
        const hit = this.tryCastMagnetAt(pt.x, pt.y);
        if (!hit) {
          // Tapping empty space cancels selection politely
          this.magnetSelecting = false;
          this.emitSnapshot();
        }
        return;
      }

      this.activePointerId = e.pointerId;
      this.isPointerAiming = true;
      this.isDropCancelled = false;
      this.aimX = this.clampAimX(pt.x, this.currentTier);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.started || this.isGameOver || this.paused || this.magnetSelecting) return;
      const pt = this.clientToBoard(e.clientX, e.clientY);
      if (this.isPointerAiming && (this.activePointerId === null || e.pointerId === this.activePointerId)) {
        e.preventDefault();
        this.isDropCancelled = this.isPointerOutsideCancelZone(e.clientY);
        this.aimX = this.clampAimX(pt.x, this.currentTier);
      } else if (e.pointerType === 'mouse' && e.target === this.canvas) {
        this.aimX = this.clampAimX(pt.x, this.currentTier);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.started || this.isGameOver || this.paused || this.magnetSelecting) return;
      if (!this.isPointerAiming) return;
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      e.preventDefault();

      const cancelled = this.isDropCancelled || this.isPointerOutsideCancelZone(e.clientY);
      this.clearPointerDrag();

      if (cancelled) {
        return;
      }

      const pt = this.clientToBoard(e.clientX, e.clientY);
      this.aimX = this.clampAimX(pt.x, this.currentTier);
      this.tryDropCurrent();
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      this.clearPointerDrag();
    };

    const preventTouchScroll = (e: TouchEvent) => {
      if (this.started && !this.isGameOver) {
        e.preventDefault();
      }
    };

    this.canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: false });
    window.addEventListener('pointercancel', onPointerCancel);
    this.canvas.addEventListener('touchmove', preventTouchScroll, { passive: false });

    this.cleanupInputListeners = () => {
      this.canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      this.canvas.removeEventListener('touchmove', preventTouchScroll);
    };
  }

  public setPaused(paused: boolean): void {
    if (paused) {
      const wasAiming = this.isPointerAiming || this.isDropCancelled;
      if (!this.paused) {
        this.pausedAt = performance.now();
      }
      this.paused = true;
      this.clearPointerDrag();
      if (wasAiming) {
        this.render();
      }
      return;
    }

    const now = performance.now();
    if (this.paused && this.pausedAt > 0) {
      const pauseDelta = Math.max(0, now - this.pausedAt);
      for (const body of this.bodies) {
        if (body.spawnedAt !== undefined) {
          body.spawnedAt += pauseDelta;
        }
      }
    }
    this.paused = false;
    this.pausedAt = 0;
    this.lastFrameTime = now;
    this.physicsAccumulator = 0;
  }

  public start(): void {
    if (!this.started) {
      this.started = true;
      this.nextEventCountdown = pickNextEventDelay();
      this.emitSnapshot();
    }
  }

  public restart(): void {
    this.resetBoard(true);
  }

  private resetBoard(alreadyStarted: boolean): void {
    for (const body of this.bodies) {
      Matter.Composite.remove(this.engine.world, body);
    }
    this.bodies.clear();
    this.pendingMerges = [];
    this.effects.clear();

    this.score = 0;
    this.maxTierThisRun = 0;
    this.runRevealedTiers.clear();
    this.grandTreeNotified = false;
    this.shakesLeft = INITIAL_SHAKES;
    this.rerollsLeft = INITIAL_REROLLS;
    this.magnetCharges = INITIAL_MAGNETS;
    this.magnetProgress = 0;
    this.magnetSelecting = false;
    this.activeMagnet = null;
    this.recentSpawns = [];
    this.feverRemaining = 0;
    this.sleighEvent = null;
    this.breezeEvent = null;
    this.nextEventCountdown = pickNextEventDelay();
    this.comboCount = 0;
    this.lastMergeTime = 0;
    this.dangerElapsed = 0;
    this.nervousBodies.clear();
    this.hitStopRemaining = 0;
    this.garlandSway = 0;
    this.garlandSwayVel = 0;
    this.atmosphereLevel = 0;
    for (const m of this.motes) {
      m.vx = 0;
      m.vy = 0;
    }
    this.isGameOver = false;
    this.started = alreadyStarted;

    this.currentTier = 0;
    this.nextTier = this.pickSmartSpawnTier();
    this.aimX = BOARD_WIDTH / 2;
    this.previewPop = 1;
    this.clearPointerDrag();
    this.canDrop = true;
    this.dropReadyAt = 0;

    this.callbacks.onAtmosphereChange?.(0);
    this.emitSnapshot();
  }

  private createOrnamentBody(tier: number, x: number, y: number, popInitial = 1, popVel = 0): OrnamentBody {
    const r = TIERS[tier].radius;
    const clampedX = Math.max(r + 3, Math.min(BOARD_WIDTH - r - 3, x));
    const clampedY = Math.min(FLOOR_Y - r, y);

    const body = Matter.Bodies.circle(clampedX, clampedY, r, {
      restitution: 0.16,
      friction: 0.08,
      frictionStatic: 0.14,
      frictionAir: 0.004,
      density: 0.0012 + tier * 0.00018,
      slop: 0.02,
      label: `tier-${tier}`,
    }) as OrnamentBody;

    body.ornamentTier = tier;
    body.spawnedAt = performance.now();
    body.hasCollided = false;
    body.popScale = popInitial;
    body.popVel = popVel;
    body.squash = 0;
    body.squashVel = 0;
    body.merging = false;

    this.bodies.add(body);
    Matter.Composite.add(this.engine.world, body);
    return body;
  }

  private tryDropCurrent(): void {
    if (!this.canDrop || this.isGameOver || this.magnetSelecting) return;

    const tier = this.currentTier;
    const x = this.clampAimX(this.aimX, tier);
    const body = this.createOrnamentBody(tier, x, DROP_Y, 1, 0);
    body.squash = 0.07;
    Matter.Body.setVelocity(body, { x: (Math.random() - 0.5) * 0.18, y: 1.8 });

    this.callbacks.onDrop(tier);

    this.canDrop = false;
    this.dropReadyAt = performance.now() + DROP_COOLDOWN_MS;
    this.currentTier = this.nextTier;
    this.nextTier = this.pickSmartSpawnTier();
    this.previewPop = 0.72;
    this.aimX = this.clampAimX(this.aimX, this.currentTier);
    this.emitSnapshot();
  }

  public useChristmasShake(): boolean {
    if (!this.started || this.isGameOver || this.shakesLeft <= 0 || this.bodies.size === 0) {
      return false;
    }

    this.shakesLeft -= 1;
    for (const body of this.bodies) {
      const fx = (Math.random() - 0.5) * 0.095 * body.mass;
      const fy = -(0.048 + Math.random() * 0.04) * body.mass;
      Matter.Body.applyForce(body, body.position, { x: fx, y: fy });
      body.squashVel = (body.squashVel ?? 0) + 1.8;
    }
    this.effects.triggerShake(0.32, 7);
    this.garlandSwayVel += (Math.random() < 0.5 ? 1 : -1) * 5.5;
    this.callbacks.onShake();
    this.emitSnapshot();
    return true;
  }

  public setTiltGravity(tiltX: number, enabled: boolean): void {
    this.tiltEnabled = enabled;
    this.targetTiltX = enabled ? Math.max(-1, Math.min(1, tiltX)) : 0;
  }

  private applyTiltedGravity(): void {
    this.currentTiltX += (this.targetTiltX - this.currentTiltX) * 0.14;
    if (Math.abs(this.currentTiltX) < 0.002 && this.targetTiltX === 0) {
      this.currentTiltX = 0;
    }
    const angle = this.currentTiltX * MAX_TILT_RAD;
    this.engine.gravity.x = Math.sin(angle) * BASE_GRAVITY;
    this.engine.gravity.y = Math.cos(angle) * BASE_GRAVITY;
  }

  public useRerollOrnament(): boolean {
    if (!this.started || this.isGameOver || this.rerollsLeft <= 0 || !this.canDrop) {
      return false;
    }

    this.rerollsLeft -= 1;
    this.currentTier = this.pickSmartSpawnTier(this.currentTier);
    this.previewPop = 0.62;
    this.aimX = this.clampAimX(this.aimX, this.currentTier);
    this.callbacks.onReroll(this.currentTier);
    this.emitSnapshot();
    return true;
  }

  private predictLanding(startX: number, tier: number): LandingPrediction {
    const r = TIERS[tier].radius;
    const angle = this.currentTiltX * MAX_TILT_RAD;
    const dirX = Math.sin(angle);
    const dirY = Math.cos(angle);

    let bestT = (FLOOR_Y - r - DROP_Y) / Math.max(0.25, dirY);
    if (dirX > 0.001) {
      const wallT = (BOARD_WIDTH - r - 3 - startX) / dirX;
      if (wallT > 0 && wallT < bestT) bestT = wallT;
    } else if (dirX < -0.001) {
      const wallT = (r + 3 - startX) / dirX;
      if (wallT > 0 && wallT < bestT) bestT = wallT;
    }

    let hitBody: OrnamentBody | null = null;

    for (const body of this.bodies) {
      const bt = body.ornamentTier;
      if (bt === undefined || body.merging) continue;
      if (body.position.y <= DROP_Y + 4) continue;
      const br = TIERS[bt].radius;
      const sumR = r + br;

      const ocX = startX - body.position.x;
      const ocY = DROP_Y - body.position.y;
      const b = ocX * dirX + ocY * dirY;
      const c = ocX * ocX + ocY * ocY - sumR * sumR;
      const disc = b * b - c;
      if (disc < 0) continue;

      const t = -b - Math.sqrt(disc);
      if (t >= 0 && t < bestT) {
        bestT = t;
        hitBody = body;
      }
    }

    const landX = Math.max(r + 3, Math.min(BOARD_WIDTH - r - 3, startX + dirX * bestT));
    const landY = Math.max(DROP_Y, Math.min(FLOOR_Y - r, DROP_Y + dirY * bestT));

    return {
      x: landX,
      y: landY,
      hitBody,
      canMerge: hitBody !== null && hitBody.ornamentTier === tier,
    };
  }

  /**
   * Physics step helper:
   * 1. Active Christmas Magnet Magic pulling same-tier ornaments energetically together!
   * 2. Gentle warm Christmas breeze nudging only tiny light ornaments (Tier 0–2) during breeze events!
   * 3. Subtle near-contact twin magnet assist so touching twins never stall 2px apart!
   */
  private applyMagicAndWeatherForces(): void {
    // 1. Active Magnet Magic Storm
    if (this.activeMagnet) {
      const { tier, anchor } = this.activeMagnet;
      const peers = Array.from(this.bodies).filter((b) => b.ornamentTier === tier && !b.merging);
      if (peers.length < 2) {
        this.activeMagnet = null;
      } else {
        const target = this.bodies.has(anchor) && !anchor.merging ? anchor : peers[0];
        this.activeMagnet.anchor = target;

        for (const peer of peers) {
          if (peer === target) continue;
          const dx = target.position.x - peer.position.x;
          const dy = target.position.y - peer.position.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 2) {
            const nx = dx / dist;
            const ny = dy / dist;
            // Strong smooth magnetic pull + slight lift to roll cleanly over obstacles, capped for anti-tunneling
            const forceMag = 0.0046 * peer.mass;
            Matter.Body.applyForce(peer, peer.position, {
              x: nx * forceMag,
              y: ny * forceMag - 0.0012 * peer.mass,
            });
            // Subtle reciprocal pull on anchor so both meet halfway dynamically
            Matter.Body.applyForce(target, target.position, {
              x: -nx * 0.0018 * target.mass,
              y: -ny * 0.0014 * target.mass,
            });
            // Clamp max speed to guarantee zero tunneling through walls or ornaments
            const maxSpeed = 12;
            const spd = Math.hypot(peer.velocity.x, peer.velocity.y);
            if (spd > maxSpeed) {
              Matter.Body.setVelocity(peer, {
                x: (peer.velocity.x / spd) * maxSpeed,
                y: (peer.velocity.y / spd) * maxSpeed,
              });
            }
          }
        }
      }
    }

    // 2. Gentle Christmas Breeze Event (only playfully nudges light small ornaments Tier 0–2!)
    if (this.breezeEvent) {
      const strength = 0.00052 * this.breezeEvent.dir;
      for (const b of this.bodies) {
        const t = b.ornamentTier;
        if (t === undefined || t > 2 || !b.hasCollided) continue;
        // Smaller ornaments catch more breeze (Tier 0 > Tier 1 > Tier 2)
        const factor = 1.25 - t * 0.35;
        Matter.Body.applyForce(b, b.position, {
          x: strength * factor * b.mass,
          y: 0,
        });
      }
    }

    // 3. Subtle near-contact twin snap assist
    const list = Array.from(this.bodies);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.merging || a.ornamentTier === undefined) continue;
      const ra = TIERS[a.ornamentTier].radius;

      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.merging || b.ornamentTier !== a.ornamentTier) continue;

        const dx = b.position.x - a.position.x;
        const dy = b.position.y - a.position.y;
        const dist = Math.hypot(dx, dy);
        const gap = dist - ra * 2;

        const maxGap = 10;
        if (gap > 0 && gap < maxGap && dist > 1) {
          const pull = ((maxGap - gap) / maxGap) * 0.00056;
          const nx = dx / dist;
          const ny = dy / dist;
          Matter.Body.applyForce(a, a.position, { x: nx * pull * a.mass, y: ny * pull * a.mass });
          Matter.Body.applyForce(b, b.position, { x: -nx * pull * b.mass, y: -ny * pull * b.mass });
        }
      }
    }
  }

  private advanceMagnetCharge(): void {
    if (this.magnetCharges >= MAX_MAGNET_STOCK) return;
    this.magnetProgress += 1;
    if (this.magnetProgress >= MERGES_FOR_MAGNET) {
      this.magnetProgress = 0;
      this.magnetCharges = Math.min(MAX_MAGNET_STOCK, this.magnetCharges + 1);
      this.callbacks.onMagnetCharged();
    }
  }

  private updateAmbientChristmasEvents(dt: number): void {
    if (!this.started || this.isGameOver) return;

    // Update active Sleigh flyby
    if (this.sleighEvent) {
      this.sleighEvent.progress += dt / this.sleighEvent.duration;
      if (!this.sleighEvent.droppedReward && this.sleighEvent.progress >= 0.48) {
        this.sleighEvent.droppedReward = true;
        this.grantSleighAirdropReward();
      }
      if (this.sleighEvent.progress >= 1) {
        this.sleighEvent = null;
      }
    }

    // Update active Gentle Breeze
    if (this.breezeEvent) {
      this.breezeEvent.remaining -= dt;
      if (this.breezeEvent.remaining <= 0) {
        this.breezeEvent = null;
      }
    }

    // Tick 35–90s random event timer when no event is active
    if (!this.sleighEvent && !this.breezeEvent && this.bodies.size >= 3) {
      this.nextEventCountdown -= dt;
      if (this.nextEventCountdown <= 0) {
        this.nextEventCountdown = pickNextEventDelay();
        // 55% Santa's Sleigh Airdrop, 45% Gentle Winter Breeze
        if (Math.random() < 0.55) {
          this.sleighEvent = {
            dir: Math.random() < 0.5 ? 1 : -1,
            progress: 0,
            duration: 3.6,
            droppedReward: false,
          };
        } else {
          const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
          this.breezeEvent = {
            dir,
            remaining: 4.5,
            duration: 4.5,
          };
          this.callbacks.onBreezeStart(dir);
        }
      }
    }
  }

  private grantSleighAirdropReward(): void {
    const roll = Math.random();
    let rewardText = '';
    if (roll < 0.36 && this.magnetCharges < MAX_MAGNET_STOCK) {
      this.magnetCharges += 1;
      rewardText = '+1 次 🧲 圣诞磁力';
    } else if (roll < 0.65) {
      this.rerollsLeft += 1;
      rewardText = '+1 次 ✨ 换挂件';
    } else if (roll < 0.85) {
      this.shakesLeft += 1;
      rewardText = '+1 次 ❄️ 摇一摇';
    } else {
      this.feverRemaining = Math.max(this.feverRemaining, FEVER_DURATION_SEC);
      rewardText = '8 秒 ✨ 极光双倍 ×2';
    }

    // Sparkling gold shower at upper center where Santa passed!
    this.effects.spawnMergeBurst(BOARD_WIDTH / 2, 54, 0, 0, 1);
    this.callbacks.onSleighGift(rewardText);
    this.emitSnapshot();
  }

  private processPendingMerges(now: number): void {
    if (this.pendingMerges.length === 0) return;
    const queue = this.pendingMerges.splice(0, this.pendingMerges.length);

    for (const [a, b] of queue) {
      if (!this.bodies.has(a) || !this.bodies.has(b)) continue;
      const tier = a.ornamentTier ?? 0;

      // If this merge fulfilled our active Magnet spell, let the storm finish cleanly!
      if (this.activeMagnet && this.activeMagnet.tier === tier) {
        this.activeMagnet.remaining = Math.min(this.activeMagnet.remaining, 0.25);
      }

      const mx = (a.position.x + b.position.x) / 2;
      const my = (a.position.y + b.position.y) / 2;

      Matter.Composite.remove(this.engine.world, a);
      Matter.Composite.remove(this.engine.world, b);
      this.bodies.delete(a);
      this.bodies.delete(b);

      if (now - this.lastMergeTime <= 1350) {
        this.comboCount = Math.min(8, this.comboCount + 1);
      } else {
        this.comboCount = 1;
      }
      this.lastMergeTime = now;

      if (this.comboCount >= 3) {
        const wasActive = this.feverRemaining > 0;
        this.feverRemaining = FEVER_DURATION_SEC;
        if (!wasActive) {
          this.callbacks.onFeverStart();
        }
        if (!wasActive || this.comboCount === 3) {
          this.effects.spawnShootingStar(BOARD_WIDTH);
          this.callbacks.onMeteor?.();
        }
      }

      const feverMult = this.feverRemaining > 0 ? 2 : 1;

      if (tier < MAX_TIER) {
        const nextTier = tier + 1;
        const mergedBody = this.createOrnamentBody(nextTier, mx, my, 0.56, 7.2);
        mergedBody.hasCollided = true;
        mergedBody.squashVel = -2.1;

        this.blastMotes(mergedBody.position.x, mergedBody.position.y, TIERS[nextTier].radius);
        if (nextTier >= 5) {
          const hitStopDuration = nextTier >= 8 ? 0.055 : 0.042;
          this.hitStopRemaining = Math.max(this.hitStopRemaining, hitStopDuration);
          this.kickGarlandSway(mergedBody.position.x, 2.8);
        }

        const pushRadius = TIERS[nextTier].radius * 2.1;
        for (const other of this.bodies) {
          if (other === mergedBody) continue;
          const dx = other.position.x - mergedBody.position.x;
          const dy = other.position.y - mergedBody.position.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < pushRadius) {
            const strength = ((pushRadius - dist) / pushRadius) * 0.0075 * other.mass;
            Matter.Body.applyForce(other, other.position, {
              x: (dx / dist) * strength,
              y: (dy / dist) * strength - 0.002 * other.mass,
            });
          }
        }

        const basePoints = TIERS[nextTier].score;
        const points = Math.round(basePoints * (1 + (this.comboCount - 1) * 0.25) * feverMult);
        this.advanceMagnetCharge();

        // Check if this is a high-tier 3D Blind-Box Showcase reveal!
        const prevUnlockedEver = this.unlockedMaxTier;
        const shouldRevealBlindBox =
          nextTier >= BLIND_BOX_MIN_TIER && !this.runRevealedTiers.has(nextTier);

        this.addScore(points, nextTier);

        this.effects.spawnMergeBurst(mergedBody.position.x, mergedBody.position.y, nextTier, points, this.comboCount);
        this.callbacks.onMerge(nextTier, this.comboCount, points);

        if (shouldRevealBlindBox) {
          this.runRevealedTiers.add(nextTier);
          this.callbacks.onBlindBoxUnlock({
            tier: nextTier,
            isFirstTimeEver: nextTier > prevUnlockedEver,
            unlockedCount: Math.min(TIERS.length, this.getUnlockedMaxTier() + 1),
            totalTiers: TIERS.length,
          });
        }

        if (nextTier === MAX_TIER) {
          this.effects.spawnGrandCelebration(BOARD_WIDTH, BOARD_HEIGHT);
          this.effects.spawnDistantFireworks(BOARD_WIDTH, BOARD_HEIGHT);
          this.callbacks.onGrandFireworks?.();
          if (!this.grandTreeNotified) {
            this.grandTreeNotified = true;
            this.callbacks.onGrandTree();
          }
        }
      } else {
        const points = 4096 * feverMult;
        this.blastMotes(mx, my, TIERS[MAX_TIER].radius);
        this.hitStopRemaining = Math.max(this.hitStopRemaining, 0.055);
        this.kickGarlandSway(mx, 2.8);
        this.addScore(points, MAX_TIER);
        this.effects.spawnMergeBurst(mx, my, MAX_TIER, points, this.comboCount);
        this.effects.spawnGrandCelebration(BOARD_WIDTH, BOARD_HEIGHT);
        this.effects.spawnDistantFireworks(BOARD_WIDTH, BOARD_HEIGHT);
        this.callbacks.onGrandFireworks?.();
        this.callbacks.onMerge(MAX_TIER, this.comboCount, points);
      }
    }
  }

  private addScore(points: number, achievedTier: number): void {
    this.score += points;
    if (achievedTier > this.maxTierThisRun) {
      this.maxTierThisRun = achievedTier;
      const nextAtmosphere = this.computeAtmosphereLevel(this.maxTierThisRun);
      if (nextAtmosphere !== this.atmosphereLevel) {
        this.atmosphereLevel = nextAtmosphere;
        this.callbacks.onAtmosphereChange?.(nextAtmosphere);
      }
    }
    if (achievedTier > this.unlockedMaxTier) {
      this.unlockedMaxTier = achievedTier;
      this.saveNumber(STORAGE_UNLOCKED_KEY, this.unlockedMaxTier);
    }
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveNumber(STORAGE_BEST_KEY, this.bestScore);
    }
    this.emitSnapshot();
  }

  private checkDangerLine(dt: number, now: number): void {
    if (!this.started || this.isGameOver) return;

    let breaching = false;
    const nearDanger: OrnamentBody[] = [];
    for (const body of this.bodies) {
      const tier = body.ornamentTier;
      if (tier === undefined) continue;
      const age = now - (body.spawnedAt ?? now);
      if (!body.hasCollided && age < 1300) continue;
      if (age < 750 && body.velocity.y > 0.8) continue;

      const topEdge = body.position.y - TIERS[tier].radius;
      if (topEdge < DANGER_Y) {
        breaching = true;
      }
      if (topEdge < DANGER_Y + 10) {
        nearDanger.push(body);
      }
    }

    const prevRatio = Math.min(1, this.dangerElapsed / DANGER_HOLD_SECONDS);
    if (breaching) {
      this.dangerElapsed += dt;
      if (this.dangerElapsed >= DANGER_HOLD_SECONDS) {
        this.isGameOver = true;
        this.dangerElapsed = DANGER_HOLD_SECONDS;
        this.nervousBodies.clear();
        this.magnetSelecting = false;
        this.activeMagnet = null;
        this.clearPointerDrag();
        this.emitSnapshot();
        this.callbacks.onGameOver(this.getSnapshot());
        return;
      }
    } else {
      this.dangerElapsed = Math.max(0, this.dangerElapsed - dt * 2.2);
    }

    this.nervousBodies.clear();
    if (this.dangerElapsed > 0.15) {
      for (const b of nearDanger) {
        this.nervousBodies.add(b);
      }
    }

    const nextRatio = Math.min(1, this.dangerElapsed / DANGER_HOLD_SECONDS);
    if (Math.abs(nextRatio - prevRatio) > 0.02 || (nextRatio === 0 && prevRatio > 0)) {
      this.emitSnapshot();
    }
  }

  private updateSprings(dt: number): void {
    const popK = 190;
    const popDamp = 15;
    const sqK = 220;
    const sqDamp = 14;

    if (this.previewPop < 1) {
      this.previewPop = Math.min(1, this.previewPop + dt * 3.8);
    }

    if (this.activeMagnet) {
      this.activeMagnet.remaining -= dt;
      if (this.activeMagnet.remaining <= 0) {
        this.activeMagnet = null;
      }
    }

    if (this.feverRemaining > 0) {
      const prevTenths = Math.ceil(this.feverRemaining * 4);
      this.feverRemaining = Math.max(0, this.feverRemaining - dt);
      const nextTenths = Math.ceil(this.feverRemaining * 4);
      if (nextTenths !== prevTenths) {
        this.emitSnapshot();
      }
    }

    for (const body of this.bodies) {
      const pop = body.popScale ?? 1;
      let popVel = body.popVel ?? 0;
      if (Math.abs(1 - pop) > 0.002 || Math.abs(popVel) > 0.01) {
        const force = (1 - pop) * popK - popVel * popDamp;
        popVel += force * dt;
        body.popScale = Math.max(0.45, pop + popVel * dt);
        body.popVel = popVel;
      } else {
        body.popScale = 1;
        body.popVel = 0;
      }

      const sq = body.squash ?? 0;
      let sqVel = body.squashVel ?? 0;
      if (Math.abs(sq) > 0.001 || Math.abs(sqVel) > 0.01) {
        const force = -sq * sqK - sqVel * sqDamp;
        sqVel += force * dt;
        body.squash = Math.max(-0.18, Math.min(0.18, sq + sqVel * dt));
        body.squashVel = sqVel;
      } else {
        body.squash = 0;
        body.squashVel = 0;
      }
    }

    // Fairy-light garland physical pendulum spring biased gently by tilt gravity
    const garlandTarget = this.currentTiltX * 0.16;
    const garlandAccel = (garlandTarget - this.garlandSway) * 28 - this.garlandSwayVel * 3.2;
    this.garlandSwayVel += garlandAccel * dt;
    this.garlandSway = Math.max(-1.4, Math.min(1.4, this.garlandSway + this.garlandSwayVel * dt));
    if (Math.abs(this.garlandSway - garlandTarget) < 0.0005 && Math.abs(this.garlandSwayVel) < 0.001) {
      this.garlandSway = garlandTarget;
      this.garlandSwayVel = 0;
    }

    const breezeWind = this.breezeEvent ? this.breezeEvent.dir * 68 : 0;
    const moteDamp = Math.exp(-3.4 * dt);
    for (const m of this.motes) {
      m.phase += dt * 1.1;
      m.vx *= moteDamp;
      m.vy *= moteDamp;
      if (Math.abs(m.vx) < 0.2) m.vx = 0;
      if (Math.abs(m.vy) < 0.2) m.vy = 0;

      m.y += (m.speedY + m.vy) * dt;
      m.x += (Math.sin(m.phase) * 7 + breezeWind + m.vx) * dt;
      if (m.y > BOARD_HEIGHT + 6) {
        m.y = -6;
        m.x = Math.random() * BOARD_WIDTH;
        m.vx = 0;
        m.vy = 0;
      } else if (m.y < -10) {
        m.y = -10;
        m.vy = Math.abs(m.vy) * 0.35;
      }
      if (m.x < -8) m.x = BOARD_WIDTH + 6;
      if (m.x > BOARD_WIDTH + 8) m.x = -6;
    }
  }

  private loop = (now: number): void => {
    if (this.paused) {
      this.lastFrameTime = now;
      this.physicsAccumulator = 0;
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.pulseClock += rawDt;

    if (!this.canDrop && now >= this.dropReadyAt) {
      this.canDrop = true;
    }

    if (!this.isGameOver) {
      if (this.hitStopRemaining > 0) {
        this.hitStopRemaining = Math.max(0, this.hitStopRemaining - rawDt);
        this.physicsAccumulator = 0;
      } else {
        this.updateAmbientChristmasEvents(rawDt);
        this.physicsAccumulator += rawDt * 1000;
        while (this.physicsAccumulator >= FIXED_STEP_MS) {
          this.applyTiltedGravity();
          this.applyMagicAndWeatherForces();
          Matter.Engine.update(this.engine, FIXED_STEP_MS);
          this.processPendingMerges(now);
          this.physicsAccumulator -= FIXED_STEP_MS;
          if (this.hitStopRemaining > 0) {
            this.physicsAccumulator = 0;
            break;
          }
        }
        this.checkDangerLine(rawDt, now);
      }
    }

    this.updateSprings(rawDt);
    this.effects.update(rawDt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private drawStageAtmosphere(ctx: CanvasRenderingContext2D): void {
    if (this.atmosphereLevel < 1) return;

    ctx.save();
    const t = this.pulseClock;
    const isCarnival = this.atmosphereLevel >= 2;
    const waveA = 0.5 + 0.5 * Math.sin(t * 0.9);
    const waveB = 0.5 + 0.5 * Math.sin(t * 1.35 + 1.8);
    const boost = isCarnival ? 1.32 : 1.0;

    // Warm, brighter emerald-gold aurora wash inside the upper crystal box
    const auroraHeight = isCarnival ? BOARD_HEIGHT * 0.56 : BOARD_HEIGHT * 0.46;
    const wash = ctx.createLinearGradient(0, 0, BOARD_WIDTH * 0.85, auroraHeight);
    wash.addColorStop(0, `rgba(68, 232, 166, ${(0.12 + 0.05 * waveA) * boost})`);
    wash.addColorStop(0.42, `rgba(255, 224, 126, ${(0.11 + 0.05 * waveB) * boost})`);
    wash.addColorStop(0.75, `rgba(104, 228, 198, ${(0.07 + 0.03 * waveA) * boost})`);
    wash.addColorStop(1, 'rgba(255, 224, 126, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, BOARD_WIDTH, auroraHeight);

    // Sweeping silky aurora curtain ribbon
    const ribbonShift = Math.sin(t * 0.65) * 26;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(BOARD_WIDTH + 10, 0);
    ctx.lineTo(BOARD_WIDTH + 10, 128 + ribbonShift * 0.35);
    ctx.bezierCurveTo(
      BOARD_WIDTH * 0.72,
      172 - ribbonShift * 0.6,
      BOARD_WIDTH * 0.3,
      96 + ribbonShift * 0.75,
      -10,
      148 - ribbonShift * 0.3
    );
    ctx.closePath();

    const curtain = ctx.createLinearGradient(0, 14, BOARD_WIDTH, 165);
    curtain.addColorStop(0, `rgba(92, 240, 178, ${(0.08 + 0.04 * waveB) * boost})`);
    curtain.addColorStop(0.5, `rgba(255, 232, 146, ${(0.1 + 0.045 * waveA) * boost})`);
    curtain.addColorStop(1, `rgba(116, 226, 212, ${(0.06 + 0.035 * waveB) * boost})`);
    ctx.fillStyle = curtain;
    ctx.fill();

    // Level 2 (Grand Tree unlocked): gentle warm carnival shimmer
    if (isCarnival) {
      const shimmerAlpha = 0.09 + 0.05 * Math.sin(t * 2.4);
      const warmGlow = ctx.createRadialGradient(
        BOARD_WIDTH * (0.5 + 0.12 * Math.sin(t * 0.55)),
        BOARD_HEIGHT * 0.22,
        18,
        BOARD_WIDTH * 0.5,
        BOARD_HEIGHT * 0.26,
        215
      );
      warmGlow.addColorStop(0, `rgba(255, 226, 132, ${shimmerAlpha * 1.45})`);
      warmGlow.addColorStop(0.5, `rgba(255, 168, 192, ${shimmerAlpha * 0.62})`);
      warmGlow.addColorStop(1, 'rgba(255, 226, 132, 0)');
      ctx.fillStyle = warmGlow;
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT * 0.65);

      for (let i = 0; i < 7; i++) {
        const sx = ((i * 53 + 28) % (BOARD_WIDTH - 24)) + 12 + Math.sin(t * 0.8 + i * 1.9) * 8;
        const sy = 26 + ((i * 31) % 140) + Math.cos(t * 0.9 + i * 1.3) * 5;
        const twinkle = 0.5 + 0.5 * Math.sin(t * 3.1 + i * 2.2);
        if (twinkle < 0.35) continue;
        const a = ((twinkle - 0.35) / 0.65) * 0.52;
        const arm = 2.4 + twinkle * 2.4;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = a;
        ctx.strokeStyle = i % 2 === 0 ? '#fff5c8' : '#ffd8e8';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-arm, 0);
        ctx.lineTo(arm, 0);
        ctx.moveTo(0, -arm);
        ctx.lineTo(0, arm);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawSingleTeardrop(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    tiltRad: number,
    alpha: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tiltRad);
    ctx.globalAlpha = alpha;

    ctx.beginPath();
    ctx.moveTo(0, -size * 1.35);
    ctx.bezierCurveTo(size * 0.85, -size * 0.2, size * 0.95, size * 0.85, 0, size * 0.95);
    ctx.bezierCurveTo(-size * 0.95, size * 0.85, -size * 0.85, -size * 0.2, 0, -size * 1.35);
    ctx.closePath();

    const grad = ctx.createRadialGradient(-size * 0.22, size * 0.05, size * 0.1, 0, size * 0.15, size * 1.25);
    grad.addColorStop(0, '#e8f9ff');
    grad.addColorStop(0.42, '#79d4ff');
    grad.addColorStop(0.88, '#2b9be8');
    grad.addColorStop(1, '#1973c2');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(18, 84, 152, 0.72)';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.24, size * 0.12, size * 0.2, size * 0.34, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSweatDrops(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    seed: number
  ): void {
    const scale = Math.max(0.76, Math.min(1.22, radius / 34));
    const anchorX = Math.min(BOARD_WIDTH - 9, cx + radius * 0.62);
    const anchorY = Math.max(12, cy - radius * 0.56);

    const cycle1 = (this.pulseClock * 1.85 + seed * 0.37) % 1;
    const fade1 = cycle1 < 0.14 ? cycle1 / 0.14 : cycle1 > 0.82 ? (1 - cycle1) / 0.18 : 1;
    const bob1 = Math.sin(this.pulseClock * 8.5 + seed) * 1.2 + cycle1 * 4.2;
    this.drawSingleTeardrop(ctx, anchorX, anchorY + bob1, 3.6 * scale, 0.24, 0.94 * fade1);

    if (radius >= 24) {
      const cycle2 = (this.pulseClock * 1.85 + seed * 0.37 + 0.48) % 1;
      const fade2 = cycle2 < 0.14 ? cycle2 / 0.14 : cycle2 > 0.82 ? (1 - cycle2) / 0.18 : 1;
      const bob2 = Math.sin(this.pulseClock * 8.5 + seed + 1.8) * 0.9 + cycle2 * 3.0;
      const secondX = Math.min(BOARD_WIDTH - 6, anchorX + 5.2 * scale);
      const secondY = Math.max(10, anchorY - 4.6 * scale + bob2);
      this.drawSingleTeardrop(ctx, secondX, secondY, 2.35 * scale, 0.36, 0.86 * fade2);
    }
  }

  private drawHighTierSparkles(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    tier: number,
    angle: number,
    seed: number
  ): void {
    const specs =
      tier === MAX_TIER
        ? [
            { ang: -2.2, dist: 0.45, speed: 2.3, phase: 0.0, color: '#fffef4', glow: 'rgba(255, 240, 160, 0.55)' },
            { ang: -0.42, dist: 0.38, speed: 2.8, phase: 2.1, color: '#ffe896', glow: 'rgba(255, 224, 118, 0.55)' },
            { ang: 1.78, dist: 0.48, speed: 2.0, phase: 4.1, color: '#fff7d6', glow: 'rgba(255, 244, 192, 0.5)' },
          ]
        : [
            { ang: -2.35, dist: 0.46, speed: 2.1, phase: 0.5, color: '#ffffff', glow: 'rgba(220, 244, 255, 0.55)' },
            { ang: -0.58, dist: 0.34, speed: 2.6, phase: 2.5, color: '#ffefb8', glow: 'rgba(255, 232, 150, 0.5)' },
            { ang: 2.15, dist: 0.42, speed: 1.9, phase: 4.4, color: '#fff9e0', glow: 'rgba(255, 242, 186, 0.48)' },
          ];

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const breath = 0.5 + 0.5 * Math.sin(this.pulseClock * sp.speed + seed * 1.13 + sp.phase);
      const strength = breath * breath;
      if (strength < 0.1) continue;

      const localAng = sp.ang + angle * 0.35;
      const sx = cx + Math.cos(localAng) * radius * sp.dist;
      const sy = cy + Math.sin(localAng) * radius * sp.dist;
      const arm = (tier === MAX_TIER ? 6.6 : 5.6) * (0.45 + 0.55 * strength);
      const waist = arm * 0.22;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.pulseClock * 0.32 * (i % 2 === 0 ? 1 : -1));
      ctx.globalAlpha = 0.22 + 0.7 * strength;

      const halo = ctx.createRadialGradient(0, 0, 0.3, 0, 0, arm * 1.45);
      halo.addColorStop(0, sp.glow);
      halo.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, arm * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -arm);
      ctx.quadraticCurveTo(waist * 0.6, -waist * 0.6, arm, 0);
      ctx.quadraticCurveTo(waist * 0.6, waist * 0.6, 0, arm);
      ctx.quadraticCurveTo(-waist * 0.6, waist * 0.6, -arm, 0);
      ctx.quadraticCurveTo(-waist * 0.6, -waist * 0.6, 0, -arm);
      ctx.closePath();
      ctx.fillStyle = sp.color;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 0.95, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  private drawFairyLights(ctx: CanvasRenderingContext2D): void {
    const feverBoost = this.feverRemaining > 0 ? 2.4 : this.atmosphereLevel >= 2 ? 1.45 : 1.0;
    const isCarnival = this.atmosphereLevel === 2;
    const swagShiftX = this.garlandSway * 12;
    const swagShiftY = Math.min(3.5, Math.abs(this.garlandSway) * 1.4);
    ctx.save();

    ctx.beginPath();
    ctx.moveTo(4, 7);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.25 + swagShiftX, 29 - swagShiftY, BOARD_WIDTH * 0.5, 8);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.75 + swagShiftX, 29 - swagShiftY, BOARD_WIDTH - 4, 7);
    ctx.strokeStyle = 'rgba(5, 10, 22, 0.45)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.25 + swagShiftX, 28 - swagShiftY, BOARD_WIDTH * 0.5, 7);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.75 + swagShiftX, 28 - swagShiftY, BOARD_WIDTH - 4, 6);
    ctx.strokeStyle = '#334d3f';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, 5.4);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.25 + swagShiftX, 27.2 - swagShiftY, BOARD_WIDTH * 0.5, 6.4);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.75 + swagShiftX, 27.2 - swagShiftY, BOARD_WIDTH - 4, 5.4);
    ctx.strokeStyle = 'rgba(255, 226, 152, 0.58)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const microCount = 22;
    for (let i = 1; i < microCount; i++) {
      const t = i / microCount;
      const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const sagWeight = 2 * u * (1 - u);
      const mx = 10 + t * (BOARD_WIDTH - 20) + sagWeight * swagShiftX;
      const my = 6.5 + 4 * u * (1 - u) * 11 - sagWeight * swagShiftY;

      ctx.save();
      ctx.translate(mx, my);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(44, 126, 82, 0.75)' : 'rgba(62, 154, 102, 0.68)';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      for (const ang of [-2.4, -1.9, 1.9, 2.4]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * 4.2, Math.sin(ang) * 4.2);
        ctx.stroke();
      }
      ctx.restore();

      if (i % 2 === 0) {
        const spark = 0.45 + 0.55 * Math.sin(this.pulseClock * 3.8 * feverBoost + i * 1.7);
        const mg = ctx.createRadialGradient(mx, my + 0.5, 0.4, mx, my + 0.5, 5.5);
        if (isCarnival) {
          const microHue = (this.pulseClock * 54 + i * 24) % 360;
          mg.addColorStop(0, `hsla(${microHue}, 95%, 84%, ${0.88 * spark})`);
          mg.addColorStop(1, `hsla(${microHue}, 95%, 72%, 0)`);
        } else {
          mg.addColorStop(0, `rgba(255, 246, 204, ${0.85 * spark})`);
          mg.addColorStop(1, 'rgba(255, 224, 130, 0)');
        }
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my + 0.5, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    FAIRY_LIGHTS.forEach((bulb, idx) => {
      const wave = 0.5 + 0.5 * Math.sin(this.pulseClock * 2.2 * feverBoost + idx * 1.18);
      const twinkle = 0.72 + 0.28 * wave;
      const s = bulb.scale;
      const bx = bulb.x + bulb.sagWeight * swagShiftX;
      const by = bulb.y - bulb.sagWeight * swagShiftY;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(bulb.tilt + this.garlandSway * 0.28);
      ctx.scale(s, s);

      const haloR = (this.feverRemaining > 0 ? 24 : isCarnival ? 23 : 20) * twinkle;
      const outerHalo = ctx.createRadialGradient(0, 7.5, 1, 0, 7.5, haloR);
      outerHalo.addColorStop(0, bulb.glow);
      if (isCarnival) {
        const rainbowHue = (this.pulseClock * 62 + idx * 36) % 360;
        outerHalo.addColorStop(0.4, `hsla(${rainbowHue}, 92%, 74%, 0.3)`);
        outerHalo.addColorStop(1, `hsla(${rainbowHue}, 92%, 70%, 0)`);
      } else {
        outerHalo.addColorStop(0.35, 'rgba(255, 226, 152, 0.24)');
        outerHalo.addColorStop(1, 'rgba(255, 217, 112, 0)');
      }
      ctx.globalAlpha = (isCarnival ? 0.76 : 0.65) * twinkle;
      ctx.fillStyle = outerHalo;
      ctx.beginPath();
      ctx.arc(0, 7.5, haloR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = '#e8bf66';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, -0.8, 1.5, 0, Math.PI * 2);
      ctx.stroke();

      const capGrad = ctx.createLinearGradient(-2.6, 0, 2.6, 0);
      capGrad.addColorStop(0, '#7a5216');
      capGrad.addColorStop(0.35, '#ffe194');
      capGrad.addColorStop(0.68, '#c78c28');
      capGrad.addColorStop(1, '#6b4510');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.moveTo(-1.5, 0.4);
      ctx.lineTo(1.5, 0.4);
      ctx.quadraticCurveTo(2.4, 0.4, 2.4, 1.3);
      ctx.lineTo(2.4, 2.8);
      ctx.quadraticCurveTo(2.4, 3.7, 1.5, 3.7);
      ctx.lineTo(-1.5, 3.7);
      ctx.quadraticCurveTo(-2.4, 3.7, -2.4, 2.8);
      ctx.lineTo(-2.4, 1.3);
      ctx.quadraticCurveTo(-2.4, 0.4, -1.5, 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 240, 188, 0.7)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-2.2, 2.1);
      ctx.lineTo(2.2, 2.1);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-2.1, 3.6);
      ctx.bezierCurveTo(-4.1, 6.2, -3.9, 10.6, 0, 12.2);
      ctx.bezierCurveTo(3.9, 10.6, 4.1, 6.2, 2.1, 3.6);
      ctx.closePath();

      const glassGrad = ctx.createRadialGradient(-0.8, 7.2, 0.6, 0, 7.8, 5.6);
      glassGrad.addColorStop(0, bulb.core);
      glassGrad.addColorStop(0.42, bulb.glass);
      glassGrad.addColorStop(0.88, bulb.edge);
      glassGrad.addColorStop(1, 'rgba(30, 14, 18, 0.72)');
      ctx.fillStyle = glassGrad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 248, 224, 0.42)';
      ctx.lineWidth = 0.65;
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 242, ${0.72 + 0.25 * wave})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-0.85, 4.4);
      ctx.quadraticCurveTo(0, 8.8, 0.85, 4.4);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1.85, 5.5);
      ctx.quadraticCurveTo(-2.35, 7.6, -1.2, 9.6);
      ctx.stroke();

      const starThreshold = isCarnival ? 0.46 : 0.62;
      if (wave > starThreshold) {
        const starAlpha = ((wave - starThreshold) / (1 - starThreshold)) * 0.9;
        const starR = 3.2 + (wave - starThreshold) * 5;
        ctx.save();
        ctx.translate(-1.3, 6.2);
        ctx.globalAlpha = starAlpha;
        ctx.strokeStyle = isCarnival
          ? `hsl(${(this.pulseClock * 75 + idx * 42) % 360}, 95%, 86%)`
          : '#fffdf0';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-starR, 0);
        ctx.lineTo(starR, 0);
        ctx.moveTo(0, -starR);
        ctx.lineTo(0, starR);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    });

    ctx.save();
    ctx.translate(BOARD_WIDTH / 2, 7);
    ctx.fillStyle = '#d92f42';
    ctx.beginPath();
    ctx.ellipse(-4.2, -0.5, 4.2, 2.2, -0.25, 0, Math.PI * 2);
    ctx.ellipse(4.2, -0.5, 4.2, 2.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe384';
    ctx.beginPath();
    ctx.arc(0, -0.4, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private drawSnowbankPedestal(ctx: CanvasRenderingContext2D): void {
    const backDrift = ctx.createLinearGradient(0, BOARD_HEIGHT - 28, 0, BOARD_HEIGHT);
    backDrift.addColorStop(0, 'rgba(220, 240, 255, 0.14)');
    backDrift.addColorStop(1, 'rgba(195, 224, 248, 0.28)');
    ctx.fillStyle = backDrift;
    ctx.beginPath();
    ctx.moveTo(0, BOARD_HEIGHT);
    ctx.lineTo(0, BOARD_HEIGHT - 16);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.28, BOARD_HEIGHT - 30, BOARD_WIDTH * 0.56, BOARD_HEIGHT - 16);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.82, BOARD_HEIGHT - 27, BOARD_WIDTH, BOARD_HEIGHT - 15);
    ctx.lineTo(BOARD_WIDTH, BOARD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    const frontDrift = ctx.createLinearGradient(0, BOARD_HEIGHT - 18, 0, BOARD_HEIGHT);
    frontDrift.addColorStop(0, 'rgba(248, 252, 255, 0.34)');
    frontDrift.addColorStop(0.55, 'rgba(224, 242, 255, 0.48)');
    frontDrift.addColorStop(1, 'rgba(182, 212, 238, 0.56)');
    ctx.fillStyle = frontDrift;
    ctx.beginPath();
    ctx.moveTo(0, BOARD_HEIGHT);
    ctx.lineTo(0, BOARD_HEIGHT - 9);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.2, BOARD_HEIGHT - 18, BOARD_WIDTH * 0.48, BOARD_HEIGHT - 10);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.78, BOARD_HEIGHT - 17, BOARD_WIDTH, BOARD_HEIGHT - 8);
    ctx.lineTo(BOARD_WIDTH, BOARD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    const trim = ctx.createLinearGradient(0, 0, BOARD_WIDTH, 0);
    trim.addColorStop(0, 'rgba(255, 224, 146, 0.08)');
    trim.addColorStop(0.5, 'rgba(255, 232, 168, 0.36)');
    trim.addColorStop(1, 'rgba(255, 224, 146, 0.08)');
    ctx.fillStyle = trim;
    ctx.fillRect(0, BOARD_HEIGHT - 3, BOARD_WIDTH, 3);

    if (this.tiltEnabled) {
      const beadX = BOARD_WIDTH / 2 + this.currentTiltX * 110;
      const beadGlow = ctx.createRadialGradient(beadX, BOARD_HEIGHT - 2, 1, beadX, BOARD_HEIGHT - 2, 24);
      beadGlow.addColorStop(0, 'rgba(255, 236, 138, 0.95)');
      beadGlow.addColorStop(0.45, 'rgba(110, 232, 180, 0.5)');
      beadGlow.addColorStop(1, 'rgba(110, 232, 180, 0)');
      ctx.fillStyle = beadGlow;
      ctx.fillRect(beadX - 24, BOARD_HEIGHT - 8, 48, 8);

      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(beadX, BOARD_HEIGHT - 2.2, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSleighFlyby(ctx: CanvasRenderingContext2D): void {
    if (!this.sleighEvent) return;
    const { dir, progress } = this.sleighEvent;
    const x = dir === 1 ? -40 + progress * (BOARD_WIDTH + 80) : BOARD_WIDTH + 40 - progress * (BOARD_WIDTH + 80);
    const y = 52 + Math.sin(progress * Math.PI * 2) * 8;

    ctx.save();
    // Shimmering stardust trail behind Santa's sleigh
    for (let i = 1; i <= 10; i++) {
      const tx = x - dir * i * 9;
      const ty = y + Math.sin((progress - i * 0.015) * Math.PI * 2) * 8 + (i % 2 === 0 ? 3 : -2);
      const alpha = (1 - i / 11) * 0.72;
      ctx.fillStyle = `rgba(255, 232, 138, ${alpha})`;
      ctx.beginPath();
      ctx.arc(tx, ty, 2.4 - i * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(x, y);
    ctx.scale(dir, 1);

    // Soft warm glow around sleigh silhouette
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    halo.addColorStop(0, 'rgba(255, 228, 130, 0.55)');
    halo.addColorStop(1, 'rgba(255, 228, 130, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    // Stylized golden sleigh + leaping reindeer
    ctx.fillStyle = '#ffe384';
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = 1.4;
    // Sleigh runner & body
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.quadraticCurveTo(-8, 8, 2, 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-16, -2, 14, 7);
    ctx.fill();
    // Tiny Santa silhouette
    ctx.beginPath();
    ctx.arc(-11, -5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // Reins + leaping lead reindeer
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(14, -2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(15, -1, 5.5, 2.8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Tiny glowing red Rudolph nose!
    ctx.fillStyle = '#ff4d5e';
    ctx.beginPath();
    ctx.arc(22.5, -4, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBreezeRibbons(ctx: CanvasRenderingContext2D): void {
    if (!this.breezeEvent) return;
    const { dir, remaining, duration } = this.breezeEvent;
    const env = Math.min(1, Math.min(remaining, duration - remaining) * 1.4);

    ctx.save();
    ctx.strokeStyle = `rgba(210, 244, 255, ${0.26 * env})`;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const baseY = 140 + i * 86;
      const offset = ((this.pulseClock * 165 * dir + i * 95) % (BOARD_WIDTH + 140)) - 70;
      const sx = dir === 1 ? offset : BOARD_WIDTH - offset;
      ctx.beginPath();
      ctx.moveTo(sx - 50 * dir, baseY);
      ctx.quadraticCurveTo(sx, baseY - 12, sx + 55 * dir, baseY + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawMagnetArcs(ctx: CanvasRenderingContext2D): void {
    if (!this.activeMagnet) return;
    const { tier, anchor } = this.activeMagnet;
    const peers = Array.from(this.bodies).filter((b) => b.ornamentTier === tier && !b.merging);
    if (peers.length < 2) return;
    const target = this.bodies.has(anchor) && !anchor.merging ? anchor : peers[0];

    ctx.save();
    for (const peer of peers) {
      if (peer === target) continue;
      const mx = (peer.position.x + target.position.x) / 2;
      const my = (peer.position.y + target.position.y) / 2 - 18 * Math.sin(this.pulseClock * 10);

      // Luminous golden-violet magnetic arc connecting twins
      ctx.beginPath();
      ctx.moveTo(peer.position.x, peer.position.y);
      ctx.quadraticCurveTo(mx, my, target.position.x, target.position.y);
      ctx.strokeStyle = 'rgba(255, 224, 118, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#ffd54f';
      ctx.shadowBlur = 12;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRoundedPillPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  private drawCancelDropPill(ctx: CanvasRenderingContext2D, anchorX: number, centerY: number): void {
    const label = '松手取消掉落';
    ctx.save();
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = Math.ceil(textW + 22);
    const pillH = 22;
    const pillX = Math.max(10, Math.min(BOARD_WIDTH - pillW - 10, anchorX - pillW / 2));
    const pillY = Math.max(12, Math.min(BOARD_HEIGHT - pillH - 12, centerY - pillH / 2));

    this.drawRoundedPillPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.shadowColor = 'rgba(4, 10, 24, 0.48)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = 'rgba(16, 24, 44, 0.84)';
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(255, 198, 152, 0.62)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 238, 210, 0.96)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  private drawDropStar(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffe58f';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      ctx.lineTo(Math.cos(a1) * 5.2, Math.sin(a1) * 5.2);
      ctx.lineTo(Math.cos(a2) * 2.3, Math.sin(a2) * 2.3);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    if (this.effects.shakeTime > 0) {
      const s = this.effects.shakeIntensity;
      ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
    }

    const bgGrad = ctx.createLinearGradient(0, 0, 0, BOARD_HEIGHT);
    bgGrad.addColorStop(0, 'rgba(9, 17, 36, 0.34)');
    bgGrad.addColorStop(0.38, 'rgba(11, 21, 42, 0.32)');
    bgGrad.addColorStop(0.76, 'rgba(12, 24, 44, 0.44)');
    bgGrad.addColorStop(1, 'rgba(14, 30, 48, 0.54)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    this.drawStageAtmosphere(ctx);

    if (this.feverRemaining > 0) {
      const feverAlpha = 0.14 + 0.06 * Math.sin(this.pulseClock * 6);
      const fg = ctx.createRadialGradient(
        BOARD_WIDTH * 0.5,
        BOARD_HEIGHT * 0.3,
        24,
        BOARD_WIDTH * 0.5,
        BOARD_HEIGHT * 0.4,
        240
      );
      fg.addColorStop(0, `rgba(255, 224, 118, ${feverAlpha})`);
      fg.addColorStop(0.55, `rgba(74, 228, 168, ${feverAlpha * 0.8})`);
      fg.addColorStop(1, 'rgba(255, 224, 118, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    }

    // Background romantic effects (shooting stars & distant fireworks behind 3D ornaments)
    this.effects.renderBackground(ctx);

    // Soft violet-gold tint while choosing Magnet target
    if (this.magnetSelecting) {
      ctx.fillStyle = 'rgba(22, 12, 48, 0.35)';
      ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    }

    ctx.save();
    const sheen = ctx.createLinearGradient(0, 0, BOARD_WIDTH, BOARD_HEIGHT * 0.65);
    sheen.addColorStop(0, 'rgba(255, 250, 238, 0.08)');
    sheen.addColorStop(0.28, 'rgba(255, 250, 238, 0)');
    sheen.addColorStop(0.46, 'rgba(255, 250, 238, 0.045)');
    sheen.addColorStop(0.56, 'rgba(255, 250, 238, 0)');
    sheen.addColorStop(1, 'rgba(255, 240, 200, 0.04)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

    const edgeSheen = ctx.createLinearGradient(0, 0, BOARD_WIDTH, 0);
    edgeSheen.addColorStop(0, 'rgba(255, 248, 232, 0.14)');
    edgeSheen.addColorStop(0.06, 'rgba(255, 248, 232, 0)');
    edgeSheen.addColorStop(0.94, 'rgba(255, 248, 232, 0)');
    edgeSheen.addColorStop(1, 'rgba(255, 248, 232, 0.12)');
    ctx.fillStyle = edgeSheen;
    ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
    ctx.restore();

    for (const m of this.motes) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle =
        m.hue === 'gold'
          ? `rgba(255, 224, 138, ${m.alpha})`
          : `rgba(236, 248, 255, ${m.alpha})`;
      ctx.fill();
    }

    this.drawBreezeRibbons(ctx);
    this.drawSnowbankPedestal(ctx);
    this.drawFairyLights(ctx);
    this.drawSleighFlyby(ctx);

    const dangerRatio = Math.min(1, this.dangerElapsed / DANGER_HOLD_SECONDS);
    const dangerAlpha = dangerRatio > 0 ? 0.62 + Math.sin(this.pulseClock * 14) * 0.32 : 0.34;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([7, 7]);
    ctx.moveTo(14, DANGER_Y);
    ctx.lineTo(BOARD_WIDTH - 14, DANGER_Y);
    ctx.strokeStyle =
      dangerRatio > 0
        ? `rgba(255, 102, 118, ${dangerAlpha})`
        : 'rgba(255, 232, 168, 0.32)';
    ctx.lineWidth = dangerRatio > 0 ? 2.6 : 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    if (dangerRatio > 0) {
      const warnGrad = ctx.createLinearGradient(0, 0, 0, DANGER_Y + 14);
      warnGrad.addColorStop(0, `rgba(255, 72, 92, ${0.28 * dangerRatio})`);
      warnGrad.addColorStop(1, 'rgba(255, 72, 92, 0)');
      ctx.fillStyle = warnGrad;
      ctx.fillRect(0, 0, BOARD_WIDTH, DANGER_Y + 14);
    }
    ctx.restore();

    let predicted: LandingPrediction | null = null;
    let cancelHintPos: { x: number; y: number } | null = null;
    if (this.started && !this.isGameOver && this.canDrop && !this.magnetSelecting) {
      const r = TIERS[this.currentTier].radius;
      const x = this.clampAimX(this.aimX, this.currentTier);
      const cancelPreview = this.isPointerAiming && this.isDropCancelled;

      if (!cancelPreview) {
        predicted = this.predictLanding(x, this.currentTier);
      } else {
        cancelHintPos = { x, y: DROP_Y + r + 18 };
      }

      ctx.save();
      if (predicted) {
        const dxRay = predicted.x - x;
        const dyRay = predicted.y - DROP_Y;
        const rayLen = Math.hypot(dxRay, dyRay);
        if (rayLen > r * 2 + 4) {
          const ux = dxRay / rayLen;
          const uy = dyRay / rayLen;
          ctx.beginPath();
          ctx.setLineDash([3, 6]);
          ctx.moveTo(x + ux * (r + 4), DROP_Y + uy * (r + 4));
          ctx.lineTo(predicted.x - ux * (r + 2), predicted.y - uy * (r + 2));
          ctx.strokeStyle = predicted.canMerge
            ? 'rgba(255, 232, 122, 0.92)'
            : 'rgba(255, 244, 204, 0.64)';
          ctx.lineWidth = predicted.canMerge ? 2.4 : 1.8;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (predicted.y > DROP_Y + 12) {
          const pulse = 0.72 + 0.28 * Math.sin(this.pulseClock * 7);
          ctx.beginPath();
          ctx.arc(predicted.x, predicted.y, r - 1, 0, Math.PI * 2);
          if (predicted.canMerge) {
            ctx.fillStyle = `rgba(255, 224, 110, ${0.18 * pulse})`;
            ctx.fill();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = `rgba(255, 234, 130, ${0.94 * pulse})`;
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.setLineDash([]);

            const tagY = Math.max(DANGER_Y + 14, predicted.y - r - 12);
            ctx.font = '800 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(10, 22, 36, 0.85)';
            ctx.strokeText('✨ 可合成', predicted.x, tagY);
            ctx.fillStyle = '#ffe878';
            ctx.fillText('✨ 可合成', predicted.x, tagY);
          } else {
            ctx.fillStyle = 'rgba(255, 246, 220, 0.1)';
            ctx.fill();
            ctx.setLineDash([4, 5]);
            ctx.strokeStyle = 'rgba(255, 242, 196, 0.65)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
      }

      if (cancelPreview) {
        ctx.globalAlpha = 0.38;
      }

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, Math.max(8, DROP_Y - r - 2));
      ctx.strokeStyle = 'rgba(255, 224, 140, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      this.drawDropStar(ctx, x, Math.max(10, DROP_Y - r - 3));

      const sway = Math.sin(this.pulseClock * 3.1) * 0.055;
      drawTierSprite(ctx, this.currentTier, x, DROP_Y, sway, this.previewPop, this.previewPop, undefined, true);
      ctx.restore();
    }

    const selectableTiers = this.magnetSelecting ? this.getMagnetizableTiers() : null;

    for (const body of this.bodies) {
      const tier = body.ornamentTier;
      if (tier === undefined) continue;
      const r = TIERS[tier].radius;
      const pop = body.popScale ?? 1;
      const sq = body.squash ?? 0;
      let sx = pop * (1 - sq);
      let sy = pop * (1 + sq);
      let drawX = body.position.x;
      let drawY = body.position.y;

      const isTargetTwin = Boolean(predicted?.canMerge && predicted.hitBody === body);
      if (isTargetTwin) {
        const bounceSin = Math.sin(this.pulseClock * 8.5);
        drawY += -Math.abs(bounceSin) * 3.2;
        sx *= 1 + 0.035 * bounceSin;
        sy *= 1 - 0.035 * bounceSin;
      }

      const isNervous = this.dangerElapsed > 0.15 && this.nervousBodies.has(body);
      if (isNervous) {
        drawX += Math.sin(this.pulseClock * 42 + (body.id % 5) * 0.9) * 1.5;
      }

      // Highlight magnet-selectable pairs with pulsing golden-magenta magic rings!
      if (selectableTiers && selectableTiers.has(tier)) {
        const pulse = 1 + Math.sin(this.pulseClock * 9) * 0.08;
        ctx.save();
        ctx.beginPath();
        ctx.arc(drawX, drawY, (r + 4) * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffe578';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = '#ff7ab8';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();
      } else if (this.activeMagnet && this.activeMagnet.tier === tier) {
        const glow = ctx.createRadialGradient(drawX, drawY, r * 0.6, drawX, drawY, r * 1.5);
        glow.addColorStop(0, 'rgba(255, 228, 122, 0.65)');
        glow.addColorStop(1, 'rgba(255, 118, 180, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(drawX, drawY, r * 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (isTargetTwin) {
        const pulse = 1 + Math.sin(this.pulseClock * 8) * 0.06;
        const glow = ctx.createRadialGradient(drawX, drawY, r * 0.75, drawX, drawY, r * 1.38 * pulse);
        glow.addColorStop(0, 'rgba(255, 232, 122, 0.55)');
        glow.addColorStop(1, 'rgba(255, 232, 122, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(drawX, drawY, r * 1.38 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      if (tier === MAX_TIER) {
        const pulse = 1 + Math.sin(this.pulseClock * 4.5) * 0.07;
        const glow = ctx.createRadialGradient(drawX, drawY, r * 0.72, drawX, drawY, r * 1.28 * pulse);
        glow.addColorStop(0, 'rgba(255, 226, 118, 0.44)');
        glow.addColorStop(1, 'rgba(255, 226, 118, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(drawX, drawY, r * 1.28 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dim non-selectable ornaments gently during magnet selection so valid pairs pop immediately!
      if (selectableTiers && !selectableTiers.has(tier)) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        drawTierSprite(ctx, tier, drawX, drawY, body.angle, sx, sy, undefined, false);
        ctx.restore();
      } else {
        drawTierSprite(ctx, tier, drawX, drawY, body.angle, sx, sy, undefined, true);
      }

      // Interior breathing star glints on settled Lv.10 Snow Globe & Lv.11 Grand Tree
      if (body.hasCollided && (tier === 9 || tier === MAX_TIER) && (!selectableTiers || selectableTiers.has(tier))) {
        this.drawHighTierSparkles(ctx, drawX, drawY, r * pop, tier, body.angle, body.id);
      }

      // Cute animated glossy sky-blue teardrop sweat drops near upper-right temple when nervous!
      if (isNervous) {
        this.drawSweatDrops(ctx, drawX, drawY, r * pop, body.id);
      }
    }

    this.drawMagnetArcs(ctx);
    if (cancelHintPos) {
      this.drawCancelDropPill(ctx, cancelHintPos.x, cancelHintPos.y);
    }
    this.effects.render(ctx);
    ctx.restore();
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.cleanupInputListeners?.();
    this.cleanupInputListeners = null;
    Matter.World.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
  }
}
