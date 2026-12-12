import { describe, expect, it } from 'vitest';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_SPAWN,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from '../core/config';
import type { GameStateSnapshot } from '../core/types';
import { CanvasRenderer } from '../render/canvasRenderer';
import {
  getWaveDarknessAlpha,
  LightingPass,
  MAX_LIGHTNING_ALPHA,
  WAVE_DARKNESS_ALPHA,
} from '../render/lightingPass';
import { PALETTE } from '../render/palette';
import {
  compileAllSprites,
  type CanvasFactory,
  type CanvasSurface,
} from '../render/spriteCompiler';
import {
  FIREFLY_COUNT,
  MAX_DECALS,
  MAX_LEAVES,
  MAX_PARTICLES,
  MAX_POPUPS,
  MAX_RAIN,
  MAX_RIPPLES,
  MAX_SHOCKWAVES,
  MAX_SOULS,
  VfxSystem,
} from '../render/vfxSystem';
import { bakeKampungWorld } from '../render/worldBaker';

interface RecordedFillRect {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
  globalAlpha: number;
  compositeOp: string;
}

interface RecordedSurface {
  width: number;
  height: number;
  fillRects: RecordedFillRect[];
  drawImageCount: number;
  compositeOps: string[];
  surface: CanvasSurface;
}

function createRecordingCanvasFactory(): {
  factory: CanvasFactory;
  surfaces: RecordedSurface[];
  createHtmlCanvas: () => {
    canvas: HTMLCanvasElement;
    record: RecordedSurface;
  };
} {
  const surfaces: RecordedSurface[] = [];

  const makeSurface = (width: number, height: number): RecordedSurface => {
    const fillRects: RecordedFillRect[] = [];
    const compositeOps: string[] = [];
    let fillStyle = '#000000';
    let globalAlpha = 1;
    let globalCompositeOperation = 'source-over';
    let imageSmoothingEnabled = false;

    const record: RecordedSurface = {
      width,
      height,
      fillRects,
      drawImageCount: 0,
      compositeOps,
      surface: null as unknown as CanvasSurface,
    };

    const ctx = {
      get fillStyle() {
        return fillStyle;
      },
      set fillStyle(val: string) {
        fillStyle = val;
      },
      strokeStyle: '#000000',
      lineWidth: 1,
      get globalAlpha() {
        return globalAlpha;
      },
      set globalAlpha(val: number) {
        globalAlpha = val;
      },
      get globalCompositeOperation() {
        return globalCompositeOperation;
      },
      set globalCompositeOperation(val: string) {
        globalCompositeOperation = val;
        compositeOps.push(val);
      },
      get imageSmoothingEnabled() {
        return imageSmoothingEnabled;
      },
      set imageSmoothingEnabled(val: boolean) {
        imageSmoothingEnabled = val;
      },
      fillRect(x: number, y: number, w: number, h: number) {
        fillRects.push({
          x,
          y,
          w,
          h,
          fillStyle,
          globalAlpha,
          compositeOp: globalCompositeOperation,
        });
      },
      clearRect() {},
      drawImage() {
        record.drawImageCount += 1;
      },
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      setLineDash() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {},
      stroke() {},
    };

    const surface: CanvasSurface = {
      width,
      height,
      getContext: () => ctx as unknown as CanvasRenderingContext2D,
      toDataURL: () => `data:image/png;base64,mock_${width}x${height}`,
    };

    record.surface = surface;
    surfaces.push(record);
    return record;
  };

  const factory: CanvasFactory = (width, height) => makeSurface(width, height).surface;

  const createHtmlCanvas = () => {
    const rec = makeSurface(VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    return {
      canvas: rec.surface as unknown as HTMLCanvasElement,
      record: rec,
    };
  };

  return { factory, surfaces, createHtmlCanvas };
}

function createBaseSnapshot(overrides?: Partial<GameStateSnapshot>): GameStateSnapshot {
  return {
    status: 'PLAYING',
    selectedCharacter: 'hansip',
    elapsedSeconds: 0,
    kills: 0,
    player: {
      characterId: 'hansip',
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      facingX: 1,
      isMoving: false,
      animTimer: 0,
      hp: 120,
      maxHp: 120,
      baseSpeed: 68,
      baseMagnetRadius: 28,
      baseCooldownMult: 1,
      knockbackMult: 1.1,
      damageBonusMult: 1,
      invulnTimer: 0,
      level: 1,
      xp: 0,
      xpToNext: 10,
      orbitAngle: 0,
      auraPulseTimer: 0,
      weapons: { pentungan: 1 },
      passives: {},
      weaponTimers: {},
      pentunganHitCooldowns: {},
    },
    enemies: [],
    projectiles: [],
    pickups: [],
    pendingChoices: [],
    wave: {
      spawnTimer: 0.5,
      miniBossSpawned: false,
      bossSpawned: false,
      currentPhaseIndex: 0,
    },
    save: {
      version: 1,
      bestSurvivalSeconds: 0,
      totalWins: 0,
      bestKills: 0,
      lastCharacter: 'hansip',
      muted: false,
    },
    isNewRecordSurvival: false,
    isNewRecordKills: false,
    ...overrides,
  };
}

describe('bakeKampungWorld determinism and Nusantara world metadata', () => {
  it('deterministically bakes a 1600x1200 kampung with 8 puddles, 8 torches, window lights, and swaying trees', () => {
    const recA = createRecordingCanvasFactory();
    const recB = createRecordingCanvasFactory();

    const worldA = bakeKampungWorld(recA.factory);
    const worldB = bakeKampungWorld(recB.factory);

    expect(worldA.canvas.width).toBe(ARENA_WIDTH);
    expect(worldA.canvas.height).toBe(ARENA_HEIGHT);

    // Exact structural counts required by spec §4
    expect(worldA.puddles).toHaveLength(8);
    expect(worldA.torches).toHaveLength(8);
    expect(worldA.windowLights.length).toBeGreaterThan(0);
    expect(worldA.swayingTrees.length).toBeGreaterThan(0);

    // Strict determinism across repeated bakes
    expect(worldA.puddles).toEqual(worldB.puddles);
    expect(worldA.torches).toEqual(worldB.torches);
    expect(worldA.windowLights).toEqual(worldB.windowLights);
    expect(worldA.swayingTrees).toEqual(worldB.swayingTrees);
    expect(recA.surfaces[0].fillRects.length).toBeGreaterThan(100);
    expect(recA.surfaces[0].fillRects).toEqual(recB.surfaces[0].fillRects);

    // All metadata coordinates stay inside arena bounds
    for (const p of worldA.puddles) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(ARENA_WIDTH);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(ARENA_HEIGHT);
      expect(p.rx).toBeGreaterThan(0);
      expect(p.ry).toBeGreaterThan(0);
    }
    for (const t of worldA.torches) {
      expect(t.x).toBeGreaterThan(0);
      expect(t.x).toBeLessThan(ARENA_WIDTH);
      expect(t.y).toBeGreaterThan(0);
      expect(t.y).toBeLessThan(ARENA_HEIGHT);
    }
    for (const w of worldA.windowLights) {
      expect(w.x).toBeGreaterThanOrEqual(0);
      expect(w.x).toBeLessThanOrEqual(ARENA_WIDTH);
      expect(w.y).toBeGreaterThanOrEqual(0);
      expect(w.y).toBeLessThanOrEqual(ARENA_HEIGHT);
    }
  });
});

describe('LightingPass darkness alpha bounds and Boss lightning cap', () => {
  it('progresses wave darkness alpha from 0.34 to 0.50 and never exceeds 0.50', () => {
    expect(WAVE_DARKNESS_ALPHA).toEqual([0.34, 0.39, 0.43, 0.48, 0.50]);
    expect(getWaveDarknessAlpha(-5)).toBe(0.34);
    expect(getWaveDarknessAlpha(0)).toBe(0.34);
    expect(getWaveDarknessAlpha(1)).toBe(0.39);
    expect(getWaveDarknessAlpha(2)).toBe(0.43);
    expect(getWaveDarknessAlpha(3)).toBe(0.48);
    expect(getWaveDarknessAlpha(4)).toBe(0.50);
    expect(getWaveDarknessAlpha(99)).toBe(0.50);

    for (let wave = -2; wave <= 10; wave += 1) {
      const a = getWaveDarknessAlpha(wave);
      expect(a).toBeGreaterThanOrEqual(0.34);
      expect(a).toBeLessThanOrEqual(0.50);
    }
  });

  it('hard-caps lightning alpha at <= 0.28, decays smoothly to 0, and executes 3-pass composite pipeline', () => {
    const rec = createRecordingCanvasFactory();
    const pass = new LightingPass(rec.factory);

    expect(MAX_LIGHTNING_ALPHA).toBe(0.28);
    expect(pass.getLightningAlpha()).toBe(0);

    // Oversized alpha trigger must clamp cleanly to 0.28
    pass.triggerLightning(0.95, 0.09);
    expect(pass.getLightningAlpha()).toBeLessThanOrEqual(0.28);
    expect(pass.getLightningAlpha()).toBeCloseTo(0.28, 4);

    // Halfway decay
    pass.update(0.045, false);
    expect(pass.getLightningAlpha()).toBeGreaterThan(0.1);
    expect(pass.getLightningAlpha()).toBeLessThan(0.28);

    // Render all 3 passes onto a recording main context
    const { record: mainRec } = rec.createHtmlCanvas();
    const mainCtx = mainRec.surface.getContext('2d')!;
    pass.render(mainCtx, 4, [
      { x: 160, y: 90, radius: 58, rgb: '255, 209, 102', glowAlpha: 0.14 },
    ]);

    // Lightmap surface used destination-out and restored source-over
    const lmSurface = rec.surfaces[0];
    expect(lmSurface.compositeOps).toContain('destination-out');
    expect(lmSurface.compositeOps[lmSurface.compositeOps.length - 1]).toBe('source-over');
    // Main canvas blitted lightmap, used lighter additive glow, restored source-over, and drew lightning rect
    expect(mainRec.drawImageCount).toBe(1);
    expect(mainRec.compositeOps).toContain('lighter');
    expect(mainRec.compositeOps[mainRec.compositeOps.length - 1]).toBe('source-over');
    expect(
      mainRec.fillRects.some(
        (r) =>
          r.x === 0 &&
          r.y === 0 &&
          r.w === VIRTUAL_WIDTH &&
          r.h === VIRTUAL_HEIGHT &&
          r.fillStyle.startsWith('rgba(200, 211, 245,'),
      ),
    ).toBe(true);

    // Full decay to 0
    pass.update(0.06, false);
    expect(pass.getLightningAlpha()).toBe(0);

    // Boss active triggers subtle distant rumble flash (~18s interval, <= 0.16)
    for (let i = 0; i < 370; i += 1) {
      pass.update(0.05, true);
      expect(pass.getLightningAlpha()).toBeLessThanOrEqual(MAX_LIGHTNING_ALPHA);
    }
    pass.reset();
    expect(pass.getLightningAlpha()).toBe(0);
  });
});

describe('VfxSystem zero-GC ring buffers and progressive weather', () => {
  it('enforces fixed ring-buffer pool caps when overspawning particles, souls, decals, shockwaves, and popups', () => {
    expect(MAX_PARTICLES).toBe(320);
    expect(MAX_POPUPS).toBe(60);
    expect(MAX_SOULS).toBe(40);
    expect(MAX_DECALS).toBe(24);
    expect(MAX_SHOCKWAVES).toBe(20);
    expect(MAX_RAIN).toBe(55);
    expect(MAX_RIPPLES).toBe(18);
    expect(MAX_LEAVES).toBe(16);
    expect(FIREFLY_COUNT).toBe(24);

    const vfx = new VfxSystem();

    for (let i = 0; i < 500; i += 1) {
      vfx.spawnParticle(800 + i, 640, 10, -10, 1.0, 2, PALETTE.lanternGlow);
    }
    for (let i = 0; i < 80; i += 1) {
      vfx.spawnSoul(800 + i, 640, PALETTE.spiritCyan);
    }
    for (let i = 0; i < 50; i += 1) {
      vfx.spawnDecal('slam_cracks', 800 + i, 640, 52, 4.5);
    }
    for (let i = 0; i < 40; i += 1) {
      vfx.spawnShockwave(800, 640, 6, 48, 0.4, PALETTE.spiritCyan);
    }
    for (let i = 0; i < 90; i += 1) {
      vfx.spawnPopup(800, 620, '24', PALETTE.textCrisp, false);
    }

    const counts = vfx.getActiveCounts();
    expect(counts.particles).toBe(MAX_PARTICLES);
    expect(counts.souls).toBe(MAX_SOULS);
    expect(counts.decals).toBe(MAX_DECALS);
    expect(counts.shockwaves).toBe(MAX_SHOCKWAVES);
    expect(counts.popups).toBe(MAX_POPUPS);

    const capacities = vfx.getPoolCapacities();
    expect(capacities.particles).toBe(MAX_PARTICLES);
    expect(capacities.souls).toBe(MAX_SOULS);
    expect(capacities.decals).toBe(MAX_DECALS);
    expect(capacities.shockwaves).toBe(MAX_SHOCKWAVES);
    expect(capacities.popups).toBe(MAX_POPUPS);

    vfx.reset();
    const afterReset = vfx.getActiveCounts();
    expect(afterReset.particles).toBe(0);
    expect(afterReset.souls).toBe(0);
    expect(afterReset.decals).toBe(0);
    expect(afterReset.shockwaves).toBe(0);
    expect(afterReset.popups).toBe(0);
    expect(afterReset.ripples).toBe(0);
  });

  it('activates progressive weather (leaves, rain streaks, and puddle ripples) across waves 0..4', () => {
    const vfx = new VfxSystem();

    expect(vfx.getActiveRainCount(0)).toBe(0);
    expect(vfx.getActiveRainCount(1)).toBe(0);
    expect(vfx.getActiveRainCount(2)).toBe(28);
    expect(vfx.getActiveRainCount(3)).toBe(MAX_RAIN);
    expect(vfx.getActiveRainCount(4)).toBe(MAX_RAIN);

    expect(vfx.isLeavesActive(0)).toBe(false);
    expect(vfx.isLeavesActive(1)).toBe(true);
    expect(vfx.isLeavesActive(2)).toBe(true);
    expect(vfx.isLeavesActive(3)).toBe(true);
    expect(vfx.isLeavesActive(4)).toBe(true);

    const puddles = [
      { x: 760, y: 620, rx: 14, ry: 7 },
      { x: 840, y: 660, rx: 12, ry: 6 },
    ];
    const torches = [{ x: 690, y: 560 }];

    // Wave 0: no rain ripples spawn
    const wave0 = createBaseSnapshot({
      wave: { spawnTimer: 0.5, miniBossSpawned: false, bossSpawned: false, currentPhaseIndex: 0 },
    });
    for (let i = 0; i < 30; i += 1) {
      vfx.update(0.05, wave0, torches, puddles);
    }
    expect(vfx.getActiveCounts().ripples).toBe(0);
    expect(vfx.getActiveCounts().particles).toBeGreaterThan(0);

    // Wave 2: rain ripples actively spawn inside puddles
    const wave2 = createBaseSnapshot({
      wave: { spawnTimer: 0.5, miniBossSpawned: false, bossSpawned: false, currentPhaseIndex: 2 },
    });
    for (let i = 0; i < 30; i += 1) {
      vfx.update(0.05, wave2, torches, puddles);
    }
    expect(vfx.getActiveCounts().ripples).toBeGreaterThan(0);
    expect(vfx.getActiveCounts().ripples).toBeLessThanOrEqual(MAX_RIPPLES);
  });

  it('triggers and decays Level-Up golden light beam (0.65s, 22px -> 0px), 50ms ketapel muzzle flash, and 4.5s Boss Slam crack decals', () => {
    const vfx = new VfxSystem();
    const snap = createBaseSnapshot();

    vfx.ingestEvents([
      { type: 'LEVEL_UP', newLevel: 2 },
      { type: 'SHOOT_KETAPEL' },
      { type: 'BOSS_SLAM', x: 820, y: 650, radius: 52 },
      { type: 'ENEMY_KILLED', kind: 'tuyul', x: 780, y: 620 },
    ]);

    const beamStart = vfx.getLevelUpBeamState();
    expect(beamStart.active).toBe(true);
    expect(beamStart.width).toBeCloseTo(22, 1);
    expect(vfx.getMuzzleFlashTimer()).toBeCloseTo(0.05, 4);
    expect(vfx.getActiveCounts().decals).toBe(1);
    expect(vfx.getActiveCounts().souls).toBeGreaterThanOrEqual(1);
    expect(vfx.getActiveCounts().shockwaves).toBeGreaterThanOrEqual(2);

    vfx.update(0.06, snap, [], []);
    expect(vfx.getMuzzleFlashTimer()).toBe(0);
    const beamMid = vfx.getLevelUpBeamState();
    expect(beamMid.active).toBe(true);
    expect(beamMid.width).toBeLessThan(22);
    expect(beamMid.width).toBeGreaterThan(0);

    for (let i = 0; i < 13; i += 1) {
      vfx.update(0.05, snap, [], []);
    }
    expect(vfx.getLevelUpBeamState().active).toBe(false);
    expect(vfx.getLevelUpBeamState().width).toBe(0);
    expect(vfx.getActiveCounts().decals).toBe(1);

    for (let i = 0; i < 80; i += 1) {
      vfx.update(0.05, snap, [], []);
    }
    expect(vfx.getActiveCounts().decals).toBe(0);
  });

  it('spawns state-driven combat juice on player footsteps, Pocong Merah landing, Sandal turnaround, and Aura Garam ticks', () => {
    const vfx = new VfxSystem();
    const movingSnap = createBaseSnapshot({
      player: {
        ...createBaseSnapshot().player,
        isMoving: true,
        weapons: { aura_garam: 2 },
        auraPulseTimer: 0,
      },
      enemies: [
        {
          id: 9,
          kind: 'pocong_merah',
          x: 840,
          y: 650,
          vx: -60,
          vy: 0,
          knockbackVx: 0,
          knockbackVy: 0,
          dashVx: -60,
          dashVy: 0,
          isDashing: true,
          facingX: -1,
          hp: 300,
          maxHp: 320,
          radius: 8,
          contactDamage: 20,
          hitFlashTimer: 0,
          slowTimer: 0,
          slowFactor: 0,
          aiTimer: 0.1,
        },
      ],
      projectiles: [
        {
          id: 50,
          kind: 'sandal',
          owner: 'PLAYER',
          x: 860,
          y: 640,
          vx: 160,
          vy: 0,
          angle: 0,
          damage: 18,
          radius: 6,
          pierceLeft: 999,
          returning: false,
          travelled: 80,
          lifetime: 2,
          hitEnemyIds: new Set<number>(),
        },
      ],
    });

    vfx.update(0.15, movingSnap, [], []);
    expect(vfx.getActiveCounts().particles).toBeGreaterThan(0);

    const nextSnap = createBaseSnapshot({
      player: {
        ...movingSnap.player,
        auraPulseTimer: 0.16,
      },
      enemies: [{ ...movingSnap.enemies[0], isDashing: false }],
      projectiles: [{ ...movingSnap.projectiles[0], returning: true }],
    });
    vfx.update(0.05, nextSnap, [], []);

    expect(vfx.getActiveCounts().decals).toBe(1);
    expect(vfx.getActiveCounts().shockwaves).toBeGreaterThanOrEqual(1);
  });
});

describe('CanvasRenderer 9-layer visual overhaul integration', () => {
  it('renders Waves 0..4, Boss spawn/slam lightning, Level-Up sky beam, magnetized XP trails, and Pocong Merah 18x3 mini HP bar with zero errors', () => {
    const rec = createRecordingCanvasFactory();
    const atlas = compileAllSprites(rec.factory);
    const { canvas, record: mainRec } = rec.createHtmlCanvas();

    // Accepts optional surfaceFactory as 3rd constructor arg cleanly without requiring global document
    const renderer = new CanvasRenderer(canvas, atlas, rec.factory);

    const richSnap = createBaseSnapshot({
      status: 'PLAYING',
      player: {
        ...createBaseSnapshot().player,
        isMoving: true,
        animTimer: 0.5,
        auraPulseTimer: 0.14,
        orbitAngle: 0.9,
        weapons: { pentungan: 4, aura_garam: 3, sandal: 3, ketapel: 3 },
      },
      enemies: [
        {
          id: 1,
          kind: 'tuyul',
          x: 770,
          y: 635,
          vx: 20,
          vy: 0,
          knockbackVx: 0,
          knockbackVy: 0,
          dashVx: 0,
          dashVy: 0,
          isDashing: false,
          facingX: 1,
          hp: 14,
          maxHp: 18,
          radius: 6,
          contactDamage: 8,
          hitFlashTimer: 0,
          slowTimer: 0.2,
          slowFactor: 0.25,
          aiTimer: 0,
        },
        {
          id: 2,
          kind: 'pocong_merah',
          x: 840,
          y: 635,
          vx: 0,
          vy: 0,
          knockbackVx: 0,
          knockbackVy: 0,
          dashVx: 0,
          dashVy: 0,
          isDashing: false,
          facingX: -1,
          hp: 160,
          maxHp: 320,
          radius: 8,
          contactDamage: 20,
          hitFlashTimer: 0,
          slowTimer: 0.15,
          slowFactor: 0.25,
          aiTimer: 0.2,
        },
        {
          id: 3,
          kind: 'genderuwo',
          x: 860,
          y: 660,
          vx: 0,
          vy: 0,
          knockbackVx: 0,
          knockbackVy: 0,
          dashVx: 0,
          dashVy: 0,
          isDashing: false,
          facingX: -1,
          hp: 1100,
          maxHp: 1400,
          radius: 13,
          contactDamage: 24,
          hitFlashTimer: 0,
          slowTimer: 0,
          slowFactor: 0,
          aiTimer: 0.4,
          bossState: {
            phase: 'SLAM_TELEGRAPH',
            nextAttack: 'CHARGE',
            targetX: 860,
            targetY: 660,
            phaseDuration: 0.8,
            slamApplied: false,
          },
        },
      ],
      projectiles: [
        {
          id: 10,
          kind: 'sandal',
          owner: 'PLAYER',
          x: 825,
          y: 642,
          vx: -140,
          vy: 20,
          angle: 1.5,
          damage: 26,
          radius: 6,
          pierceLeft: 999,
          returning: true,
          travelled: 95,
          lifetime: 2,
          hitEnemyIds: new Set<number>(),
        },
        {
          id: 11,
          kind: 'ketapel',
          owner: 'PLAYER',
          x: 785,
          y: 632,
          vx: 190,
          vy: -40,
          angle: -0.2,
          damage: 24,
          radius: 4,
          pierceLeft: 2,
          lifetime: 1.4,
          hitEnemyIds: new Set<number>(),
        },
        {
          id: 12,
          kind: 'spirit_orb',
          owner: 'ENEMY',
          x: 760,
          y: 615,
          vx: 50,
          vy: 30,
          angle: 0.5,
          damage: 12,
          radius: 4,
          pierceLeft: 0,
          lifetime: 2,
          hitEnemyIds: new Set<number>(),
        },
      ],
      pickups: [
        {
          id: 20,
          kind: 'XP_GEM',
          x: 780,
          y: 652,
          xpValue: 30,
          healValue: 0,
          magnetized: true,
          spawnAge: 1,
        },
        {
          id: 21,
          kind: 'PETI_RONDA',
          x: 820,
          y: 656,
          xpValue: 50,
          healValue: 40,
          magnetized: false,
          spawnAge: 1,
        },
      ],
    });

    // Render across all 5 wave phases (0..4) cleanly
    for (let wavePhase = 0; wavePhase <= 4; wavePhase += 1) {
      const waveSnap: GameStateSnapshot = {
        ...richSnap,
        wave: {
          spawnTimer: 0.5,
          miniBossSpawned: wavePhase >= 3,
          bossSpawned: wavePhase >= 4,
          currentPhaseIndex: wavePhase,
        },
      };
      expect(() => renderer.render(waveSnap, 0.032)).not.toThrow();
    }

    // Trigger Boss Spawn, Boss Slam, Level-Up beam, Ketapel muzzle flash, and enemy death
    renderer.ingestEvents([
      { type: 'BOSS_SPAWN', x: 860, y: 660 },
      { type: 'BOSS_SLAM', x: 860, y: 660, radius: 52 },
      { type: 'LEVEL_UP', newLevel: 6 },
      { type: 'SHOOT_KETAPEL' },
      { type: 'ENEMY_KILLED', kind: 'tuyul', x: 770, y: 635 },
      { type: 'HIT_ENEMY', x: 840, y: 635, damage: 32 },
    ]);

    mainRec.fillRects.length = 0;
    mainRec.compositeOps.length = 0;
    renderer.render(
      {
        ...richSnap,
        wave: { spawnTimer: 0.5, miniBossSpawned: true, bossSpawned: true, currentPhaseIndex: 4 },
      },
      0.016,
    );

    // 1. LightingPass ran additive glow & Boss lightning flash (<= 0.28 alpha) on main canvas
    expect(mainRec.compositeOps).toContain('lighter');
    expect(mainRec.compositeOps[mainRec.compositeOps.length - 1]).toBe('source-over');
    const lightningRect = mainRec.fillRects.find(
      (r) =>
        r.x === 0 &&
        r.y === 0 &&
        r.w === VIRTUAL_WIDTH &&
        r.h === VIRTUAL_HEIGHT &&
        r.fillStyle.startsWith('rgba(200, 211, 245,'),
    );
    expect(lightningRect).toBeDefined();

    // 2. Level-Up vertical golden sky beam renders from y = 0 down to player
    const skyBeamRect = mainRec.fillRects.find(
      (r) => r.y === 0 && r.h >= 60 && r.w <= 22 && r.fillStyle === PALETTE.lanternGlow,
    );
    expect(skyBeamRect).toBeDefined();

    // 3. Crisp 18x3px mini HP bar border & fill rendered above Mini-Boss pocong_merah
    const miniBarFrame = mainRec.fillRects.find(
      (r) => r.w === 18 && r.h === 3 && r.fillStyle === PALETTE.midnightInk,
    );
    expect(miniBarFrame).toBeDefined();
    const miniBarFill = mainRec.fillRects.find(
      (r) =>
        r.h === 1 &&
        r.w === 8 &&
        (r.fillStyle === PALETTE.dangerRed || r.fillStyle === PALETTE.emberOrange),
    );
    expect(miniBarFill).toBeDefined();

    // 4. Clean resetEffects restores neutral state with no errors
    expect(() => renderer.resetEffects()).not.toThrow();
    expect(() => renderer.render(createBaseSnapshot({ status: 'CHAR_SELECT' }), 0.016)).not.toThrow();
  });
});
