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
import { drawTierSprite, drawWildGiftSprite } from '../graphics/sprites';
import { EffectsManager } from '../graphics/effects';

export const WILD_TIER = -1;
export const WILD_RADIUS = 23;
export const MERGES_FOR_WILD = 12;

interface OrnamentBody extends Matter.Body {
  ornamentTier?: number; // 0..10, or WILD_TIER (-1) for Wild Christmas Gift Orb!
  spawnedAt?: number;
  hasCollided?: boolean;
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
  phase: number;
  alpha: number;
  hue: 'gold' | 'ice';
}

interface LandingPrediction {
  x: number;
  y: number;
  hitBody: OrnamentBody | null;
  canMerge: boolean;
  isWildUpgrade: boolean;
}

interface FairyBulb {
  x: number;
  y: number;
  tilt: number;
  core: string;
  glass: string;
  edge: string;
  glow: string;
  scale: number;
}

export interface GameSnapshot {
  score: number;
  bestScore: number;
  nextTier: number; // 0..4 or WILD_TIER (-1)
  maxTier: number;
  shakesLeft: number;
  rerollsLeft: number;
  wildCharge: number; // 0..MERGES_FOR_WILD
  wildGoal: number;
  feverRemaining: number; // seconds left of x2 Aurora Fever
  dangerRatio: number; // 0 to 1
  isGameOver: boolean;
  started: boolean;
}

export interface GameCallbacks {
  onUpdate: (snapshot: GameSnapshot) => void;
  onDrop: (tier: number) => void;
  onCollide: (speed: number) => void;
  onMerge: (newTier: number, combo: number, points: number) => void;
  onWildReady: () => void;
  onWildUpgrade: (newTier: number, points: number) => void;
  onFeverStart: () => void;
  onGrandTree: () => void;
  onShake: () => void;
  onReroll: (newTier: number) => void;
  onGameOver: (snapshot: GameSnapshot) => void;
}

const STORAGE_BEST_KEY = 'xmas_merge_best_v1';
const STORAGE_UNLOCKED_KEY = 'xmas_merge_unlocked_v1';
const FIXED_STEP_MS = 1000 / 60;
const DROP_COOLDOWN_MS = 340;
const INITIAL_SHAKES = 3;
const INITIAL_REROLLS = 3;
const FEVER_DURATION_SEC = 8.0;
const BASE_GRAVITY = 1.58;
const MAX_TILT_RAD = (38 * Math.PI) / 180;
const FLOOR_Y = BOARD_HEIGHT - 8;

function getRadiusForTier(tier: number): number {
  return tier === WILD_TIER ? WILD_RADIUS : TIERS[tier].radius;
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
  private grandTreeNotified = false;

  private currentTier = 0;
  private nextTier = 1;
  private recentSpawns: number[] = [];
  private wildCharge = 0;
  private wildQueued = false;
  private feverRemaining = 0;
  private tiltEnabled = false;
  private targetTiltX = 0;
  private currentTiltX = 0;

  private aimX = BOARD_WIDTH / 2;
  private previewPop = 1;
  private isPointerAiming = false;
  private activePointerId: number | null = null;
  private canDrop = true;
  private dropReadyAt = 0;
  private shakesLeft = INITIAL_SHAKES;
  private rerollsLeft = INITIAL_REROLLS;

  private lastMergeTime = 0;
  private comboCount = 0;
  private dangerElapsed = 0;

  private started = false;
  private isGameOver = false;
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
      phase: Math.random() * Math.PI * 2,
      alpha: 0.12 + Math.random() * 0.24,
      hue: idx % 3 === 0 ? 'gold' : 'ice',
    }));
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
      wildCharge: this.wildCharge,
      wildGoal: MERGES_FOR_WILD,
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
   * Board-Aware Smart Weighted Spawner:
   * Preserves authentic randomness while gently nudging odds toward helpful, reachable merges
   * on the top layer and easing heavy-piece pressure when the board gets tall.
   */
  private pickSmartSpawnTier(excludeTier?: number): number {
    // If Wild Gift Orb is queued and no Wild Orb is already in hand/next, dispense it!
    if (
      excludeTier === undefined &&
      this.wildQueued &&
      this.currentTier !== WILD_TIER &&
      this.nextTier !== WILD_TIER &&
      this.bodies.size >= 2
    ) {
      this.wildQueued = false;
      return WILD_TIER;
    }

    const spawnable = [0, 1, 2, 3, 4];
    const weights = spawnable.map((t) => TIERS[t].spawnWeight);

    // Measure current board height & exposed top-layer ornaments
    let minTopY = BOARD_HEIGHT;
    const totalCounts = [0, 0, 0, 0, 0];
    const exposedCounts = [0, 0, 0, 0, 0];
    const bodyList = Array.from(this.bodies);

    for (const b of bodyList) {
      const bt = b.ornamentTier;
      if (bt === undefined || bt === WILD_TIER || b.merging) continue;
      const br = TIERS[bt].radius;
      const topY = b.position.y - br;
      if (topY < minTopY) minTopY = topY;

      if (bt >= 0 && bt <= 4) {
        totalCounts[bt] += 1;
        // Consider an ornament "exposed" (reachable from top) if no other body blocks directly above it
        let blocked = false;
        for (const other of bodyList) {
          if (other === b || other.ornamentTier === undefined || other.merging) continue;
          const or = getRadiusForTier(other.ornamentTier);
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

    // 1. Gently boost exposed single/odd-count tiers so helpful chains appear naturally
    for (let t = 0; t <= 4; t++) {
      if (exposedCounts[t] > 0) {
        const lonelyBoost = totalCounts[t] % 2 === 1 ? (isCrowded ? 1.8 : 1.55) : 1.18;
        weights[t] *= lonelyBoost;
      }
    }

    // 2. When board gets tall/crowded, softly reduce bulky Tier 3-4 pieces unless they can immediately merge
    if (isCrowded) {
      if (exposedCounts[3] === 0) weights[3] *= 0.55;
      if (exposedCounts[4] === 0) weights[4] *= 0.35;
      weights[0] *= 1.12;
      weights[1] *= 1.12;
    }

    // 3. Anti-streak: avoid spawning the exact same tier 3 times in a row
    const len = this.recentSpawns.length;
    if (len >= 2 && this.recentSpawns[len - 1] === this.recentSpawns[len - 2]) {
      const streakTier = this.recentSpawns[len - 1];
      if (streakTier >= 0 && streakTier <= 4) {
        weights[streakTier] *= 0.35;
      }
    }

    // 4. Exclude requested tier (used by Reroll)
    if (excludeTier !== undefined && excludeTier >= 0 && excludeTier <= 4) {
      weights[excludeTier] = 0;
    }

    // 5. Cap any single tier at 48% probability share so it always feels authentically random!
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

      let strongestImpact = 0;
      for (const pair of event.pairs) {
        const a = pair.bodyA as OrnamentBody;
        const b = pair.bodyB as OrnamentBody;

        if (a.ornamentTier !== undefined) a.hasCollided = true;
        if (b.ornamentTier !== undefined) b.hasCollided = true;

        const dvx = a.velocity.x - b.velocity.x;
        const dvy = a.velocity.y - b.velocity.y;
        const relSpeed = Math.hypot(dvx, dvy);
        if (relSpeed > strongestImpact) strongestImpact = relSpeed;

        if (relSpeed > 2.2) {
          this.triggerJellySquash(a, relSpeed);
          this.triggerJellySquash(b, relSpeed);
        }

        if (
          a.ornamentTier !== undefined &&
          b.ornamentTier !== undefined &&
          !a.merging &&
          !b.merging
        ) {
          const sameTier = a.ornamentTier === b.ornamentTier;
          const hasWild = a.ornamentTier === WILD_TIER || b.ornamentTier === WILD_TIER;
          if (sameTier || hasWild) {
            a.merging = true;
            b.merging = true;
            this.pendingMerges.push([a, b]);
          }
        }
      }

      if (strongestImpact > 1.8) {
        this.callbacks.onCollide(strongestImpact);
      }
    });
  }

  private clientXToBoardX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return BOARD_WIDTH / 2;
    const ratio = (clientX - rect.left) / rect.width;
    return this.clampAimX(ratio * BOARD_WIDTH, this.currentTier);
  }

  private clampAimX(x: number, tier: number): number {
    const margin = getRadiusForTier(tier) + 6;
    return Math.max(margin, Math.min(BOARD_WIDTH - margin, x));
  }

  private setupInputListeners(): void {
    const onPointerDown = (e: PointerEvent) => {
      if (!this.started || this.isGameOver) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.isPointerAiming = true;
      this.aimX = this.clientXToBoardX(e.clientX);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!this.started || this.isGameOver) return;
      if (this.isPointerAiming && (this.activePointerId === null || e.pointerId === this.activePointerId)) {
        e.preventDefault();
        this.aimX = this.clientXToBoardX(e.clientX);
      } else if (e.pointerType === 'mouse') {
        this.aimX = this.clientXToBoardX(e.clientX);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!this.started || this.isGameOver) return;
      if (!this.isPointerAiming) return;
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      this.aimX = this.clientXToBoardX(e.clientX);
      this.isPointerAiming = false;
      this.activePointerId = null;
      this.tryDropCurrent();
    };

    const onPointerCancel = () => {
      this.isPointerAiming = false;
      this.activePointerId = null;
    };

    const preventTouchScroll = (e: TouchEvent) => {
      if (this.started && !this.isGameOver) {
        e.preventDefault();
      }
    };

    this.canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    this.canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    this.canvas.addEventListener('pointerup', onPointerUp, { passive: false });
    this.canvas.addEventListener('pointercancel', onPointerCancel);
    this.canvas.addEventListener('touchmove', preventTouchScroll, { passive: false });
  }

  public start(): void {
    if (!this.started) {
      this.started = true;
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
    this.grandTreeNotified = false;
    this.shakesLeft = INITIAL_SHAKES;
    this.rerollsLeft = INITIAL_REROLLS;
    this.recentSpawns = [];
    this.wildCharge = 0;
    this.wildQueued = false;
    this.feverRemaining = 0;
    this.comboCount = 0;
    this.lastMergeTime = 0;
    this.dangerElapsed = 0;
    this.isGameOver = false;
    this.started = alreadyStarted;

    this.currentTier = 0;
    this.nextTier = this.pickSmartSpawnTier();
    this.aimX = BOARD_WIDTH / 2;
    this.previewPop = 1;
    this.canDrop = true;
    this.dropReadyAt = 0;

    this.emitSnapshot();
  }

  private createOrnamentBody(tier: number, x: number, y: number, popInitial = 1, popVel = 0): OrnamentBody {
    const r = getRadiusForTier(tier);
    const clampedX = Math.max(r + 3, Math.min(BOARD_WIDTH - r - 3, x));
    const clampedY = Math.min(FLOOR_Y - r, y);

    const body = Matter.Bodies.circle(clampedX, clampedY, r, {
      restitution: 0.16,
      friction: 0.08,
      frictionStatic: 0.14,
      frictionAir: 0.004,
      density: tier === WILD_TIER ? 0.0014 : 0.0012 + tier * 0.00018,
      slop: 0.02,
      label: tier === WILD_TIER ? 'wild-gift' : `tier-${tier}`,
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
    if (!this.canDrop || this.isGameOver) return;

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
    // Never waste a reroll if the player already holds a precious Wild Gift Orb!
    if (this.currentTier === WILD_TIER) {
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
    const r = getRadiusForTier(tier);
    const angle = this.currentTiltX * MAX_TILT_RAD;
    const dirX = Math.sin(angle);
    const dirY = Math.cos(angle);

    // Distance along tilted gravity ray until touching floor or side walls
    let bestT = (FLOOR_Y - r - DROP_Y) / Math.max(0.25, dirY);
    if (dirX > 0.001) {
      const wallT = (BOARD_WIDTH - r - 3 - startX) / dirX;
      if (wallT > 0 && wallT < bestT) bestT = wallT;
    } else if (dirX < -0.001) {
      const wallT = (r + 3 - startX) / dirX;
      if (wallT > 0 && wallT < bestT) bestT = wallT;
    }

    let hitBody: OrnamentBody | null = null;

    // Exact ray-circle sweep along tilted gravity direction
    for (const body of this.bodies) {
      const bt = body.ornamentTier;
      if (bt === undefined || body.merging) continue;
      if (body.position.y <= DROP_Y + 4) continue;
      const br = getRadiusForTier(bt);
      const sumR = r + br;

      const ocX = startX - body.position.x;
      const ocY = DROP_Y - body.position.y;
      // Solve |oc + t*dir|^2 = sumR^2 (dir is unit vector)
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

    const isWild = tier === WILD_TIER || hitBody?.ornamentTier === WILD_TIER;
    const canMerge = hitBody !== null && (isWild || hitBody.ornamentTier === tier);

    return {
      x: landX,
      y: landY,
      hitBody,
      canMerge,
      isWildUpgrade: hitBody !== null && isWild,
    };
  }

  private applySameTierMagnet(): void {
    const list = Array.from(this.bodies);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.merging || a.ornamentTier === undefined) continue;
      const ra = getRadiusForTier(a.ornamentTier);

      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.merging || b.ornamentTier === undefined) continue;
        const isPair =
          a.ornamentTier === b.ornamentTier ||
          a.ornamentTier === WILD_TIER ||
          b.ornamentTier === WILD_TIER;
        if (!isPair) continue;

        const rb = getRadiusForTier(b.ornamentTier);
        const dx = b.position.x - a.position.x;
        const dy = b.position.y - a.position.y;
        const dist = Math.hypot(dx, dy);
        const gap = dist - (ra + rb);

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

  private advanceWildCharge(): void {
    if (this.wildQueued || this.currentTier === WILD_TIER || this.nextTier === WILD_TIER) return;
    this.wildCharge += 1;
    if (this.wildCharge >= MERGES_FOR_WILD) {
      this.wildCharge = 0;
      this.wildQueued = true;
      // Immediately promote upcoming `nextTier` into the Wild Gift Orb so player sees it right away!
      this.nextTier = WILD_TIER;
      this.wildQueued = false;
      this.callbacks.onWildReady();
    }
  }

  private processPendingMerges(now: number): void {
    if (this.pendingMerges.length === 0) return;
    const queue = this.pendingMerges.splice(0, this.pendingMerges.length);

    for (const [a, b] of queue) {
      if (!this.bodies.has(a) || !this.bodies.has(b)) continue;
      const ta = a.ornamentTier ?? 0;
      const tb = b.ornamentTier ?? 0;

      const isWildMerge = ta === WILD_TIER || tb === WILD_TIER;
      let spawnX = (a.position.x + b.position.x) / 2;
      let spawnY = (a.position.y + b.position.y) / 2;
      let targetTier = ta;

      if (isWildMerge) {
        if (ta === WILD_TIER && tb === WILD_TIER) {
          // Two Wild Orbs fuse into a Chubby Snowman!
          targetTier = 4; // +1 -> 5
        } else {
          const normalBody = ta === WILD_TIER ? b : a;
          targetTier = normalBody.ornamentTier ?? 0;
          spawnX = normalBody.position.x;
          spawnY = normalBody.position.y;
        }
      }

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

      // Trigger 8-second Aurora x2 Fever on Combo x3+!
      if (this.comboCount >= 3) {
        const wasActive = this.feverRemaining > 0;
        this.feverRemaining = FEVER_DURATION_SEC;
        if (!wasActive) {
          this.callbacks.onFeverStart();
        }
      }

      const feverMult = this.feverRemaining > 0 ? 2 : 1;

      if (targetTier < MAX_TIER) {
        const nextTier = targetTier + 1;
        const mergedBody = this.createOrnamentBody(nextTier, spawnX, spawnY, 0.56, 7.2);
        mergedBody.hasCollided = true;
        mergedBody.squashVel = -2.1;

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
        if (!isWildMerge) {
          this.advanceWildCharge();
        }
        this.addScore(points, nextTier);

        this.effects.spawnMergeBurst(mergedBody.position.x, mergedBody.position.y, nextTier, points, this.comboCount);
        if (isWildMerge) {
          this.callbacks.onWildUpgrade(nextTier, points);
        } else {
          this.callbacks.onMerge(nextTier, this.comboCount, points);
        }

        if (nextTier === MAX_TIER) {
          this.effects.spawnGrandCelebration(BOARD_WIDTH, BOARD_HEIGHT);
          if (!this.grandTreeNotified) {
            this.grandTreeNotified = true;
            this.callbacks.onGrandTree();
          }
        }
      } else {
        const points = (isWildMerge ? 2048 : 4096) * feverMult;
        this.addScore(points, MAX_TIER);
        this.effects.spawnMergeBurst(spawnX, spawnY, MAX_TIER, points, this.comboCount);
        this.effects.spawnGrandCelebration(BOARD_WIDTH, BOARD_HEIGHT);
        if (isWildMerge) {
          this.callbacks.onWildUpgrade(MAX_TIER, points);
        } else {
          this.callbacks.onMerge(MAX_TIER, this.comboCount, points);
        }
      }
    }
  }

  private addScore(points: number, achievedTier: number): void {
    this.score += points;
    if (achievedTier > this.maxTierThisRun) {
      this.maxTierThisRun = achievedTier;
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
    for (const body of this.bodies) {
      const tier = body.ornamentTier;
      if (tier === undefined) continue;
      const age = now - (body.spawnedAt ?? now);
      if (!body.hasCollided && age < 1300) continue;
      if (age < 750 && body.velocity.y > 0.8) continue;

      const topEdge = body.position.y - getRadiusForTier(tier);
      if (topEdge < DANGER_Y) {
        breaching = true;
        break;
      }
    }

    const prevRatio = Math.min(1, this.dangerElapsed / DANGER_HOLD_SECONDS);
    if (breaching) {
      this.dangerElapsed += dt;
      if (this.dangerElapsed >= DANGER_HOLD_SECONDS) {
        this.isGameOver = true;
        this.dangerElapsed = DANGER_HOLD_SECONDS;
        this.emitSnapshot();
        this.callbacks.onGameOver(this.getSnapshot());
        return;
      }
    } else {
      this.dangerElapsed = Math.max(0, this.dangerElapsed - dt * 2.2);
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

    for (const m of this.motes) {
      m.phase += dt * 1.1;
      m.y += m.speedY * dt;
      m.x += Math.sin(m.phase) * 7 * dt;
      if (m.y > BOARD_HEIGHT + 6) {
        m.y = -6;
        m.x = Math.random() * BOARD_WIDTH;
      }
    }
  }

  private loop = (now: number): void => {
    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.pulseClock += rawDt;

    if (!this.canDrop && now >= this.dropReadyAt) {
      this.canDrop = true;
    }

    if (!this.isGameOver) {
      this.physicsAccumulator += rawDt * 1000;
      while (this.physicsAccumulator >= FIXED_STEP_MS) {
        this.applyTiltedGravity();
        this.applySameTierMagnet();
        Matter.Engine.update(this.engine, FIXED_STEP_MS);
        this.processPendingMerges(now);
        this.physicsAccumulator -= FIXED_STEP_MS;
      }
      this.checkDangerLine(rawDt, now);
    }

    this.updateSprings(rawDt);
    this.effects.update(rawDt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private drawFairyLights(ctx: CanvasRenderingContext2D): void {
    const feverBoost = this.feverRemaining > 0 ? 2.4 : 1.0;
    ctx.save();

    ctx.beginPath();
    ctx.moveTo(4, 7);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.25, 29, BOARD_WIDTH * 0.5, 8);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.75, 29, BOARD_WIDTH - 4, 7);
    ctx.strokeStyle = 'rgba(5, 10, 22, 0.45)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.25, 28, BOARD_WIDTH * 0.5, 7);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.75, 28, BOARD_WIDTH - 4, 6);
    ctx.strokeStyle = '#334d3f';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, 5.4);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.25, 27.2, BOARD_WIDTH * 0.5, 6.4);
    ctx.quadraticCurveTo(BOARD_WIDTH * 0.75, 27.2, BOARD_WIDTH - 4, 5.4);
    ctx.strokeStyle = 'rgba(255, 226, 152, 0.58)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const microCount = 22;
    for (let i = 1; i < microCount; i++) {
      const t = i / microCount;
      const mx = 10 + t * (BOARD_WIDTH - 20);
      const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      const my = 6.5 + 4 * u * (1 - u) * 11;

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
        mg.addColorStop(0, `rgba(255, 246, 204, ${0.85 * spark})`);
        mg.addColorStop(1, 'rgba(255, 224, 130, 0)');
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

      ctx.save();
      ctx.translate(bulb.x, bulb.y);
      ctx.rotate(bulb.tilt);
      ctx.scale(s, s);

      const haloR = (this.feverRemaining > 0 ? 24 : 20) * twinkle;
      const outerHalo = ctx.createRadialGradient(0, 7.5, 1, 0, 7.5, haloR);
      outerHalo.addColorStop(0, bulb.glow);
      outerHalo.addColorStop(0.35, 'rgba(255, 226, 152, 0.24)');
      outerHalo.addColorStop(1, 'rgba(255, 217, 112, 0)');
      ctx.globalAlpha = 0.65 * twinkle;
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

      if (wave > 0.62) {
        const starAlpha = ((wave - 0.62) / 0.38) * 0.9;
        const starR = 3.2 + (wave - 0.62) * 5;
        ctx.save();
        ctx.translate(-1.3, 6.2);
        ctx.globalAlpha = starAlpha;
        ctx.strokeStyle = '#fffdf0';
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

    // Sleek glowing spirit-level gravity indicator along bottom lip when tilt mode is active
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

  private drawWildAura(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    const pulse = 1 + Math.sin(this.pulseClock * 6.5) * 0.08;
    const glow = ctx.createRadialGradient(x, y, r * 0.65, x, y, r * 1.65 * pulse);
    glow.addColorStop(0, 'rgba(255, 228, 122, 0.56)');
    glow.addColorStop(0.55, 'rgba(255, 118, 148, 0.25)');
    glow.addColorStop(1, 'rgba(255, 228, 122, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting mini golden star sparkles around Wild Gift Orb
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 3; i++) {
      const a = this.pulseClock * 2.4 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * (r + 5);
      const sy = Math.sin(a) * (r + 5);
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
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

    // Warm emerald-gold aurora glow during Fever x2 mode!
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

    this.drawSnowbankPedestal(ctx);
    this.drawFairyLights(ctx);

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
    if (this.started && !this.isGameOver && this.canDrop) {
      const r = getRadiusForTier(this.currentTier);
      const x = this.clampAimX(this.aimX, this.currentTier);
      predicted = this.predictLanding(x, this.currentTier);

      ctx.save();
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
          ctx.fillStyle = predicted.isWildUpgrade
            ? `rgba(255, 130, 152, ${0.22 * pulse})`
            : `rgba(255, 224, 110, ${0.18 * pulse})`;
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
          const label = predicted.isWildUpgrade ? '🎁 撞中升1阶！' : '✨ 可合成';
          ctx.strokeText(label, predicted.x, tagY);
          ctx.fillStyle = predicted.isWildUpgrade ? '#ffd3e0' : '#ffe878';
          ctx.fillText(label, predicted.x, tagY);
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

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, Math.max(8, DROP_Y - r - 2));
      ctx.strokeStyle = 'rgba(255, 224, 140, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      this.drawDropStar(ctx, x, Math.max(10, DROP_Y - r - 3));

      const sway = Math.sin(this.pulseClock * 3.1) * 0.055;
      if (this.currentTier === WILD_TIER) {
        this.drawWildAura(ctx, x, DROP_Y, r);
        drawWildGiftSprite(ctx, x, DROP_Y, r, sway, this.previewPop, this.previewPop, true);
      } else {
        drawTierSprite(ctx, this.currentTier, x, DROP_Y, sway, this.previewPop, this.previewPop, undefined, true);
      }
      ctx.restore();
    }

    for (const body of this.bodies) {
      const tier = body.ornamentTier;
      if (tier === undefined) continue;
      const r = getRadiusForTier(tier);
      const pop = body.popScale ?? 1;
      const sq = body.squash ?? 0;
      const sx = pop * (1 - sq);
      const sy = pop * (1 + sq);

      if (predicted?.canMerge && predicted.hitBody === body) {
        const pulse = 1 + Math.sin(this.pulseClock * 8) * 0.06;
        const glow = ctx.createRadialGradient(
          body.position.x,
          body.position.y,
          r * 0.75,
          body.position.x,
          body.position.y,
          r * 1.38 * pulse
        );
        glow.addColorStop(0, predicted.isWildUpgrade ? 'rgba(255, 168, 188, 0.62)' : 'rgba(255, 232, 122, 0.55)');
        glow.addColorStop(1, 'rgba(255, 232, 122, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(body.position.x, body.position.y, r * 1.38 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      if (tier === WILD_TIER) {
        this.drawWildAura(ctx, body.position.x, body.position.y, r);
        drawWildGiftSprite(ctx, body.position.x, body.position.y, r, body.angle, sx, sy, true);
        continue;
      }

      if (tier === MAX_TIER) {
        const pulse = 1 + Math.sin(this.pulseClock * 4.5) * 0.07;
        const glow = ctx.createRadialGradient(
          body.position.x,
          body.position.y,
          r * 0.72,
          body.position.x,
          body.position.y,
          r * 1.28 * pulse
        );
        glow.addColorStop(0, 'rgba(255, 226, 118, 0.44)');
        glow.addColorStop(1, 'rgba(255, 226, 118, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(body.position.x, body.position.y, r * 1.28 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      drawTierSprite(ctx, tier, body.position.x, body.position.y, body.angle, sx, sy, undefined, true);
    }

    this.effects.render(ctx);
    ctx.restore();
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    Matter.World.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
  }
}
