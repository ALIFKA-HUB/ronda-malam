import { describe, expect, it } from 'vitest';
import { ARENA_HEIGHT, ARENA_WIDTH, PLAYER_SPAWN, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../core/config';
import type { GameStateSnapshot } from '../core/types';
import { CanvasRenderer } from '../render/canvasRenderer';
import { PALETTE, PALETTE_CHAR_MAP } from '../render/palette';
import {
  compileAllSprites,
  type CanvasFactory,
  type CanvasSurface,
  validateSpriteMatrix,
} from '../render/spriteCompiler';
import { ICON_SPRITES, PIXEL_FONT_5X7, SPRITE_DEFS, type SpriteKey } from '../render/sprites';

interface MockRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}

interface MockCanvasRecord {
  width: number;
  height: number;
  calls: MockRectCall[];
}

function createMockCanvasFactory(): {
  factory: CanvasFactory;
  created: MockCanvasRecord[];
  bySurface: WeakMap<CanvasSurface, MockCanvasRecord>;
} {
  const created: MockCanvasRecord[] = [];
  const bySurface = new WeakMap<CanvasSurface, MockCanvasRecord>();

  const factory: CanvasFactory = (width, height) => {
    const record: MockCanvasRecord = { width, height, calls: [] };
    created.push(record);
    let fillStyle = '#000000';
    const ctx = {
      get fillStyle() {
        return fillStyle;
      },
      set fillStyle(val: string) {
        fillStyle = val;
      },
      imageSmoothingEnabled: false,
      fillRect(x: number, y: number, w: number, h: number) {
        record.calls.push({ x, y, w, h, fillStyle });
      },
      drawImage() {},
      clearRect() {},
    };
    const surface: CanvasSurface = {
      width,
      height,
      getContext: () => ctx as unknown as CanvasRenderingContext2D,
      toDataURL: () => `data:image/png;base64,mock_${width}x${height}`,
    };
    bySurface.set(surface, record);
    return surface;
  };

  return { factory, created, bySurface };
}

describe('spriteCompiler & pixel matrices', () => {
  it('defines the exact 32-color Hi-Bit Night Kampung Palette (18 original + 14 expansion)', () => {
    expect(Object.keys(PALETTE)).toHaveLength(32);
    expect(Object.keys(PALETTE_CHAR_MAP)).toHaveLength(32);

    // Original 18 (100% backwards-compatible)
    expect(PALETTE.midnightInk).toBe('#0d1021');
    expect(PALETTE.deepGrass).toBe('#172a24');
    expect(PALETTE.lanternGlow).toBe('#ffd166');
    expect(PALETTE.dangerRed).toBe('#e63946');
    expect(PALETTE.spiritCyan).toBe('#5ce1e6');
    expect(PALETTE.textCrisp).toBe('#ffffff');

    // 14 new hue-shifted expansion colors
    expect(PALETTE.deepVoid).toBe('#070914');
    expect(PALETTE.mossShadow).toBe('#10201c');
    expect(PALETTE.foliageLight).toBe('#2c5443');
    expect(PALETTE.mudShadow).toBe('#2a1e18');
    expect(PALETTE.warmDirt).toBe('#523929');
    expect(PALETTE.bambooLight).toBe('#8f633e');
    expect(PALETTE.terracotta).toBe('#a63a2b');
    expect(PALETTE.emberOrange).toBe('#ff9f1c');
    expect(PALETTE.paleLantern).toBe('#fff3b0');
    expect(PALETTE.puddleBlue).toBe('#243d4d');
    expect(PALETTE.stoneGray).toBe('#8b9bb4');
    expect(PALETTE.spiritPurple).toBe('#2e2242');
    expect(PALETTE.crimsonShade).toBe('#9e1c2b');
    expect(PALETTE.hansipShade).toBe('#257038');

    // Exact char code mappings for new expansion colors
    expect(PALETTE_CHAR_MAP.m).toBe('#070914');
    expect(PALETTE_CHAR_MAP.n).toBe('#10201c');
    expect(PALETTE_CHAR_MAP.l).toBe('#2c5443');
    expect(PALETTE_CHAR_MAP.b).toBe('#2a1e18');
    expect(PALETTE_CHAR_MAP.u).toBe('#523929');
    expect(PALETTE_CHAR_MAP.t).toBe('#8f633e');
    expect(PALETTE_CHAR_MAP.e).toBe('#a63a2b');
    expect(PALETTE_CHAR_MAP.h).toBe('#ff9f1c');
    expect(PALETTE_CHAR_MAP.c).toBe('#fff3b0');
    expect(PALETTE_CHAR_MAP.q).toBe('#243d4d');
    expect(PALETTE_CHAR_MAP.s).toBe('#8b9bb4');
    expect(PALETTE_CHAR_MAP.p).toBe('#2e2242');
    expect(PALETTE_CHAR_MAP.r).toBe('#9e1c2b');
    expect(PALETTE_CHAR_MAP.x).toBe('#257038');
  });

  it('validates all 19 sprite matrices (including banana_tree & soul_wisp), 11 icons, and 5x7 font glyphs', () => {
    const expectedSpriteKeys: SpriteKey[] = [
      'hansip',
      'jamu',
      'anakkos',
      'tuyul',
      'pocong',
      'kuntilanak',
      'pocong_merah',
      'genderuwo',
      'pentungan_club',
      'sandal_proj',
      'ketapel_proj',
      'spirit_orb',
      'gem_green',
      'gem_blue',
      'gem_gold',
      'peti_ronda',
      'obor_torch',
      'banana_tree',
      'soul_wisp',
    ];
    expect(Object.keys(SPRITE_DEFS)).toHaveLength(19);
    for (const key of expectedSpriteKeys) {
      expect(SPRITE_DEFS[key]).toBeDefined();
    }

    expect(SPRITE_DEFS.banana_tree.width).toBe(24);
    expect(SPRITE_DEFS.banana_tree.height).toBe(24);
    expect(SPRITE_DEFS.soul_wisp.width).toBe(8);
    expect(SPRITE_DEFS.soul_wisp.height).toBe(8);

    const expansionChars = new Set(['m', 'n', 'l', 'b', 'u', 't', 'e', 'h', 'c', 'q', 's', 'p', 'r', 'x']);
    let usesExpansionPalette = false;

    for (const [key, def] of Object.entries(SPRITE_DEFS)) {
      expect(def.frames).toHaveLength(2);
      for (let f = 0; f < def.frames.length; f += 1) {
        expect(() =>
          validateSpriteMatrix(`${key}[${f}]`, def.frames[f], def.width, def.height),
        ).not.toThrow();
        for (const row of def.frames[f]) {
          for (const ch of row) {
            if (expansionChars.has(ch)) usesExpansionPalette = true;
          }
        }
      }
    }
    expect(usesExpansionPalette).toBe(true);

    expect(Object.keys(ICON_SPRITES)).toHaveLength(11);
    for (const [iconId, rows] of Object.entries(ICON_SPRITES)) {
      expect(() => validateSpriteMatrix(`icon:${iconId}`, rows, 12, 12)).not.toThrow();
    }

    const expectedGlyphs = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '-', '!'];
    for (const ch of expectedGlyphs) {
      expect(PIXEL_FONT_5X7[ch]).toBeDefined();
    }
    for (const [, rows] of Object.entries(PIXEL_FONT_5X7)) {
      expect(rows).toHaveLength(7);
      for (const row of rows) {
        expect(row).toHaveLength(5);
        for (const ch of row) {
          expect(ch === '.' || ch === '#').toBe(true);
        }
      }
    }
  });

  it('rejects malformed sprite matrices in validateSpriteMatrix', () => {
    expect(() => validateSpriteMatrix('bad_rows', ['KK'], 2, 2)).toThrow(/expected 2 rows/);
    expect(() => validateSpriteMatrix('bad_width', ['KK', 'K'], 2, 2)).toThrow(/expected width 2/);
    expect(() => validateSpriteMatrix('bad_char', ['K?', 'KK'], 2, 2)).toThrow(
      /unknown palette char/,
    );
    expect(() => validateSpriteMatrix('empty', ['..', '..'], 2, 2)).toThrow(
      /zero opaque pixels/,
    );
  });

  it('compiles normal, horizontally flipped, and solid-white hit-flash surfaces plus 3x icon data URLs', () => {
    const { factory, created, bySurface } = createMockCanvasFactory();
    const atlas = compileAllSprites(factory);

    expect(atlas.sprites.hansip.width).toBe(16);
    expect(atlas.sprites.hansip.height).toBe(16);
    expect(atlas.sprites.hansip.frames).toHaveLength(2);
    expect(atlas.sprites.hansip.flipped).toHaveLength(2);
    expect(atlas.sprites.hansip.flash).toHaveLength(2);
    expect(atlas.sprites.hansip.flashFlipped).toHaveLength(2);
    expect(atlas.sprites.pocong_merah.width).toBe(20);
    expect(atlas.sprites.pocong_merah.height).toBe(20);
    expect(atlas.sprites.genderuwo.width).toBe(32);
    expect(atlas.sprites.genderuwo.height).toBe(32);
    expect(atlas.sprites.banana_tree.width).toBe(24);
    expect(atlas.sprites.banana_tree.height).toBe(24);
    expect(atlas.sprites.banana_tree.frames).toHaveLength(2);
    expect(atlas.sprites.banana_tree.flipped).toHaveLength(2);
    expect(atlas.sprites.banana_tree.flash).toHaveLength(2);
    expect(atlas.sprites.banana_tree.flashFlipped).toHaveLength(2);
    expect(atlas.sprites.soul_wisp.width).toBe(8);
    expect(atlas.sprites.soul_wisp.height).toBe(8);
    expect(atlas.sprites.soul_wisp.frames).toHaveLength(2);
    expect(atlas.sprites.soul_wisp.flipped).toHaveLength(2);
    expect(atlas.sprites.soul_wisp.flash).toHaveLength(2);
    expect(atlas.sprites.soul_wisp.flashFlipped).toHaveLength(2);

    // Verify horizontal flip accurately mirrors x -> width - 1 - x (check asymmetric jamu sprite)
    const jamuNormal = bySurface.get(atlas.sprites.jamu.frames[0]);
    const jamuFlipped = bySurface.get(atlas.sprites.jamu.flipped[0]);
    expect(jamuNormal).toBeDefined();
    expect(jamuFlipped).toBeDefined();
    expect(jamuFlipped!.calls).toHaveLength(jamuNormal!.calls.length);
    for (let i = 0; i < jamuNormal!.calls.length; i += 1) {
      expect(jamuFlipped!.calls[i].x).toBe(16 - 1 - jamuNormal!.calls[i].x);
      expect(jamuFlipped!.calls[i].y).toBe(jamuNormal!.calls[i].y);
      expect(jamuFlipped!.calls[i].fillStyle).toBe(jamuNormal!.calls[i].fillStyle);
    }

    // Verify flash & flashFlipped paint exclusively solid #ffffff
    const hansipFlash = bySurface.get(atlas.sprites.hansip.flash[0]);
    const hansipFlashFlipped = bySurface.get(atlas.sprites.hansip.flashFlipped[0]);
    expect(hansipFlash!.calls.length).toBeGreaterThan(0);
    expect(hansipFlash!.calls.every((call) => call.fillStyle === '#ffffff')).toBe(true);
    expect(hansipFlashFlipped!.calls.length).toBe(hansipFlash!.calls.length);
    expect(hansipFlashFlipped!.calls.every((call) => call.fillStyle === '#ffffff')).toBe(true);

    // Verify icons & 3x scaled data URLs exist for all 11 upgrade icons
    expect(atlas.icons.pentungan.width).toBe(12);
    expect(atlas.icons.pentungan.height).toBe(12);
    expect(atlas.iconDataUrls.pentungan).toBe('data:image/png;base64,mock_36x36');
    expect(atlas.iconDataUrls.kopi_panas).toBe('data:image/png;base64,mock_36x36');
    expect(Object.keys(atlas.iconDataUrls)).toHaveLength(11);

    // Sanity check across all compiled surfaces
    const hasWhiteFlashDraws = created.some(
      (c) => c.calls.length > 0 && c.calls.every((call) => call.fillStyle === '#ffffff'),
    );
    expect(hasWhiteFlashDraws).toBe(true);
  });
});

interface MockDrawImageCall {
  args: number[];
}

interface MockFillRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}

function createFullMockCanvas(): {
  canvas: HTMLCanvasElement;
  drawImageCalls: MockDrawImageCall[];
  fillRectCalls: MockFillRectCall[];
  getImageSmoothing: () => boolean;
} {
  const drawImageCalls: MockDrawImageCall[] = [];
  const fillRectCalls: MockFillRectCall[] = [];
  let imageSmoothingEnabled = true;

  const ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineCap: 'butt',
    lineJoin: 'miter',
    get imageSmoothingEnabled() {
      return imageSmoothingEnabled;
    },
    set imageSmoothingEnabled(val: boolean) {
      imageSmoothingEnabled = val;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      fillRectCalls.push({ x, y, w, h, fillStyle: this.fillStyle });
    },
    strokeRect() {},
    clearRect() {},
    drawImage(_img: unknown, ...args: number[]) {
      drawImageCalls.push({ args });
    },
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    setLineDash() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    closePath() {},
    fill() {},
    stroke() {},
  };

  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
    toDataURL: () => 'data:image/png;base64,mock',
  } as unknown as HTMLCanvasElement;

  return {
    canvas,
    drawImageCalls,
    fillRectCalls,
    getImageSmoothing: () => imageSmoothingEnabled,
  };
}

function createTestSnapshot(overrides?: Partial<GameStateSnapshot>): GameStateSnapshot {
  return {
    status: 'PLAYING',
    selectedCharacter: 'hansip',
    elapsedSeconds: 180,
    kills: 42,
    player: {
      characterId: 'hansip',
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      facingX: 1,
      isMoving: true,
      animTimer: 0.4,
      hp: 100,
      maxHp: 120,
      baseSpeed: 68,
      baseMagnetRadius: 28,
      baseCooldownMult: 1,
      knockbackMult: 1.1,
      damageBonusMult: 1,
      invulnTimer: 0,
      level: 4,
      xp: 12,
      xpToNext: 40,
      orbitAngle: 1.2,
      auraPulseTimer: 0.1,
      weapons: { pentungan: 3, aura_garam: 2, sandal: 2, ketapel: 1 },
      passives: { sendal_lari: 1 },
      weaponTimers: {},
      pentunganHitCooldowns: {},
    },
    enemies: [
      {
        id: 1,
        kind: 'tuyul',
        x: 760,
        y: 630,
        vx: 10,
        vy: 0,
        knockbackVx: 0,
        knockbackVy: 0,
        dashVx: 0,
        dashVy: 0,
        isDashing: false,
        facingX: 1,
        hp: 18,
        maxHp: 18,
        radius: 6,
        contactDamage: 8,
        hitFlashTimer: 0.05,
        slowTimer: 0,
        slowFactor: 0,
        aiTimer: 0,
      },
      {
        id: 2,
        kind: 'pocong',
        x: 840,
        y: 650,
        vx: -20,
        vy: 0,
        knockbackVx: 0,
        knockbackVy: 0,
        dashVx: -80,
        dashVy: 0,
        isDashing: true,
        facingX: -1,
        hp: 40,
        maxHp: 40,
        radius: 6,
        contactDamage: 14,
        hitFlashTimer: 0,
        slowTimer: 0,
        slowFactor: 0,
        aiTimer: 0.2,
      },
      {
        id: 3,
        kind: 'kuntilanak',
        x: 740,
        y: 600,
        vx: 0,
        vy: 10,
        knockbackVx: 0,
        knockbackVy: 0,
        dashVx: 0,
        dashVy: 0,
        isDashing: false,
        facingX: 1,
        hp: 55,
        maxHp: 55,
        radius: 6,
        contactDamage: 12,
        hitFlashTimer: 0,
        slowTimer: 0,
        slowFactor: 0,
        aiTimer: 0.5,
      },
      {
        id: 4,
        kind: 'pocong_merah',
        x: 860,
        y: 610,
        vx: 0,
        vy: 0,
        knockbackVx: 0,
        knockbackVy: 0,
        dashVx: 0,
        dashVy: 0,
        isDashing: false,
        facingX: -1,
        hp: 300,
        maxHp: 320,
        radius: 8,
        contactDamage: 20,
        hitFlashTimer: 0.04,
        slowTimer: 0,
        slowFactor: 0,
        aiTimer: 0.1,
      },
      {
        id: 5,
        kind: 'genderuwo',
        x: 850,
        y: 680,
        vx: 0,
        vy: 0,
        knockbackVx: 0,
        knockbackVy: 0,
        dashVx: 0,
        dashVy: 0,
        isDashing: false,
        facingX: -1,
        hp: 1200,
        maxHp: 1400,
        radius: 13,
        contactDamage: 24,
        hitFlashTimer: 0,
        slowTimer: 0,
        slowFactor: 0,
        aiTimer: 0.4,
        bossState: {
          phase: 'CHARGE_TELEGRAPH',
          nextAttack: 'SLAM',
          targetX: 790,
          targetY: 640,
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
        x: 820,
        y: 645,
        vx: -140,
        vy: -30,
        angle: Math.PI / 2,
        damage: 24,
        radius: 6,
        pierceLeft: 999,
        returning: true,
        travelled: 90,
        lifetime: 2,
        hitEnemyIds: new Set<number>(),
      },
      {
        id: 11,
        kind: 'ketapel',
        owner: 'PLAYER',
        x: 785,
        y: 635,
        vx: 140,
        vy: 140,
        angle: Math.PI / 4,
        damage: 22,
        radius: 4,
        pierceLeft: 2,
        lifetime: 1.5,
        hitEnemyIds: new Set<number>(),
      },
      {
        id: 12,
        kind: 'spirit_orb',
        owner: 'ENEMY',
        x: 750,
        y: 620,
        vx: 60,
        vy: 20,
        angle: 0.3,
        damage: 10,
        radius: 4,
        pierceLeft: 0,
        lifetime: 2,
        hitEnemyIds: new Set<number>(),
      },
    ],
    pickups: [
      { id: 20, kind: 'XP_GEM', x: 780, y: 650, xpValue: 2, healValue: 0, magnetized: false, spawnAge: 1 },
      { id: 21, kind: 'XP_GEM', x: 790, y: 655, xpValue: 8, healValue: 0, magnetized: false, spawnAge: 1 },
      { id: 22, kind: 'XP_GEM', x: 810, y: 655, xpValue: 30, healValue: 0, magnetized: false, spawnAge: 1 },
      { id: 23, kind: 'PETI_RONDA', x: 825, y: 660, xpValue: 25, healValue: 30, magnetized: false, spawnAge: 1 },
    ],
    pendingChoices: [],
    wave: { spawnTimer: 0.5, miniBossSpawned: true, bossSpawned: true, currentPhaseIndex: 4 },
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

describe('CanvasRenderer headless verification', () => {
  it('configures 320x180 nearest-neighbor canvas, integer-snaps camera, handles all events & decays trauma shake to rest', () => {
    const prevDocument = (globalThis as unknown as { document?: unknown }).document;
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => createFullMockCanvas().canvas,
    };

    try {
      const { factory } = createMockCanvasFactory();
      const atlas = compileAllSprites(factory);
      const { canvas, drawImageCalls, getImageSmoothing } = createFullMockCanvas();
      const renderer = new CanvasRenderer(canvas, atlas);

      expect(canvas.width).toBe(VIRTUAL_WIDTH);
      expect(canvas.height).toBe(VIRTUAL_HEIGHT);
      expect(getImageSmoothing()).toBe(false);

      // 1. Scenic Pos Ronda drift on CHAR_SELECT
      const charSelectSnap = createTestSnapshot({ status: 'CHAR_SELECT' });
      renderer.render(charSelectSnap, 0.016);
      const firstBlit = drawImageCalls[0];
      expect(firstBlit).toBeDefined();
      const [charCamX, charCamY, blitW, blitH] = firstBlit.args;
      expect(Number.isInteger(charCamX)).toBe(true);
      expect(Number.isInteger(charCamY)).toBe(true);
      expect(charCamX).toBeGreaterThanOrEqual(0);
      expect(charCamX).toBeLessThanOrEqual(ARENA_WIDTH - VIRTUAL_WIDTH);
      expect(charCamY).toBeGreaterThanOrEqual(0);
      expect(charCamY).toBeLessThanOrEqual(ARENA_HEIGHT - VIRTUAL_HEIGHT);
      expect(blitW).toBe(VIRTUAL_WIDTH);
      expect(blitH).toBe(VIRTUAL_HEIGHT);

      // 2. Full PLAYING render with all enemies, weapons, pickups, mist & Boss telegraphs
      const playingSnap = createTestSnapshot({ status: 'PLAYING' });
      renderer.ingestEvents([
        { type: 'HIT_ENEMY', x: 760, y: 630, damage: 14 },
        { type: 'HIT_ENEMY', x: 840, y: 650, damage: 34 },
        { type: 'ENEMY_KILLED', kind: 'tuyul', x: 760, y: 630 },
        { type: 'ENEMY_KILLED', kind: 'genderuwo', x: 850, y: 680 },
        { type: 'PLAYER_HURT', damage: 12 },
        { type: 'BOSS_SPAWN', x: 850, y: 680 },
        { type: 'BOSS_SLAM', x: 850, y: 680, radius: 52 },
        { type: 'PICKUP_CHEST', x: 825, y: 660, heal: 30, xp: 25 },
        { type: 'LEVEL_UP', newLevel: 5 },
      ]);

      drawImageCalls.length = 0;
      renderer.render(playingSnap, 0.016);
      expect(drawImageCalls.length).toBeGreaterThan(8);
      expect(getImageSmoothing()).toBe(false);

      // Switch boss to SLAM_TELEGRAPH and advance past shake duration (0.3s total)
      const slamSnap = createTestSnapshot({
        status: 'PLAYING',
        enemies: [
          {
            ...playingSnap.enemies[4],
            bossState: {
              phase: 'SLAM_TELEGRAPH',
              nextAttack: 'CHARGE',
              targetX: 850,
              targetY: 680,
              phaseDuration: 0.7,
              slamApplied: false,
            },
          },
        ],
      });
      for (let i = 0; i < 20; i += 1) {
        renderer.render(slamSnap, 0.02);
      }

      // After shake decays, camera rests cleanly centered on player with integer coords
      drawImageCalls.length = 0;
      renderer.render(slamSnap, 0.016);
      const restBlit = drawImageCalls[0];
      expect(restBlit.args[0]).toBe(Math.round(PLAYER_SPAWN.x - VIRTUAL_WIDTH / 2));
      expect(restBlit.args[1]).toBe(Math.round(PLAYER_SPAWN.y - VIRTUAL_HEIGHT / 2));

      // Verify corner edge clamping (never peeks past arena bounds)
      const cornerSnap = createTestSnapshot({
        status: 'PLAYING',
        player: { ...playingSnap.player, x: 16, y: 16 },
      });
      renderer.resetEffects();
      drawImageCalls.length = 0;
      renderer.render(cornerSnap, 0.016);
      expect(drawImageCalls[0].args[0]).toBe(0);
      expect(drawImageCalls[0].args[1]).toBe(0);
    } finally {
      if (prevDocument === undefined) {
        delete (globalThis as unknown as { document?: unknown }).document;
      } else {
        (globalThis as unknown as { document: unknown }).document = prevDocument;
      }
    }
  });

  it('draws translucent lantern glow, aura, slam telegraph, and oval shadows without self-overlapping double-blended rects', () => {
    const prevDocument = (globalThis as unknown as { document?: unknown }).document;
    (globalThis as unknown as { document: unknown }).document = {
      createElement: () => createFullMockCanvas().canvas,
    };

    try {
      const { factory } = createMockCanvasFactory();
      const atlas = compileAllSprites(factory);
      const { canvas, fillRectCalls } = createFullMockCanvas();
      const renderer = new CanvasRenderer(canvas, atlas);

      // Single player + single slam boss isolated far from Pos Ronda & obor torches so each glow/disc is tested cleanly
      const isolatedSnap = createTestSnapshot({
        status: 'PLAYING',
        player: {
          ...createTestSnapshot().player,
          x: 240,
          y: 240,
          weapons: { aura_garam: 3 },
          auraPulseTimer: 0.1,
        },
        enemies: [
          {
            ...createTestSnapshot().enemies[4],
            x: 290,
            y: 260,
            bossState: {
              phase: 'SLAM_TELEGRAPH',
              nextAttack: 'CHARGE',
              targetX: 290,
              targetY: 260,
              phaseDuration: 0.7,
              slamApplied: false,
            },
          },
        ],
        projectiles: [],
        pickups: [],
        wave: { spawnTimer: 0.5, miniBossSpawned: false, bossSpawned: false, currentPhaseIndex: 0 },
      });

      fillRectCalls.length = 0;
      renderer.render(isolatedSnap, 0.016);

      // Group contiguous fillRect runs that share a translucent rgba fillStyle (each disc/shadow/band call)
      const runs: Array<{ fillStyle: string; rects: MockFillRectCall[] }> = [];
      for (const call of fillRectCalls) {
        if (!call.fillStyle.startsWith('rgba(')) continue;
        // Skip full-viewport darkness/mist/vignette bands and single-pixel particles
        if (call.w >= VIRTUAL_WIDTH) continue;
        const last = runs[runs.length - 1];
        if (last && last.fillStyle === call.fillStyle) {
          last.rects.push(call);
        } else {
          runs.push({ fillStyle: call.fillStyle, rects: [call] });
        }
      }

      // Must have rendered lantern glow bands, aura fill, slam telegraph fill, and oval shadows
      expect(
        runs.some(
          (r) =>
            r.fillStyle.startsWith('rgba(255, 209, 102,') ||
            r.fillStyle.startsWith('rgba(255, 159, 28,'),
        ),
      ).toBe(true);
      expect(runs.some((r) => r.fillStyle.startsWith('rgba(92, 225, 230,'))).toBe(true);
      expect(runs.some((r) => r.fillStyle.startsWith('rgba(230, 57, 70,'))).toBe(true);
      expect(runs.some((r) => r.fillStyle.startsWith('rgba(13, 16, 33, 0.55)'))).toBe(true);

      // Within every single translucent disc/shadow/band run, zero rectangles may overlap
      for (const run of runs) {
        for (let i = 0; i < run.rects.length; i += 1) {
          const a = run.rects[i];
          expect(Number.isInteger(a.x)).toBe(true);
          expect(Number.isInteger(a.y)).toBe(true);
          expect(Number.isInteger(a.w)).toBe(true);
          expect(Number.isInteger(a.h)).toBe(true);
          for (let j = i + 1; j < run.rects.length; j += 1) {
            const b = run.rects[j];
            const overlapsX = a.x < b.x + b.w && b.x < a.x + a.w;
            const overlapsY = a.y < b.y + b.h && b.y < a.y + a.h;
            expect(
              overlapsX && overlapsY,
              `Overlapping rects in ${run.fillStyle}: (${a.x},${a.y},${a.w}x${a.h}) vs (${b.x},${b.y},${b.w}x${b.h})`,
            ).toBe(false);
          }
        }
      }
    } finally {
      if (prevDocument === undefined) {
        delete (globalThis as unknown as { document?: unknown }).document;
      } else {
        (globalThis as unknown as { document: unknown }).document = prevDocument;
      }
    }
  });
});
