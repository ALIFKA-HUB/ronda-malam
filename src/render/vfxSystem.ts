import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_SPAWN,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  WEAPONS,
} from '../core/config';
import { createMulberry32 } from '../core/rng';
import type { EnemyKind, GameEvent, GameStateSnapshot } from '../core/types';
import { drawPixelCircleOutline } from './lightingPass';
import { PALETTE } from './palette';
import type { SpriteAtlas } from './spriteCompiler';
import { PIXEL_FONT_5X7 } from './sprites';
import type { PuddleSpot, TorchSpot } from './worldBaker';

export const MAX_PARTICLES = 320;
export const MAX_POPUPS = 60;
export const MAX_SOULS = 40;
export const MAX_DECALS = 24;
export const MAX_SHOCKWAVES = 20;
export const MAX_RAIN = 55;
export const MAX_RIPPLES = 18;
export const MAX_LEAVES = 16;
export const FIREFLY_COUNT = 24;

export const LEVEL_UP_BEAM_DURATION = 0.65;
export const LEVEL_UP_BEAM_MAX_WIDTH = 22;
export const MUZZLE_FLASH_DURATION = 0.05;
export const SLAM_DECAL_DURATION = 4.5;

export type ParticleShape = 'square' | 'spark_cross' | 'ember' | 'smoke';
export type DecalKind = 'slam_cracks' | 'landing_dust';

export type PuddleRegion = PuddleSpot;
export type TorchPoint = TorchSpot;

export interface VfxActiveCounts {
  particles: number;
  popups: number;
  souls: number;
  decals: number;
  shockwaves: number;
  ripples: number;
}

export interface VfxPoolCapacities {
  particles: number;
  popups: number;
  souls: number;
  decals: number;
  shockwaves: number;
  rain: number;
  ripples: number;
  leaves: number;
  fireflies: number;
}

export interface LevelUpBeamState {
  active: boolean;
  timer: number;
  maxDuration: number;
  width: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  riseAccel: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: ParticleShape;
}

interface DamagePopupSlot {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  attachToPlayer: boolean;
}

interface SoulSlot {
  active: boolean;
  x: number;
  y: number;
  originX: number;
  vy: number;
  phase: number;
  life: number;
  maxLife: number;
  tint: string;
}

interface DecalSlot {
  active: boolean;
  kind: DecalKind;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  seed: number;
}

interface ShockwaveSlot {
  active: boolean;
  x: number;
  y: number;
  startRadius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  innerColor: string | null;
  dashStep: number;
}

interface RainSlot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  segments: number;
  depth: 0 | 1;
}

interface RippleSlot {
  active: boolean;
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface LeafSlot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
}

interface FireflySlot {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  ampX: number;
  ampY: number;
}

const ENEMY_PARTICLE_COLORS: Record<EnemyKind, readonly string[]> = {
  tuyul: [PALETTE.tuyulPale, PALETTE.ghostWhite, PALETTE.hansipGreen, PALETTE.hansipShade],
  pocong: [PALETTE.ghostWhite, PALETTE.panelBorder, PALETTE.stoneGray, PALETTE.dangerRed],
  kuntilanak: [PALETTE.ghostWhite, PALETTE.spiritPurple, PALETTE.spiritCyan, PALETTE.hairVoid],
  pocong_merah: [PALETTE.dangerRed, PALETTE.crimsonShade, PALETTE.emberOrange, PALETTE.lanternGlow],
  genderuwo: [
    PALETTE.hairVoid,
    PALETTE.dangerRed,
    PALETTE.emberOrange,
    PALETTE.lanternGlow,
    PALETTE.warmCream,
  ],
};

const ENEMY_SOUL_TINT: Record<EnemyKind, string> = {
  tuyul: PALETTE.tuyulPale,
  pocong: PALETTE.ghostWhite,
  kuntilanak: PALETTE.spiritCyan,
  pocong_merah: PALETTE.emberOrange,
  genderuwo: PALETTE.dangerRed,
};

const LEAF_COLORS: readonly string[] = [
  PALETTE.foliageLight,
  PALETTE.woodBamboo,
  PALETTE.bambooLight,
  PALETTE.jamuGold,
];

const GOLD_CONFETTI_COLORS: readonly string[] = [
  PALETTE.paleLantern,
  PALETTE.lanternGlow,
  PALETTE.emberOrange,
  PALETTE.warmCream,
];

export function drawPixelBitmapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  topY: number,
  color: string,
): void {
  const charW = 5;
  const gap = 1;
  const totalW = text.length * (charW + gap) - gap;
  const startX = Math.round(centerX - totalW / 2);
  const startY = Math.round(topY);

  for (let pass = 0; pass < 2; pass += 1) {
    ctx.fillStyle = pass === 0 ? PALETTE.midnightInk : color;
    const ox = pass === 0 ? 1 : 0;
    const oy = pass === 0 ? 1 : 0;

    for (let c = 0; c < text.length; c += 1) {
      const glyph = PIXEL_FONT_5X7[text[c]];
      if (!glyph) continue;
      const gx = startX + c * (charW + gap) + ox;
      for (let row = 0; row < 7; row += 1) {
        const line = glyph[row];
        for (let col = 0; col < 5; col += 1) {
          if (line[col] === '#') {
            ctx.fillRect(gx + col, startY + row + oy, 1, 1);
          }
        }
      }
    }
  }
}

function drawEllipseOutlinePixels(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  const irx = Math.max(2, Math.round(rx));
  const iry = Math.max(1, Math.round(ry));
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  ctx.fillStyle = color;

  const steps = Math.max(8, Math.min(28, (irx + iry) * 2));
  let lastPx = Number.NaN;
  let lastPy = Number.NaN;
  for (let i = 0; i < steps; i += 1) {
    const ang = (i / steps) * Math.PI * 2;
    const px = ix + Math.round(Math.cos(ang) * irx);
    const py = iy + Math.round(Math.sin(ang) * iry);
    if (px === lastPx && py === lastPy) continue;
    ctx.fillRect(px, py, 1, 1);
    lastPx = px;
    lastPy = py;
  }
}

export class VfxSystem {
  private readonly particles: ParticleSlot[] = [];
  private readonly popups: DamagePopupSlot[] = [];
  private readonly souls: SoulSlot[] = [];
  private readonly decals: DecalSlot[] = [];
  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly rain: RainSlot[] = [];
  private readonly ripples: RippleSlot[] = [];
  private readonly leaves: LeafSlot[] = [];
  private readonly fireflies: FireflySlot[] = [];

  private particleCursor = 0;
  private popupCursor = 0;
  private soulCursor = 0;
  private decalCursor = 0;
  private shockwaveCursor = 0;
  private rippleCursor = 0;

  private rng = createMulberry32(0x16b17);
  private lastPlayerX = PLAYER_SPAWN.x;
  private lastPlayerY = PLAYER_SPAWN.y;
  private lastPlayerFacing: 1 | -1 = 1;

  private levelUpBeamTimer = 0;
  private muzzleFlashTimer = 0;
  private muzzleFlashAngle = 0;
  private muzzleNeedsAim = false;

  private footstepTimer = 0;
  private emberTimer = 0;
  private emberTorchCursor = 0;
  private rippleTimer = 0;
  private saltTimer = 0;
  private kuntiTrailTimer = 0;
  private prevAuraPulseTimer = 0;

  private readonly dashingEnemyIds = new Set<number>();
  private readonly outboundSandalIds = new Set<number>();
  private readonly ketapelPierceMap = new Map<number, number>();

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        drag: 4,
        riseAccel: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        color: PALETTE.textCrisp,
        shape: 'square',
      });
    }

    for (let i = 0; i < MAX_POPUPS; i += 1) {
      this.popups.push({
        active: false,
        x: 0,
        y: 0,
        vy: -24,
        life: 0,
        maxLife: 0.45,
        text: '',
        color: PALETTE.textCrisp,
        attachToPlayer: false,
      });
    }

    for (let i = 0; i < MAX_SOULS; i += 1) {
      this.souls.push({
        active: false,
        x: 0,
        y: 0,
        originX: 0,
        vy: -22,
        phase: 0,
        life: 0,
        maxLife: 0.75,
        tint: PALETTE.spiritCyan,
      });
    }

    for (let i = 0; i < MAX_DECALS; i += 1) {
      this.decals.push({
        active: false,
        kind: 'slam_cracks',
        x: 0,
        y: 0,
        radius: 52,
        life: 0,
        maxLife: SLAM_DECAL_DURATION,
        seed: 1,
      });
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i += 1) {
      this.shockwaves.push({
        active: false,
        x: 0,
        y: 0,
        startRadius: 4,
        maxRadius: 32,
        life: 0,
        maxLife: 0.35,
        color: PALETTE.spiritCyan,
        innerColor: null,
        dashStep: 1,
      });
    }

    const weatherRng = createMulberry32(0x7261696e);
    for (let i = 0; i < MAX_RAIN; i += 1) {
      const depth: 0 | 1 = i % 2 === 0 ? 0 : 1;
      const speed = depth === 0 ? 185 + weatherRng() * 40 : 140 + weatherRng() * 30;
      this.rain.push({
        x: weatherRng() * VIRTUAL_WIDTH,
        y: weatherRng() * VIRTUAL_HEIGHT,
        vx: -speed * 0.24,
        vy: speed,
        segments: depth === 0 ? 3 : 2,
        depth,
      });
    }

    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      this.ripples.push({
        active: false,
        x: 0,
        y: 0,
        maxRadius: 6,
        life: 0,
        maxLife: 0.45,
      });
    }

    for (let i = 0; i < MAX_LEAVES; i += 1) {
      this.leaves.push({
        x: weatherRng() * VIRTUAL_WIDTH,
        y: weatherRng() * VIRTUAL_HEIGHT,
        vx: -(16 + weatherRng() * 20),
        vy: 8 + weatherRng() * 11,
        phase: weatherRng() * Math.PI * 2,
        color: LEAF_COLORS[i % LEAF_COLORS.length],
      });
    }

    const flyRng = createMulberry32(0x4b554e);
    for (let i = 0; i < FIREFLY_COUNT; i += 1) {
      this.fireflies.push({
        baseX: 60 + flyRng() * (ARENA_WIDTH - 120),
        baseY: 60 + flyRng() * (ARENA_HEIGHT - 120),
        phase: flyRng() * Math.PI * 2,
        speed: 0.65 + flyRng() * 0.9,
        ampX: 14 + flyRng() * 28,
        ampY: 12 + flyRng() * 22,
      });
    }
  }

  reset(): void {
    for (let i = 0; i < this.particles.length; i += 1) this.particles[i].active = false;
    for (let i = 0; i < this.popups.length; i += 1) this.popups[i].active = false;
    for (let i = 0; i < this.souls.length; i += 1) this.souls[i].active = false;
    for (let i = 0; i < this.decals.length; i += 1) this.decals[i].active = false;
    for (let i = 0; i < this.shockwaves.length; i += 1) this.shockwaves[i].active = false;
    for (let i = 0; i < this.ripples.length; i += 1) this.ripples[i].active = false;

    this.particleCursor = 0;
    this.popupCursor = 0;
    this.soulCursor = 0;
    this.decalCursor = 0;
    this.shockwaveCursor = 0;
    this.rippleCursor = 0;

    this.lastPlayerX = PLAYER_SPAWN.x;
    this.lastPlayerY = PLAYER_SPAWN.y;
    this.lastPlayerFacing = 1;
    this.levelUpBeamTimer = 0;
    this.muzzleFlashTimer = 0;
    this.muzzleFlashAngle = 0;
    this.muzzleNeedsAim = false;
    this.footstepTimer = 0;
    this.emberTimer = 0;
    this.rippleTimer = 0;
    this.saltTimer = 0;
    this.kuntiTrailTimer = 0;
    this.prevAuraPulseTimer = 0;

    this.dashingEnemyIds.clear();
    this.outboundSandalIds.clear();
    this.ketapelPierceMap.clear();
  }

  getActiveRainCount(phaseIndex: number): number {
    if (phaseIndex >= 3) return MAX_RAIN;
    if (phaseIndex === 2) return 28;
    return 0;
  }

  isLeavesActive(phaseIndex: number): boolean {
    return phaseIndex >= 1;
  }

  getLevelUpBeamState(): LevelUpBeamState {
    if (this.levelUpBeamTimer <= 0) {
      return {
        active: false,
        timer: 0,
        maxDuration: LEVEL_UP_BEAM_DURATION,
        width: 0,
      };
    }
    const norm = Math.max(0, Math.min(1, this.levelUpBeamTimer / LEVEL_UP_BEAM_DURATION));
    return {
      active: true,
      timer: this.levelUpBeamTimer,
      maxDuration: LEVEL_UP_BEAM_DURATION,
      width: LEVEL_UP_BEAM_MAX_WIDTH * norm,
    };
  }

  getMuzzleFlashTimer(): number {
    return this.muzzleFlashTimer;
  }

  getActiveCounts(): VfxActiveCounts {
    let particles = 0;
    let popups = 0;
    let souls = 0;
    let decals = 0;
    let shockwaves = 0;
    let ripples = 0;

    for (let i = 0; i < this.particles.length; i += 1) {
      if (this.particles[i].active) particles += 1;
    }
    for (let i = 0; i < this.popups.length; i += 1) {
      if (this.popups[i].active) popups += 1;
    }
    for (let i = 0; i < this.souls.length; i += 1) {
      if (this.souls[i].active) souls += 1;
    }
    for (let i = 0; i < this.decals.length; i += 1) {
      if (this.decals[i].active) decals += 1;
    }
    for (let i = 0; i < this.shockwaves.length; i += 1) {
      if (this.shockwaves[i].active) shockwaves += 1;
    }
    for (let i = 0; i < this.ripples.length; i += 1) {
      if (this.ripples[i].active) ripples += 1;
    }

    return { particles, popups, souls, decals, shockwaves, ripples };
  }

  getPoolCapacities(): VfxPoolCapacities {
    return {
      particles: this.particles.length,
      popups: this.popups.length,
      souls: this.souls.length,
      decals: this.decals.length,
      shockwaves: this.shockwaves.length,
      rain: this.rain.length,
      ripples: this.ripples.length,
      leaves: this.leaves.length,
      fireflies: this.fireflies.length,
    };
  }

  spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string,
    shape: ParticleShape = 'square',
    drag = 4,
    riseAccel = 0,
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.drag = drag;
    slot.riseAccel = riseAccel;
    slot.life = maxLife;
    slot.maxLife = Math.max(0.01, maxLife);
    slot.size = size;
    slot.color = color;
    slot.shape = shape;
  }

  spawnPopup(
    x: number,
    y: number,
    text: string,
    color: string,
    attachToPlayer: boolean,
  ): void {
    const slot = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vy = -25;
    slot.life = 0.45;
    slot.maxLife = 0.45;
    slot.text = text;
    slot.color = color;
    slot.attachToPlayer = attachToPlayer;
  }

  spawnSoul(x: number, y: number, tint: string = PALETTE.spiritCyan): void {
    const slot = this.souls[this.soulCursor];
    this.soulCursor = (this.soulCursor + 1) % MAX_SOULS;
    slot.active = true;
    slot.x = x;
    slot.y = y - 2;
    slot.originX = x;
    slot.vy = -(20 + this.rng() * 10);
    slot.phase = this.rng() * Math.PI * 2;
    slot.life = 0.72;
    slot.maxLife = 0.72;
    slot.tint = tint;
  }

  spawnDecal(
    kind: DecalKind,
    x: number,
    y: number,
    radius: number,
    maxLife = SLAM_DECAL_DURATION,
  ): void {
    const slot = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % MAX_DECALS;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.life = maxLife;
    slot.maxLife = Math.max(0.05, maxLife);
    slot.seed = Math.floor(this.rng() * 10000) + 1;
  }

  spawnShockwave(
    x: number,
    y: number,
    startRadius: number,
    maxRadius: number,
    maxLife: number,
    color: string,
    innerColor: string | null = null,
    dashStep = 1,
  ): void {
    const slot = this.shockwaves[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % MAX_SHOCKWAVES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.startRadius = startRadius;
    slot.maxRadius = maxRadius;
    slot.life = maxLife;
    slot.maxLife = Math.max(0.05, maxLife);
    slot.color = color;
    slot.innerColor = innerColor;
    slot.dashStep = dashStep;
  }

  spawnRipple(x: number, y: number, maxRadius = 6): void {
    const slot = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.maxRadius = maxRadius;
    slot.life = 0.42;
    slot.maxLife = 0.42;
  }

  ingestEvents(events: readonly GameEvent[]): void {
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'HIT_ENEMY') {
        const isBig = ev.damage >= 28;
        this.spawnPopup(
          ev.x + (this.rng() - 0.5) * 8,
          ev.y - 10,
          String(ev.damage),
          isBig ? PALETTE.lanternGlow : PALETTE.textCrisp,
          false,
        );
        // Cross-spark (+) impact flash (white-gold) + directional sparks
        this.spawnParticle(
          ev.x + (this.rng() - 0.5) * 4,
          ev.y + (this.rng() - 0.5) * 4,
          0,
          0,
          0.11,
          2,
          isBig ? PALETTE.paleLantern : PALETTE.textCrisp,
          'spark_cross',
          1,
        );
        const sparkCount = isBig ? 4 : 2;
        for (let s = 0; s < sparkCount; s += 1) {
          const ang = this.rng() * Math.PI * 2;
          const spd = 28 + this.rng() * 38;
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            0.16 + this.rng() * 0.1,
            1,
            s % 2 === 0 ? PALETTE.lanternGlow : PALETTE.paleLantern,
            'square',
            5,
          );
        }
      } else if (ev.type === 'ENEMY_KILLED') {
        const colors = ENEMY_PARTICLE_COLORS[ev.kind];
        const count = ev.kind === 'genderuwo' ? 28 : ev.kind === 'pocong_merah' ? 16 : 8;
        for (let p = 0; p < count; p += 1) {
          const angle = this.rng() * Math.PI * 2;
          const speed = 22 + this.rng() * (ev.kind === 'genderuwo' ? 80 : 46);
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            0.26 + this.rng() * 0.28,
            ev.kind === 'genderuwo' ? 3 : 2,
            colors[p % colors.length],
            p % 4 === 0 ? 'spark_cross' : 'square',
          );
        }

        // Rising soul_wisp + expanding soul-pop ring (0.45s)
        const soulCount = ev.kind === 'genderuwo' ? 4 : ev.kind === 'pocong_merah' ? 2 : 1;
        const soulTint = ENEMY_SOUL_TINT[ev.kind];
        for (let s = 0; s < soulCount; s += 1) {
          const ox = soulCount === 1 ? 0 : (s - (soulCount - 1) / 2) * 7;
          this.spawnSoul(ev.x + ox, ev.y, soulTint);
        }
        const popMaxR = ev.kind === 'genderuwo' ? 32 : ev.kind === 'pocong_merah' ? 20 : 12;
        this.spawnShockwave(
          ev.x,
          ev.y,
          3,
          popMaxR,
          0.45,
          ev.kind === 'genderuwo' ? PALETTE.emberOrange : PALETTE.spiritCyan,
          PALETTE.ghostWhite,
          2,
        );
      } else if (ev.type === 'SHOOT_KETAPEL') {
        this.muzzleFlashTimer = MUZZLE_FLASH_DURATION;
        this.muzzleNeedsAim = true;
        this.muzzleFlashAngle = this.lastPlayerFacing >= 0 ? 0 : Math.PI;
        for (let s = 0; s < 3; s += 1) {
          const spread = (this.rng() - 0.5) * 0.8;
          const ang = this.muzzleFlashAngle + spread;
          const spd = 45 + this.rng() * 40;
          this.spawnParticle(
            this.lastPlayerX + Math.cos(this.muzzleFlashAngle) * 6,
            this.lastPlayerY + Math.sin(this.muzzleFlashAngle) * 6,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            0.14,
            1,
            s === 0 ? PALETTE.paleLantern : PALETTE.emberOrange,
            'square',
            6,
          );
        }
      } else if (ev.type === 'SWING_SANDAL') {
        for (let s = 0; s < 3; s += 1) {
          const ang = this.rng() * Math.PI * 2;
          this.spawnParticle(
            this.lastPlayerX,
            this.lastPlayerY,
            Math.cos(ang) * 24,
            Math.sin(ang) * 24,
            0.18,
            1,
            s % 2 === 0 ? PALETTE.spiritCyan : PALETTE.warmCream,
            'square',
          );
        }
      } else if (ev.type === 'PLAYER_HURT') {
        this.spawnPopup(
          this.lastPlayerX,
          this.lastPlayerY - 12,
          `-${ev.damage}`,
          PALETTE.dangerRed,
          true,
        );
        for (let s = 0; s < 6; s += 1) {
          const ang = (s / 6) * Math.PI * 2 + this.rng() * 0.4;
          this.spawnParticle(
            this.lastPlayerX,
            this.lastPlayerY,
            Math.cos(ang) * 42,
            Math.sin(ang) * 42,
            0.22,
            2,
            s % 2 === 0 ? PALETTE.dangerRed : PALETTE.crimsonShade,
            'square',
          );
        }
      } else if (ev.type === 'BOSS_SPAWN') {
        this.spawnShockwave(ev.x, ev.y, 10, 62, 0.55, PALETTE.dangerRed, PALETTE.emberOrange, 1);
        for (let p = 0; p < 18; p += 1) {
          const ang = (p / 18) * Math.PI * 2;
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(ang) * (40 + this.rng() * 35),
            Math.sin(ang) * (40 + this.rng() * 35),
            0.42,
            2,
            p % 2 === 0 ? PALETTE.dangerRed : PALETTE.spiritPurple,
            'square',
          );
        }
      } else if (ev.type === 'BOSS_SLAM') {
        this.spawnDecal('slam_cracks', ev.x, ev.y, ev.radius, SLAM_DECAL_DURATION);
        this.spawnShockwave(ev.x, ev.y, 6, ev.radius, 0.28, PALETTE.textCrisp, PALETTE.dangerRed, 1);
        for (let p = 0; p < 18; p += 1) {
          const angle = (p / 18) * Math.PI * 2;
          const spd = 55 + this.rng() * 30;
          this.spawnParticle(
            ev.x + Math.cos(angle) * 10,
            ev.y + Math.sin(angle) * 10,
            Math.cos(angle) * spd,
            Math.sin(angle) * spd,
            0.38,
            p % 3 === 0 ? 3 : 2,
            p % 3 === 0
              ? PALETTE.emberOrange
              : p % 2 === 0
                ? PALETTE.dangerRed
                : PALETTE.warmCream,
            p % 5 === 0 ? 'spark_cross' : 'square',
          );
        }
      } else if (ev.type === 'PICKUP_CHEST') {
        this.spawnPopup(ev.x, ev.y - 12, `+${ev.heal}`, PALETTE.hansipGreen, false);
        this.spawnShockwave(ev.x, ev.y, 4, 28, 0.4, PALETTE.lanternGlow, PALETTE.paleLantern, 1);
        for (let p = 0; p < 16; p += 1) {
          const angle = (p / 16) * Math.PI * 2;
          const spd = 34 + this.rng() * 34;
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(angle) * spd,
            Math.sin(angle) * spd - 12,
            0.46,
            2,
            GOLD_CONFETTI_COLORS[p % GOLD_CONFETTI_COLORS.length],
            'square',
            3,
          );
        }
      } else if (ev.type === 'LEVEL_UP') {
        this.levelUpBeamTimer = LEVEL_UP_BEAM_DURATION;
        this.spawnShockwave(
          this.lastPlayerX,
          this.lastPlayerY,
          6,
          44,
          0.52,
          PALETTE.paleLantern,
          PALETTE.lanternGlow,
          1,
        );
        for (let p = 0; p < 18; p += 1) {
          const angle = (p / 18) * Math.PI * 2;
          const spd = 28 + this.rng() * 38;
          this.spawnParticle(
            this.lastPlayerX,
            this.lastPlayerY,
            Math.cos(angle) * spd,
            Math.sin(angle) * spd - 16,
            0.52,
            2,
            GOLD_CONFETTI_COLORS[p % GOLD_CONFETTI_COLORS.length],
            p % 4 === 0 ? 'spark_cross' : 'square',
            2.5,
            -18,
          );
        }
      }
    }
  }

  update(
    rawDt: number,
    snapshot: GameStateSnapshot,
    torches: readonly TorchPoint[],
    puddles: readonly PuddleRegion[],
  ): void {
    const dt = Math.max(0, rawDt);
    this.lastPlayerX = snapshot.player.x;
    this.lastPlayerY = snapshot.player.y;
    this.lastPlayerFacing = snapshot.player.facingX;

    if (this.muzzleFlashTimer > 0) {
      if (this.muzzleNeedsAim) {
        this.muzzleNeedsAim = false;
        let newestId = -1;
        for (let i = 0; i < snapshot.projectiles.length; i += 1) {
          const pr = snapshot.projectiles[i];
          if (pr.kind === 'ketapel' && pr.id > newestId) {
            newestId = pr.id;
            this.muzzleFlashAngle = pr.angle;
          }
        }
      }
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }

    if (this.levelUpBeamTimer > 0 && snapshot.status === 'PLAYING') {
      this.levelUpBeamTimer = Math.max(0, this.levelUpBeamTimer - dt);
    }

    const activeSim = snapshot.status === 'PLAYING' || snapshot.status === 'CHAR_SELECT';
    if (!activeSim) return;

    const phaseIndex = snapshot.wave.currentPhaseIndex;

    // 1. Ambient torch rising embers (active from Wave 0 & CHAR_SELECT)
    if (torches.length > 0) {
      this.emberTimer += dt;
      while (this.emberTimer >= 0.085) {
        this.emberTimer -= 0.085;
        const torch = torches[this.emberTorchCursor % torches.length];
        this.emberTorchCursor += 1;
        this.spawnParticle(
          torch.x + (this.rng() - 0.5) * 4,
          torch.y - 10,
          (this.rng() - 0.5) * 8,
          -(14 + this.rng() * 14),
          0.48 + this.rng() * 0.32,
          1,
          this.rng() < 0.35 ? PALETTE.paleLantern : PALETTE.emberOrange,
          'ember',
          1.2,
          -10,
        );
      }
    }

    // 2. Gameplay state-transition juice (footsteps, aura pulse, pocong landing, kuntilanak mist, sandal turnaround, ketapel pierce)
    if (snapshot.status === 'PLAYING') {
      this.updateCombatTransitions(dt, snapshot);
    }

    // 3. Progressive wind leaves (Wave 1+)
    if (this.isLeavesActive(phaseIndex)) {
      const windMult = phaseIndex >= 3 ? 1.45 : phaseIndex >= 2 ? 1.2 : 1.0;
      for (let i = 0; i < this.leaves.length; i += 1) {
        const lf = this.leaves[i];
        lf.x += lf.vx * windMult * dt;
        lf.y += (lf.vy + Math.sin(lf.phase + lf.x * 0.05) * 6) * dt;
        if (lf.x < -6) {
          lf.x = VIRTUAL_WIDTH + 4;
          lf.y = (lf.y + 37) % VIRTUAL_HEIGHT;
        }
        if (lf.y > VIRTUAL_HEIGHT + 6) {
          lf.y = -4;
          lf.x = (lf.x + 71) % VIRTUAL_WIDTH;
        }
      }
    }

    // 4. Progressive rain streaks (Wave 2: 28, Wave 3-4: 55) & animated puddle ripples
    const rainCount = this.getActiveRainCount(phaseIndex);
    if (rainCount > 0) {
      for (let i = 0; i < rainCount; i += 1) {
        const drop = this.rain[i];
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
        if (drop.y > VIRTUAL_HEIGHT + 6) {
          drop.y -= VIRTUAL_HEIGHT + 12;
          drop.x = (drop.x + 53 + VIRTUAL_WIDTH) % VIRTUAL_WIDTH;
        }
        if (drop.x < -4) {
          drop.x += VIRTUAL_WIDTH + 8;
        }
      }

      if (puddles.length > 0) {
        const rippleInterval = phaseIndex >= 3 ? 0.09 : 0.16;
        this.rippleTimer += dt;
        while (this.rippleTimer >= rippleInterval) {
          this.rippleTimer -= rippleInterval;
          const puddle = puddles[Math.floor(this.rng() * puddles.length)];
          const rx = puddle.x + (this.rng() * 2 - 1) * Math.max(2, puddle.rx - 3);
          const ry = puddle.y + (this.rng() * 2 - 1) * Math.max(1, puddle.ry - 2);
          this.spawnRipple(rx, ry, 4 + Math.floor(this.rng() * 3));
        }
      }
    }

    // 5. Advance fixed ring-buffer pools (zero allocations)
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.vy += pt.riseAccel * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const damp = Math.max(0, 1 - pt.drag * dt);
      pt.vx *= damp;
      pt.vy *= damp;
    }

    for (let i = 0; i < this.popups.length; i += 1) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      if (pop.attachToPlayer) {
        pop.x = snapshot.player.x;
        pop.y = snapshot.player.y - 12;
        pop.attachToPlayer = false;
      }
      pop.life -= dt;
      if (pop.life <= 0) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
    }

    for (let i = 0; i < this.souls.length; i += 1) {
      const s = this.souls[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const age = s.maxLife - s.life;
      s.y += s.vy * dt;
      s.x = s.originX + Math.sin(age * 9 + s.phase) * 3.5;
    }

    for (let i = 0; i < this.decals.length; i += 1) {
      const d = this.decals[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) d.active = false;
    }

    for (let i = 0; i < this.shockwaves.length; i += 1) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) sw.active = false;
    }

    for (let i = 0; i < this.ripples.length; i += 1) {
      const rp = this.ripples[i];
      if (!rp.active) continue;
      rp.life -= dt;
      if (rp.life <= 0) rp.active = false;
    }
  }

  private updateCombatTransitions(dt: number, snapshot: GameStateSnapshot): void {
    const p = snapshot.player;

    // Player running footstep dirt puffs (0.14s cadence)
    if (p.isMoving) {
      this.footstepTimer += dt;
      if (this.footstepTimer >= 0.14) {
        this.footstepTimer -= 0.14;
        const footX = p.x - p.facingX * 3 + (this.rng() - 0.5) * 2;
        const footY = p.y + 6;
        this.spawnParticle(
          footX,
          footY,
          -p.facingX * (8 + this.rng() * 8),
          -(4 + this.rng() * 6),
          0.22,
          2,
          this.rng() < 0.5 ? PALETTE.warmDirt : PALETTE.mudShadow,
          'smoke',
          6,
        );
      }
    } else {
      this.footstepTimer = Math.min(this.footstepTimer, 0.08);
    }

    // Aura Garam shockwave pulse & rising salt specks
    const auraLv = p.weapons.aura_garam ?? 0;
    if (auraLv > 0) {
      const spec = WEAPONS.aura_garam.levels[auraLv - 1];
      if (p.auraPulseTimer > this.prevAuraPulseTimer + 0.02) {
        this.spawnShockwave(
          p.x,
          p.y,
          Math.max(8, Math.round(spec.radius * 0.35)),
          spec.radius + 2,
          0.26,
          PALETTE.spiritCyan,
          PALETTE.ghostWhite,
          2,
        );
      }
      this.saltTimer += dt;
      if (this.saltTimer >= 0.09) {
        this.saltTimer -= 0.09;
        const ang = this.rng() * Math.PI * 2;
        const dist = 6 + this.rng() * Math.max(4, spec.radius - 6);
        this.spawnParticle(
          p.x + Math.cos(ang) * dist,
          p.y + Math.sin(ang) * dist,
          (this.rng() - 0.5) * 4,
          -(12 + this.rng() * 10),
          0.35,
          1,
          this.rng() < 0.5 ? PALETTE.ghostWhite : PALETTE.spiritCyan,
          'square',
          1.5,
        );
      }
    }
    this.prevAuraPulseTimer = p.auraPulseTimer;

    // Pocong / Pocong Merah landing dust & Kuntilanak cyan mist trail
    this.kuntiTrailTimer += dt;
    const emitKuntiTrail = this.kuntiTrailTimer >= 0.14;
    if (emitKuntiTrail) this.kuntiTrailTimer -= 0.14;

    if (snapshot.enemies.length === 0) {
      this.dashingEnemyIds.clear();
    } else {
      for (let i = 0; i < snapshot.enemies.length; i += 1) {
        const e = snapshot.enemies[i];
        if (e.kind === 'pocong' || e.kind === 'pocong_merah') {
          if (e.isDashing) {
            this.dashingEnemyIds.add(e.id);
          } else if (this.dashingEnemyIds.has(e.id)) {
            this.dashingEnemyIds.delete(e.id);
            const isRed = e.kind === 'pocong_merah';
            const count = isRed ? 8 : 4;
            for (let d = 0; d < count; d += 1) {
              const ang = (d / count) * Math.PI * 2 + this.rng() * 0.3;
              const spd = isRed ? 24 + this.rng() * 16 : 14 + this.rng() * 12;
              this.spawnParticle(
                e.x,
                e.y + 5,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd * 0.5 - 4,
                0.26,
                isRed ? 2 : 1,
                isRed && d % 2 === 0 ? PALETTE.crimsonShade : PALETTE.warmDirt,
                'smoke',
                5,
              );
            }
            if (isRed) {
              this.spawnDecal('landing_dust', e.x, e.y + 5, 13, 0.85);
            }
          }
        } else if (e.kind === 'kuntilanak' && emitKuntiTrail) {
          this.spawnParticle(
            e.x + (this.rng() - 0.5) * 5,
            e.y + 2,
            (this.rng() - 0.5) * 6,
            -(6 + this.rng() * 6),
            0.34,
            1,
            this.rng() < 0.6 ? PALETTE.spiritCyan : PALETTE.spiritPurple,
            'square',
            2,
          );
        }
      }
      if (this.dashingEnemyIds.size > snapshot.enemies.length + 24) {
        this.dashingEnemyIds.clear();
      }
    }

    // Sandal turnaround dust & Ketapel pierce sparks
    if (snapshot.projectiles.length === 0) {
      this.outboundSandalIds.clear();
      this.ketapelPierceMap.clear();
    } else {
      for (let i = 0; i < snapshot.projectiles.length; i += 1) {
        const pr = snapshot.projectiles[i];
        if (pr.kind === 'sandal') {
          if (!pr.returning) {
            this.outboundSandalIds.add(pr.id);
          } else if (this.outboundSandalIds.has(pr.id)) {
            this.outboundSandalIds.delete(pr.id);
            for (let d = 0; d < 6; d += 1) {
              const ang = (d / 6) * Math.PI * 2;
              this.spawnParticle(
                pr.x,
                pr.y,
                Math.cos(ang) * 28,
                Math.sin(ang) * 28,
                0.24,
                2,
                d % 2 === 0 ? PALETTE.spiritCyan : PALETTE.warmCream,
                'square',
                5,
              );
            }
          }
        } else if (pr.kind === 'ketapel') {
          const prevPierce = this.ketapelPierceMap.get(pr.id);
          if (prevPierce !== undefined && pr.pierceLeft < prevPierce) {
            for (let s = 0; s < 4; s += 1) {
              const spread = (this.rng() - 0.5) * 1.0;
              const ang = pr.angle + spread;
              const spd = 40 + this.rng() * 35;
              this.spawnParticle(
                pr.x,
                pr.y,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd,
                0.18,
                1,
                s === 0 ? PALETTE.textCrisp : PALETTE.paleLantern,
                s === 0 ? 'spark_cross' : 'square',
                5,
              );
            }
          }
          this.ketapelPierceMap.set(pr.id, pr.pierceLeft);
        }
      }
      if (this.outboundSandalIds.size > 64) this.outboundSandalIds.clear();
      if (this.ketapelPierceMap.size > 64) this.ketapelPierceMap.clear();
    }
  }

  /**
   * Layer 2: Puddle light shimmer, animated raindrop ripples & ground decals (Boss Slam cracks & dust rings).
   */
  drawGroundLayer(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    puddles: readonly PuddleRegion[],
    clock: number,
  ): void {
    // 1. Puddle lantern/moonlight shimmer pixels
    for (let i = 0; i < puddles.length; i += 1) {
      const pd = puddles[i];
      const sx = Math.round(pd.x - camX);
      const sy = Math.round(pd.y - camY);
      if (
        sx + pd.rx < 0 ||
        sx - pd.rx > VIRTUAL_WIDTH ||
        sy + pd.ry < 0 ||
        sy - pd.ry > VIRTUAL_HEIGHT
      ) {
        continue;
      }

      const shimmerPhase = Math.sin(clock * 3.2 + i * 1.7);
      const glintX = sx + Math.round(Math.sin(clock * 1.4 + i) * Math.max(1, pd.rx * 0.4));
      const glintY = sy - Math.max(1, Math.floor(pd.ry * 0.35));
      ctx.fillStyle = shimmerPhase > 0.2 ? PALETTE.paleLantern : PALETTE.panelBorder;
      ctx.fillRect(glintX, glintY, shimmerPhase > 0.5 ? 2 : 1, 1);

      if (shimmerPhase > -0.3) {
        ctx.fillStyle = PALETTE.lanternGlow;
        ctx.fillRect(
          sx - Math.max(1, Math.floor(pd.rx * 0.3)),
          sy + Math.max(0, Math.floor(pd.ry * 0.2)),
          1,
          1,
        );
      }
    }

    // 2. Animated puddle raindrop ripples
    for (let i = 0; i < this.ripples.length; i += 1) {
      const rp = this.ripples[i];
      if (!rp.active) continue;
      const sx = Math.round(rp.x - camX);
      const sy = Math.round(rp.y - camY);
      if (sx < -10 || sx > VIRTUAL_WIDTH + 10 || sy < -10 || sy > VIRTUAL_HEIGHT + 10) continue;

      const t = 1 - rp.life / rp.maxLife;
      const rx = Math.max(2, Math.round(2 + (rp.maxRadius - 2) * t));
      const ry = Math.max(1, Math.round(rx * 0.5));
      ctx.globalAlpha = Math.max(0.15, (1 - t) * 0.65);
      drawEllipseOutlinePixels(ctx, sx, sy, rx, ry, PALETTE.panelBorder);
      ctx.globalAlpha = 1;
    }

    // 3. Ground Decals (Boss Slam cracked-earth fissures + Pocong Merah landing dust rings)
    for (let i = 0; i < this.decals.length; i += 1) {
      const d = this.decals[i];
      if (!d.active) continue;
      const sx = Math.round(d.x - camX);
      const sy = Math.round(d.y - camY);
      const margin = Math.round(d.radius) + 8;
      if (
        sx < -margin ||
        sx > VIRTUAL_WIDTH + margin ||
        sy < -margin ||
        sy > VIRTUAL_HEIGHT + margin
      ) {
        continue;
      }

      const fadeWindow = d.kind === 'slam_cracks' ? 1.2 : 0.45;
      const alpha = Math.min(1, d.life / fadeWindow);
      ctx.globalAlpha = alpha;

      if (d.kind === 'slam_cracks') {
        this.drawSlamCracks(ctx, sx, sy, d.radius, d.seed);
      } else {
        drawEllipseOutlinePixels(ctx, sx, sy, d.radius, Math.max(3, Math.round(d.radius * 0.45)), PALETTE.warmDirt);
        drawEllipseOutlinePixels(
          ctx,
          sx,
          sy + 1,
          Math.max(3, d.radius - 3),
          Math.max(2, Math.round((d.radius - 3) * 0.45)),
          PALETTE.mudShadow,
        );
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawSlamCracks(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    seed: number,
  ): void {
    // Central impact crater pit
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(cx - 5, cy - 2, 10, 5);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(cx - 3, cy - 1, 6, 3);

    // 7 jagged pixel fissure spokes radiating outward
    const spokes = 7;
    const maxLen = Math.round(radius * 0.72);
    for (let s = 0; s < spokes; s += 1) {
      const baseAngle = (s / spokes) * Math.PI * 2 + (seed % 11) * 0.17;
      const spokeLen = Math.round(maxLen * (0.65 + ((seed + s * 13) % 5) * 0.08));
      for (let step = 4; step <= spokeLen; step += 3) {
        const jag = (((seed + s * 7 + step) % 3) - 1) * 0.14;
        const ang = baseAngle + jag;
        const px = cx + Math.round(Math.cos(ang) * step);
        const py = cy + Math.round(Math.sin(ang) * step * 0.72);
        ctx.fillStyle = PALETTE.mudShadow;
        ctx.fillRect(px, py + 1, 2, 1);
        ctx.fillStyle = PALETTE.midnightInk;
        ctx.fillRect(px, py, 2, 1);
      }
    }
  }

  /**
   * Layer 5 weapon highlight: 50ms warm Ketapel muzzle flash near the player.
   */
  drawMuzzleFlash(
    ctx: CanvasRenderingContext2D,
    playerX: number,
    playerY: number,
    camX: number,
    camY: number,
  ): void {
    if (this.muzzleFlashTimer <= 0) return;
    const mx = Math.round(playerX + Math.cos(this.muzzleFlashAngle) * 8 - camX);
    const my = Math.round(playerY + Math.sin(this.muzzleFlashAngle) * 8 - camY);
    if (mx < -8 || mx > VIRTUAL_WIDTH + 8 || my < -8 || my > VIRTUAL_HEIGHT + 8) return;

    ctx.fillStyle = PALETTE.emberOrange;
    ctx.fillRect(mx - 3, my, 7, 1);
    ctx.fillRect(mx, my - 3, 1, 7);
    ctx.fillStyle = PALETTE.paleLantern;
    ctx.fillRect(mx - 2, my - 1, 5, 3);
    ctx.fillStyle = PALETTE.textCrisp;
    ctx.fillRect(mx - 1, my, 3, 1);
    ctx.fillRect(mx, my - 1, 1, 3);
  }

  /**
   * Layer 6: Particles, rising soul wisps, shockwaves, Level-Up light beam, fireflies, wind leaves, mist & rain.
   */
  drawVfxAndWeather(
    ctx: CanvasRenderingContext2D,
    atlas: SpriteAtlas,
    camX: number,
    camY: number,
    playerX: number,
    playerY: number,
    wavePhaseIndex: number,
    clock: number,
  ): void {
    // 1. Expanding pixel shockwave rings
    for (let i = 0; i < this.shockwaves.length; i += 1) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      const sx = Math.round(sw.x - camX);
      const sy = Math.round(sw.y - camY);
      const t = 1 - sw.life / sw.maxLife;
      const eased = 1 - (1 - t) * (1 - t);
      const radius = Math.max(2, Math.round(sw.startRadius + (sw.maxRadius - sw.startRadius) * eased));
      if (
        sx + radius < 0 ||
        sx - radius > VIRTUAL_WIDTH ||
        sy + radius < 0 ||
        sy - radius > VIRTUAL_HEIGHT
      ) {
        continue;
      }

      ctx.globalAlpha = Math.max(0.2, 1 - t * 0.75);
      drawPixelCircleOutline(ctx, sx, sy, radius, sw.color, sw.dashStep);
      if (sw.innerColor && radius > 4) {
        drawPixelCircleOutline(ctx, sx, sy, radius - 2, sw.innerColor, Math.max(1, sw.dashStep));
      }
      ctx.globalAlpha = 1;
    }

    // 2. Particles (impact sparks, embers, footsteps, landing dust, mist trail, confetti)
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      const sx = Math.round(pt.x - camX);
      const sy = Math.round(pt.y - camY);
      if (sx < -4 || sx > VIRTUAL_WIDTH + 4 || sy < -4 || sy > VIRTUAL_HEIGHT + 4) continue;

      const lifeRatio = pt.life / pt.maxLife;
      if (pt.shape === 'spark_cross') {
        ctx.fillStyle = pt.color;
        ctx.fillRect(sx - 2, sy, 5, 1);
        ctx.fillRect(sx, sy - 2, 1, 5);
        if (lifeRatio > 0.45) {
          ctx.fillStyle = PALETTE.textCrisp;
          ctx.fillRect(sx, sy, 1, 1);
        }
      } else if (pt.shape === 'ember') {
        ctx.fillStyle =
          lifeRatio > 0.65
            ? PALETTE.paleLantern
            : lifeRatio > 0.3
              ? PALETTE.emberOrange
              : PALETTE.dangerRed;
        ctx.fillRect(sx, sy, 1, 1);
      } else {
        const sz = pt.size > 1 && lifeRatio < 0.32 ? 1 : pt.size;
        ctx.fillStyle = pt.color;
        ctx.fillRect(sx, sy, sz, sz);
      }
    }

    // 3. Rising soul wisps
    const soulSprite = (atlas.sprites as Partial<SpriteAtlas['sprites']>).soul_wisp;
    for (let i = 0; i < this.souls.length; i += 1) {
      const s = this.souls[i];
      if (!s.active) continue;
      const sx = Math.round(s.x - camX);
      const sy = Math.round(s.y - camY);
      if (sx < -10 || sx > VIRTUAL_WIDTH + 10 || sy < -10 || sy > VIRTUAL_HEIGHT + 10) continue;

      const alpha = Math.min(1, s.life / (s.maxLife * 0.45));
      ctx.globalAlpha = alpha;
      if (soulSprite) {
        const frameIdx = Math.floor(clock * 8 + i) % 2;
        ctx.drawImage(
          soulSprite.frames[frameIdx] as unknown as CanvasImageSource,
          sx - Math.floor(soulSprite.width / 2),
          sy - Math.floor(soulSprite.height / 2),
        );
      } else {
        ctx.fillStyle = s.tint;
        ctx.fillRect(sx - 1, sy - 2, 3, 4);
        ctx.fillStyle = PALETTE.ghostWhite;
        ctx.fillRect(sx, sy - 1, 1, 2);
      }
      ctx.globalAlpha = 1;
    }

    // 4. Level-Up Golden Sky-Pillar Light Beam (22px -> 0px over 0.65s)
    if (this.levelUpBeamTimer > 0) {
      const norm = Math.max(0, Math.min(1, this.levelUpBeamTimer / LEVEL_UP_BEAM_DURATION));
      const fullW = Math.max(2, Math.round(LEVEL_UP_BEAM_MAX_WIDTH * norm));
      const px = Math.round(playerX - camX);
      const py = Math.round(playerY - camY) + 4;
      const beamH = Math.max(1, py);
      const left = px - Math.floor(fullW / 2);

      // Partition into non-overlapping vertical strips (outer gold -> inner pale -> white core)
      const outerStrip = Math.max(1, Math.floor(fullW * 0.22));
      const midStrip = Math.max(1, Math.floor(fullW * 0.2));
      const coreW = Math.max(0, fullW - (outerStrip + midStrip) * 2);

      ctx.globalAlpha = 0.55 * norm + 0.2;
      ctx.fillStyle = PALETTE.lanternGlow;
      ctx.fillRect(left, 0, outerStrip, beamH);
      ctx.fillRect(left + fullW - outerStrip, 0, outerStrip, beamH);

      ctx.globalAlpha = 0.72 * norm + 0.2;
      ctx.fillStyle = PALETTE.paleLantern;
      const innerSpan = fullW - outerStrip * 2;
      if (coreW > 0) {
        ctx.fillRect(left + outerStrip, 0, midStrip, beamH);
        ctx.fillRect(left + fullW - outerStrip - midStrip, 0, midStrip, beamH);
        ctx.globalAlpha = 0.85 * norm + 0.15;
        ctx.fillStyle = PALETTE.textCrisp;
        ctx.fillRect(left + outerStrip + midStrip, 0, coreW, beamH);
      } else if (innerSpan > 0) {
        ctx.fillRect(left + outerStrip, 0, innerSpan, beamH);
      }
      ctx.globalAlpha = 1;
    }

    // 5. 24 Drifting Nusantara Kunang-Kunang Fireflies
    for (let i = 0; i < this.fireflies.length; i += 1) {
      const f = this.fireflies[i];
      const wx = f.baseX + Math.sin(clock * f.speed + f.phase) * f.ampX;
      const wy = f.baseY + Math.cos(clock * f.speed * 0.8 + f.phase) * f.ampY;
      const sx = Math.round(wx - camX);
      const sy = Math.round(wy - camY);
      if (sx < 0 || sx >= VIRTUAL_WIDTH || sy < 0 || sy >= VIRTUAL_HEIGHT) continue;

      const glow = Math.sin(clock * 4 + f.phase);
      if (glow > -0.25) {
        ctx.fillStyle =
          glow > 0.65
            ? PALETTE.paleLantern
            : glow > 0.25
              ? PALETTE.lanternGlow
              : PALETTE.hansipGreen;
        ctx.fillRect(sx, sy, glow > 0.7 ? 2 : 1, 1);
      }
    }

    // 6. Wave 1+ Wind-Blown Dry Leaves
    if (this.isLeavesActive(wavePhaseIndex)) {
      for (let i = 0; i < this.leaves.length; i += 1) {
        const lf = this.leaves[i];
        const sx = Math.round(lf.x);
        const sy = Math.round(lf.y);
        if (sx < -2 || sx >= VIRTUAL_WIDTH + 2 || sy < -2 || sy >= VIRTUAL_HEIGHT + 2) continue;
        const verticalFlip = Math.floor(clock * 6 + lf.phase) % 2 === 0;
        ctx.fillStyle = lf.color;
        ctx.fillRect(sx, sy, verticalFlip ? 2 : 1, verticalFlip ? 1 : 2);
      }
    }

    // 7. Progressive Wave Mist Bands (full-viewport width)
    if (wavePhaseIndex >= 1) {
      const mistColor =
        wavePhaseIndex >= 4
          ? 'rgba(230, 57, 70, 0.055)'
          : wavePhaseIndex >= 2
            ? 'rgba(92, 225, 230, 0.045)'
            : 'rgba(200, 211, 245, 0.03)';
      ctx.fillStyle = mistColor;
      const bandCount = wavePhaseIndex >= 2 ? 3 : 2;
      for (let b = 0; b < bandCount; b += 1) {
        const y = 24 + b * 54;
        const offset = Math.round((clock * (12 + b * 4)) % VIRTUAL_WIDTH);
        ctx.fillRect(-offset, y, VIRTUAL_WIDTH, 10);
        ctx.fillRect(VIRTUAL_WIDTH - offset, y, VIRTUAL_WIDTH, 10);
      }
    }

    // 8. Wave 2+ Crisp Diagonal Pixel Rain Streaks (28 -> 55, translucent <= 0.26 alpha)
    const rainCount = this.getActiveRainCount(wavePhaseIndex);
    if (rainCount > 0) {
      for (let i = 0; i < rainCount; i += 1) {
        const drop = this.rain[i];
        const sx = Math.round(drop.x);
        const sy = Math.round(drop.y);
        ctx.fillStyle =
          drop.depth === 0 ? 'rgba(200, 211, 245, 0.26)' : 'rgba(200, 211, 245, 0.20)';
        for (let seg = 0; seg < drop.segments; seg += 1) {
          ctx.fillRect(sx - seg, sy + seg * 2, 1, 2);
        }
      }
    }
  }

  /**
   * Layer 9: Crisp 5x7 pixel bitmap damage popups (always rendered sharp above night lighting).
   */
  drawPopups(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (let i = 0; i < this.popups.length; i += 1) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      const sx = Math.round(pop.x - camX);
      const sy = Math.round(pop.y - camY);
      if (sx < -24 || sx > VIRTUAL_WIDTH + 24 || sy < -12 || sy > VIRTUAL_HEIGHT + 12) continue;
      ctx.globalAlpha = Math.min(1, pop.life / 0.18);
      drawPixelBitmapText(ctx, pop.text, sx, sy, pop.color);
      ctx.globalAlpha = 1;
    }
  }
}
