import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  PLAYER_SPAWN,
  POS_RONDA_BOX,
  POS_RONDA_CENTER,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  WEAPONS,
} from '../core/config';
import type {
  EnemyEntity,
  GameEvent,
  GameStateSnapshot,
  GameStatus,
  PickupEntity,
} from '../core/types';
import { getPentunganPositions } from '../core/weaponSystem';
import {
  drawPixelCircleOutline,
  drawQuantizedPixelDisc,
  LightingPass,
  type LightSource,
} from './lightingPass';
import { PALETTE } from './palette';
import {
  defaultCanvasFactory,
  type CanvasFactory,
  type SpriteAtlas,
} from './spriteCompiler';
import type { SpriteKey } from './sprites';
import { drawPixelBitmapText, VfxSystem } from './vfxSystem';
import { bakeKampungWorld, type BakedWorld } from './worldBaker';

interface DrawableItem {
  sortY: number;
  draw: () => void;
}

const CAMERA_FOLLOW_RATE = 16;
const MAX_LIGHT_SOURCES = 96;

function drawPixelOvalShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  const irx = Math.max(1, Math.round(rx));
  const iry = Math.max(1, Math.round(ry));
  const x0 = Math.round(cx - irx);
  const y0 = Math.round(cy - iry);
  const fullW = irx * 2;
  const fullH = iry * 2;
  const innerW = Math.max(2, fullW - 2);
  ctx.fillStyle = 'rgba(13, 16, 33, 0.55)';

  if (fullH <= 2) {
    ctx.fillRect(x0 + 1, y0, innerW, 1);
    ctx.fillRect(x0, y0 + 1, fullW, 1);
    return;
  }

  ctx.fillRect(x0 + 1, y0, innerW, 1);
  ctx.fillRect(x0, y0 + 1, fullW, fullH - 2);
  ctx.fillRect(x0 + 1, y0 + fullH - 1, innerW, 1);
}

export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly atlas: SpriteAtlas;
  private readonly world: BakedWorld;
  private readonly lighting: LightingPass;
  private readonly vfx: VfxSystem;
  private readonly drawQueue: DrawableItem[] = [];
  private readonly lightPool: LightSource[] = [];
  private readonly activeLights: LightSource[] = [];

  private clock = 0;
  private camFloatX = PLAYER_SPAWN.x - VIRTUAL_WIDTH / 2;
  private camFloatY = PLAYER_SPAWN.y - VIRTUAL_HEIGHT / 2;
  private camInitialized = false;
  private lastStatus: GameStatus | null = null;
  private shakeTimer = 0;
  private shakeDuration = 0.12;
  private shakeMagnitude = 0;
  private hurtFlashTimer = 0;
  private bossSpawnPulseTimer = 0;
  private kentonganShakeTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    atlas: SpriteAtlas,
    surfaceFactory: CanvasFactory = defaultCanvasFactory,
  ) {
    canvas.width = VIRTUAL_WIDTH;
    canvas.height = VIRTUAL_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D CanvasRenderingContext2D');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.atlas = atlas;

    for (let i = 0; i < MAX_LIGHT_SOURCES; i += 1) {
      this.lightPool.push({ x: 0, y: 0, radius: 0, rgb: '255, 209, 102', glowAlpha: 0 });
    }

    this.world = bakeKampungWorld(surfaceFactory);
    this.lighting = new LightingPass(surfaceFactory);
    this.vfx = new VfxSystem();
  }

  resetEffects(): void {
    this.vfx.reset();
    this.lighting.reset();
    this.shakeTimer = 0;
    this.shakeDuration = 0.12;
    this.shakeMagnitude = 0;
    this.hurtFlashTimer = 0;
    this.bossSpawnPulseTimer = 0;
    this.kentonganShakeTimer = 0;
    this.camInitialized = false;
  }

  ingestEvents(events: readonly GameEvent[]): void {
    this.vfx.ingestEvents(events);

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'ENEMY_KILLED') {
        if (ev.kind === 'genderuwo') {
          this.triggerShake(3, 0.22);
        } else if (ev.kind === 'pocong_merah') {
          this.triggerShake(2, 0.16);
        }
      } else if (ev.type === 'PLAYER_HURT') {
        this.triggerShake(2, 0.12);
        this.hurtFlashTimer = 0.14;
      } else if (ev.type === 'BOSS_SPAWN') {
        this.kentonganShakeTimer = 0.9;
        this.bossSpawnPulseTimer = 1.6;
        this.triggerShake(2, 0.25);
        this.lighting.triggerLightning(0.28, 0.09);
      } else if (ev.type === 'BOSS_SLAM') {
        this.triggerShake(3, 0.2);
        this.lighting.triggerLightning(0.22, 0.075);
      }
    }
  }

  render(snapshot: GameStateSnapshot, dt: number): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const safeDt = Math.max(0, dt);
    this.clock += safeDt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      if (this.shakeTimer === 0) {
        this.shakeMagnitude = 0;
      }
    }
    if (this.hurtFlashTimer > 0) {
      this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - safeDt);
    }
    if (this.bossSpawnPulseTimer > 0) {
      this.bossSpawnPulseTimer = Math.max(0, this.bossSpawnPulseTimer - safeDt);
    }
    if (this.kentonganShakeTimer > 0) {
      this.kentonganShakeTimer = Math.max(0, this.kentonganShakeTimer - safeDt);
    }

    let bossActive = false;
    for (let i = 0; i < snapshot.enemies.length; i += 1) {
      if (snapshot.enemies[i].kind === 'genderuwo') {
        bossActive = true;
        break;
      }
    }

    this.vfx.update(safeDt, snapshot, this.world.torches, this.world.puddles);
    this.lighting.update(safeDt, snapshot.status === 'PLAYING' && bossActive);

    // Frame-rate-independent camera follow clamped to arena view bounds + scenic drift on CHAR_SELECT
    let targetCamX = snapshot.player.x - VIRTUAL_WIDTH / 2;
    let targetCamY = snapshot.player.y - VIRTUAL_HEIGHT / 2;
    if (snapshot.status === 'CHAR_SELECT') {
      targetCamX = POS_RONDA_CENTER.x + Math.sin(this.clock * 0.35) * 36 - VIRTUAL_WIDTH / 2;
      targetCamY = POS_RONDA_CENTER.y + Math.cos(this.clock * 0.25) * 18 - VIRTUAL_HEIGHT / 2;
    }

    targetCamX = Math.max(0, Math.min(ARENA_WIDTH - VIRTUAL_WIDTH, targetCamX));
    targetCamY = Math.max(0, Math.min(ARENA_HEIGHT - VIRTUAL_HEIGHT, targetCamY));

    const hardSnap =
      !this.camInitialized ||
      snapshot.status === 'CHAR_SELECT' ||
      this.lastStatus === 'CHAR_SELECT';

    if (hardSnap) {
      this.camFloatX = targetCamX;
      this.camFloatY = targetCamY;
      this.camInitialized = true;
    } else if (snapshot.status === 'PLAYING') {
      const alpha = 1 - Math.exp(-CAMERA_FOLLOW_RATE * safeDt);
      this.camFloatX += (targetCamX - this.camFloatX) * alpha;
      this.camFloatY += (targetCamY - this.camFloatY) * alpha;
    }
    this.lastStatus = snapshot.status;

    // Additive decaying squared trauma shake offset (applied on top of follow, never written back)
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && this.shakeDuration > 0) {
      const norm = this.shakeTimer / this.shakeDuration;
      const traumaPower = norm * norm;
      const amp = this.shakeMagnitude * Math.max(0.35, traumaPower);
      shakeX = Math.round(Math.sin(this.clock * 51.0) * amp);
      shakeY = Math.round(Math.cos(this.clock * 67.3) * amp);
    }

    const camX = Math.max(
      0,
      Math.min(ARENA_WIDTH - VIRTUAL_WIDTH, Math.round(this.camFloatX) + shakeX),
    );
    const camY = Math.max(
      0,
      Math.min(ARENA_HEIGHT - VIRTUAL_HEIGHT, Math.round(this.camFloatY) + shakeY),
    );

    // ===== LAYER 1: Single-blit pre-baked Nusantara Night Kampung world slice =====
    ctx.drawImage(
      this.world.canvas as unknown as CanvasImageSource,
      camX,
      camY,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
      0,
      0,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
    );

    // ===== LAYER 2: Puddle light shimmer, animated raindrop ripples & Ground Decals =====
    this.vfx.drawGroundLayer(ctx, camX, camY, this.world.puddles, this.clock);

    // ===== LAYER 3: Ground-plane Aura Garam & Boss Telegraphs =====
    if (snapshot.status !== 'CHAR_SELECT') {
      this.drawAuraGaram(snapshot, camX, camY);
      this.drawBossTelegraphs(snapshot, camX, camY);
    }

    // ===== LAYER 4: Y-Sorted Pos Ronda, 8 Obor Torches, Swaying Trees, Pickups, Enemies & Player =====
    this.drawYSortedEntities(snapshot, camX, camY);

    // ===== LAYER 5: Overhauled Weapons & Projectiles =====
    if (snapshot.status !== 'CHAR_SELECT') {
      this.drawPentunganOrbiters(snapshot, camX, camY);
      this.vfx.drawMuzzleFlash(ctx, snapshot.player.x, snapshot.player.y, camX, camY);
      this.drawProjectiles(snapshot, camX, camY);
    }

    // ===== LAYER 6: VfxSystem particles, rising souls, shockwaves, Level-Up beam, fireflies, leaves, mist & rain =====
    this.vfx.drawVfxAndWeather(
      ctx,
      this.atlas,
      camX,
      camY,
      snapshot.player.x,
      snapshot.player.y,
      snapshot.wave.currentPhaseIndex,
      this.clock,
    );

    // ===== LAYER 7: True 320x180 Night-Darkness Cutout + Additive Glow + Boss Lightning =====
    this.collectLights(snapshot, camX, camY);
    this.lighting.render(ctx, snapshot.wave.currentPhaseIndex, this.activeLights);

    // ===== LAYER 8: Subtle Night Corner Vignette + Boss/Hurt Red Edge Pulse =====
    this.drawVignetteAndEdgePulses();

    // ===== LAYER 9: Sharp 5x7 Pixel Bitmap Damage Popups (Always Above Lighting) =====
    this.vfx.drawPopups(ctx, camX, camY);
  }

  private drawYSortedEntities(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;
    this.drawQueue.length = 0;

    // 1. Upgraded Pos Ronda landmark
    this.drawQueue.push({
      sortY: POS_RONDA_BOX.maxY,
      draw: () => this.drawPosRonda(camX, camY),
    });

    // 2. 8 Flickering Village Obor Torches
    const torchFrames = this.atlas.sprites.obor_torch.frames;
    const baseTorchTick = Math.floor(this.clock * 6);
    for (let i = 0; i < this.world.torches.length; i += 1) {
      const ob = this.world.torches[i];
      if (ob.x < camX - 16 || ob.x > camX + VIRTUAL_WIDTH + 16) continue;
      if (ob.y < camY - 16 || ob.y > camY + VIRTUAL_HEIGHT + 16) continue;
      const frame = torchFrames[(baseTorchTick + i) % 2];
      this.drawQueue.push({
        sortY: ob.y,
        draw: () => {
          const sx = Math.round(ob.x - camX);
          const sy = Math.round(ob.y - camY);
          drawPixelOvalShadow(ctx, sx, sy, 3, 1);
          ctx.drawImage(frame as unknown as CanvasImageSource, sx - 4, sy - 11);
        },
      });
    }

    // 3. Swaying banana_tree canopies framing perimeter
    const bananaFrames = this.atlas.sprites.banana_tree.frames;
    const halfTreeW = Math.floor(this.atlas.sprites.banana_tree.width / 2);
    const treeH = this.atlas.sprites.banana_tree.height;
    for (let i = 0; i < this.world.swayingTrees.length; i += 1) {
      const tr = this.world.swayingTrees[i];
      const sx = Math.round(tr.x - camX);
      const sy = Math.round(tr.y - camY);
      if (sx < -28 || sx > VIRTUAL_WIDTH + 28 || sy < -28 || sy > VIRTUAL_HEIGHT + 28) continue;
      const frameIdx = Math.floor(this.clock * 1.8 + tr.phase) % 2;
      const sprite = bananaFrames[frameIdx];
      this.drawQueue.push({
        sortY: tr.y + 8,
        draw: () => {
          ctx.drawImage(sprite as unknown as CanvasImageSource, sx - halfTreeW, sy - treeH + 8);
        },
      });
    }

    // 4. Pickups (XP Gems with Magnet Streak Trail & Peti Ronda)
    for (let i = 0; i < snapshot.pickups.length; i += 1) {
      const item = snapshot.pickups[i];
      const sx = Math.round(item.x - camX);
      const sy = Math.round(item.y - camY);
      if (sx < -16 || sx > VIRTUAL_WIDTH + 16 || sy < -16 || sy > VIRTUAL_HEIGHT + 16) continue;

      this.drawQueue.push({
        sortY: item.y,
        draw: () => this.drawPickup(item, snapshot.player.x, snapshot.player.y, sx, sy),
      });
    }

    // 5. Enemies
    for (let i = 0; i < snapshot.enemies.length; i += 1) {
      const e = snapshot.enemies[i];
      const sx = Math.round(e.x - camX);
      const sy = Math.round(e.y - camY);
      if (sx < -36 || sx > VIRTUAL_WIDTH + 36 || sy < -36 || sy > VIRTUAL_HEIGHT + 36) continue;

      this.drawQueue.push({
        sortY: e.y + e.radius,
        draw: () => this.drawEnemy(e, sx, sy),
      });
    }

    // 6. Player (visible outside CHAR_SELECT)
    if (snapshot.status !== 'CHAR_SELECT') {
      const p = snapshot.player;
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - camY);
      this.drawQueue.push({
        sortY: p.y + 6,
        draw: () => {
          drawPixelOvalShadow(ctx, sx, sy + 6, 5, 2);
          const blinkHide =
            p.invulnTimer > 0 &&
            this.hurtFlashTimer <= 0.06 &&
            Math.floor(p.invulnTimer * 24) % 2 === 0;
          if (blinkHide) return;

          const compiled = this.atlas.sprites[p.characterId];
          const frameIdx = p.isMoving ? Math.floor(p.animTimer * 8) % 2 : 0;
          const bob = !p.isMoving && Math.floor(p.animTimer * 2.5) % 2 === 1 ? -1 : 0;
          const hitWhite = this.hurtFlashTimer > 0.07;
          const img = hitWhite
            ? p.facingX < 0
              ? compiled.flashFlipped[frameIdx]
              : compiled.flash[frameIdx]
            : p.facingX < 0
              ? compiled.flipped[frameIdx]
              : compiled.frames[frameIdx];
          ctx.drawImage(img as unknown as CanvasImageSource, sx - 8, sy - 8 + bob);
        },
      });
    }

    this.drawQueue.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < this.drawQueue.length; i += 1) {
      this.drawQueue[i].draw();
    }
  }

  private drawPickup(
    item: PickupEntity,
    playerX: number,
    playerY: number,
    sx: number,
    sy: number,
  ): void {
    const ctx = this.ctx;

    if (item.kind === 'PETI_RONDA') {
      const frameIdx = Math.floor(this.clock * 4) % 2;
      const sprite = this.atlas.sprites.peti_ronda.frames[frameIdx];
      drawPixelOvalShadow(ctx, sx, sy + 4, 6, 2);
      ctx.drawImage(sprite as unknown as CanvasImageSource, sx - 7, sy - 6);
      return;
    }

    // Glowing XP magnet streak trail when magnetized toward the player
    if (item.magnetized) {
      const dx = playerX - item.x;
      const dy = playerY - item.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        const nx = dx / dist;
        const ny = dy / dist;
        const headColor =
          item.xpValue >= 25
            ? PALETTE.paleLantern
            : item.xpValue >= 5
              ? PALETTE.spiritCyan
              : PALETTE.tuyulPale;
        const tailColor =
          item.xpValue >= 25
            ? PALETTE.lanternGlow
            : item.xpValue >= 5
              ? PALETTE.kosBlue
              : PALETTE.hansipGreen;
        for (let step = 1; step <= 5; step += 1) {
          const tx = Math.round(sx - nx * step * 2.1);
          const ty = Math.round(sy - ny * step * 2.1);
          ctx.fillStyle = step <= 2 ? headColor : tailColor;
          ctx.fillRect(tx, ty, step <= 2 ? 2 : 1, 1);
        }
      }
    }

    const key: SpriteKey =
      item.xpValue >= 25 ? 'gem_gold' : item.xpValue >= 5 ? 'gem_blue' : 'gem_green';
    const glint = Math.floor(this.clock * 5 + item.id) % 4 === 0 ? 1 : 0;
    const bob = item.magnetized ? 0 : Math.round(Math.sin(this.clock * 5 + item.id) * 1);
    drawPixelOvalShadow(ctx, sx, sy + 3, 3, 1);
    ctx.drawImage(
      this.atlas.sprites[key].frames[glint] as unknown as CanvasImageSource,
      sx - 4,
      sy - 4 + bob,
    );
  }

  private drawPosRonda(camX: number, camY: number): void {
    const ctx = this.ctx;
    const x = Math.round(POS_RONDA_BOX.minX - camX);
    const y = Math.round(POS_RONDA_BOX.minY - camY);
    const w = POS_RONDA_BOX.maxX - POS_RONDA_BOX.minX; // 48
    const h = POS_RONDA_BOX.maxY - POS_RONDA_BOX.minY; // 40

    // Ground drop shadow
    ctx.fillStyle = 'rgba(13, 16, 33, 0.55)';
    ctx.fillRect(x - 2, y + h - 3, w + 4, 6);

    // Back 2 corner bamboo pillars (depth cues behind balai floor)
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 7, y + 13, 3, 14);
    ctx.fillRect(x + w - 10, y + 13, 3, 14);
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(x + 8, y + 14, 1, 12);
    ctx.fillRect(x + w - 9, y + 14, 1, 12);

    // Raised wooden balai/dipan floor with warm bamboo highlight planks
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 2, y + 22, w - 4, 18);
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(x + 4, y + 24, w - 8, 14);
    for (let px = x + 4; px < x + w - 4; px += 4) {
      ctx.fillStyle = PALETTE.woodBamboo;
      ctx.fillRect(px, y + 24, 3, 12);
      ctx.fillStyle = PALETTE.bambooLight;
      ctx.fillRect(px, y + 24, 1, 10);
    }

    // Woven Nusantara tikar mat on the balai floor
    const matX = x + 9;
    const matY = y + 26;
    const matW = 20;
    const matH = 8;
    ctx.fillStyle = PALETTE.warmCream;
    ctx.fillRect(matX, matY, matW, matH);
    ctx.fillStyle = PALETTE.jamuGold;
    for (let my = 0; my < matH; my += 2) {
      for (let mx = (my % 4 === 0 ? 0 : 2); mx < matW; mx += 4) {
        ctx.fillRect(matX + mx, matY + my, 2, 1);
      }
    }
    ctx.fillStyle = PALETTE.terracotta;
    ctx.fillRect(matX, matY, 1, matH);
    ctx.fillRect(matX + matW - 1, matY, 1, matH);

    // Coffee thermos & ceramic mug resting on the balai
    const thX = x + 31;
    const thY = y + 24;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(thX - 1, thY, 5, 8);
    ctx.fillStyle = PALETTE.kosBlue;
    ctx.fillRect(thX, thY + 2, 3, 5);
    ctx.fillStyle = PALETTE.stoneGray;
    ctx.fillRect(thX + 1, thY + 2, 1, 4);
    ctx.fillStyle = PALETTE.dangerRed;
    ctx.fillRect(thX, thY + 1, 3, 1);
    // Tiny kopi cup next to thermos + subtle rising steam pixel
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(thX + 4, thY + 5, 3, 3);
    ctx.fillStyle = PALETTE.warmCream;
    ctx.fillRect(thX + 5, thY + 6, 1, 1);
    if (Math.floor(this.clock * 3) % 2 === 0) {
      ctx.fillStyle = PALETTE.ghostWhite;
      ctx.fillRect(thX + 5, thY + 3, 1, 1);
    }

    // Front 2 corner bamboo pillars with warm lantern-lit edge
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 3, y + 12, 4, 27);
    ctx.fillRect(x + w - 7, y + 12, 4, 27);
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(x + 4, y + 13, 2, 25);
    ctx.fillRect(x + w - 6, y + 13, 2, 25);
    ctx.fillStyle = PALETTE.bambooLight;
    ctx.fillRect(x + 5, y + 14, 1, 22);
    ctx.fillRect(x + w - 6, y + 14, 1, 22);

    // Hanging Kentongan Bambu (shakes horizontally for 0.9s on BOSS_SPAWN)
    const kentShake =
      this.kentonganShakeTimer > 0 ? Math.round(Math.sin(this.clock * 55) * 2) : 0;
    const kx = x + w - 12 + kentShake;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(kx, y + 15, 5, 11);
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(kx + 1, y + 16, 3, 9);
    ctx.fillStyle = PALETTE.paleLantern;
    ctx.fillRect(kx + 1, y + 16, 1, 7);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(kx + 2, y + 18, 1, 5);

    // Hanging glowing Petromaks lantern under roof
    const lx = x + Math.floor(w / 2) - 2;
    const ly = y + 16;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(lx, ly, 5, 6);
    ctx.fillStyle = PALETTE.emberOrange;
    ctx.fillRect(lx + 1, ly + 1, 3, 4);
    ctx.fillStyle = PALETTE.paleLantern;
    ctx.fillRect(lx + 1, ly + 1, 3, 3);
    ctx.fillStyle = PALETTE.textCrisp;
    ctx.fillRect(lx + 2, ly + 2, 1, 2);

    // Pitched Joglo Terracotta Genteng roof
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x - 2, y + 6, w + 4, 11);
    ctx.fillRect(x + 4, y + 2, w - 8, 6);
    ctx.fillRect(x + 12, y - 1, w - 24, 4);

    // Deep under-eave shadow + crimson-shaded clay genteng base
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(x, y + 14, w, 2);
    ctx.fillStyle = PALETTE.crimsonShade;
    ctx.fillRect(x, y + 7, w, 7);
    ctx.fillRect(x + 6, y + 3, w - 12, 5);

    // Individual terracotta clay tile ribs & warm top-ridge wuwungan
    for (let rx = x + 1; rx < x + w - 2; rx += 5) {
      ctx.fillStyle = PALETTE.terracotta;
      ctx.fillRect(rx, y + 7, 4, 6);
      ctx.fillStyle = PALETTE.jamuGold;
      ctx.fillRect(rx + 1, y + 8, 2, 1);
      ctx.fillRect(rx + 1, y + 11, 2, 1);
    }
    for (let rx = x + 7; rx < x + w - 8; rx += 5) {
      ctx.fillStyle = PALETTE.terracotta;
      ctx.fillRect(rx, y + 3, 4, 4);
      ctx.fillStyle = PALETTE.jamuGold;
      ctx.fillRect(rx + 1, y + 4, 2, 1);
    }
    // Wuwungan (ridge beam)
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(x + 13, y, w - 26, 2);
    ctx.fillStyle = PALETTE.paleLantern;
    ctx.fillRect(x + 15, y, w - 30, 1);
  }

  private drawEnemy(e: EnemyEntity, sx: number, sy: number): void {
    const ctx = this.ctx;
    const compiled = this.atlas.sprites[e.kind];
    const halfW = Math.floor(compiled.width / 2);
    const halfH = Math.floor(compiled.height / 2);

    const shadowRx = e.kind === 'genderuwo' ? 12 : e.kind === 'pocong_merah' ? 7 : 5;
    drawPixelOvalShadow(ctx, sx, sy + halfH - 1, shadowRx, e.kind === 'genderuwo' ? 3 : 2);

    let frameIdx: 0 | 1 = Math.floor(this.clock * 6 + e.id) % 2 === 0 ? 0 : 1;
    let yOffset = 0;

    // Pocong & Pocong Merah squash & stretch hop arc
    if (e.kind === 'pocong' || e.kind === 'pocong_merah') {
      frameIdx = e.isDashing ? 1 : 0;
      yOffset = e.isDashing ? -3 : 1;
    } else if (e.kind === 'kuntilanak') {
      yOffset = Math.round(Math.sin(this.clock * 4 + e.id) * 2) - 2;
    }

    if (e.kind === 'pocong_merah') {
      const pulse = 10 + (Math.floor(this.clock * 6) % 2);
      drawPixelCircleOutline(ctx, sx, sy, pulse, 'rgba(230, 57, 70, 0.55)', 2);
    }

    const isFlash = e.hitFlashTimer > 0;
    const flip = e.facingX < 0;
    const surface = isFlash
      ? flip
        ? compiled.flashFlipped[frameIdx]
        : compiled.flash[frameIdx]
      : flip
        ? compiled.flipped[frameIdx]
        : compiled.frames[frameIdx];

    ctx.drawImage(surface as unknown as CanvasImageSource, sx - halfW, sy - halfH + yOffset);

    // Slow-frost cyan pixel crystals orbiting slowed enemies (Aura Garam)
    if (e.slowTimer > 0) {
      const bobA = Math.round(Math.sin(this.clock * 7 + e.id) * 1.5);
      const bobB = Math.round(Math.cos(this.clock * 7 + e.id) * 1.5);
      const lx = sx - halfW + 1;
      const rx = sx + halfW - 2;
      const cy = sy - halfH + yOffset + 2;

      ctx.fillStyle = PALETTE.spiritCyan;
      ctx.fillRect(lx, cy + bobA, 2, 2);
      ctx.fillRect(rx, cy + 2 + bobB, 2, 2);
      ctx.fillStyle = PALETTE.ghostWhite;
      ctx.fillRect(lx, cy + bobA, 1, 1);
      ctx.fillRect(rx + 1, cy + 2 + bobB, 1, 1);
    }

    // Crisp 18x3px mini HP bar above Mini-Boss pocong_merah
    if (e.kind === 'pocong_merah' && e.maxHp > 0) {
      const barX = sx - 9;
      const barY = sy - halfH - 6 + yOffset;
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      const fillW = Math.round(ratio * 16);

      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(barX, barY, 18, 3);
      ctx.fillStyle = PALETTE.hairVoid;
      ctx.fillRect(barX + 1, barY + 1, 16, 1);
      if (fillW > 0) {
        ctx.fillStyle = ratio <= 0.3 ? PALETTE.emberOrange : PALETTE.dangerRed;
        ctx.fillRect(barX + 1, barY + 1, fillW, 1);
      }
    }

    // Overhead [!] alert icon when Boss telegraphs an attack
    if (
      e.bossState &&
      (e.bossState.phase === 'CHARGE_TELEGRAPH' || e.bossState.phase === 'SLAM_TELEGRAPH')
    ) {
      if (Math.floor(this.clock * 14) % 2 === 0) {
        drawPixelBitmapText(ctx, '!', sx, sy - halfH - 10, PALETTE.lanternGlow);
      }
    }
  }

  private drawAuraGaram(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const auraLv = snapshot.player.weapons.aura_garam ?? 0;
    if (auraLv <= 0) return;

    const ctx = this.ctx;
    const spec = WEAPONS.aura_garam.levels[auraLv - 1];
    const px = Math.round(snapshot.player.x - camX);
    const py = Math.round(snapshot.player.y - camY);
    const pulsing = snapshot.player.auraPulseTimer > 0;
    const r = spec.radius;

    // Quantized translucent aura disc
    drawQuantizedPixelDisc(
      ctx,
      px,
      py,
      r,
      pulsing ? 'rgba(92, 225, 230, 0.22)' : 'rgba(92, 225, 230, 0.09)',
    );

    // Double mantra perimeter rings
    drawPixelCircleOutline(
      ctx,
      px,
      py,
      r,
      pulsing ? PALETTE.ghostWhite : PALETTE.spiritCyan,
      pulsing ? 1 : 2,
    );
    const innerR = Math.max(8, r - 5);
    drawPixelCircleOutline(ctx, px, py, innerR, 'rgba(92, 225, 230, 0.45)', 3);

    // Outer clockwise orbiting salt mantra grains (8 nodes)
    for (let i = 0; i < 8; i += 1) {
      const ang = this.clock * 1.9 + (i * Math.PI * 2) / 8;
      const gx = Math.round(px + Math.cos(ang) * (r - 2));
      const gy = Math.round(py + Math.sin(ang) * (r - 2));
      ctx.fillStyle = i % 2 === 0 ? PALETTE.ghostWhite : PALETTE.paleLantern;
      ctx.fillRect(gx, gy, i % 2 === 0 ? 2 : 1, 1);
    }

    // Inner counter-rotating sacred herb/salt nodes (6 nodes)
    for (let i = 0; i < 6; i += 1) {
      const ang = -this.clock * 2.5 + (i * Math.PI * 2) / 6;
      const gx = Math.round(px + Math.cos(ang) * innerR);
      const gy = Math.round(py + Math.sin(ang) * innerR);
      ctx.fillStyle = i % 2 === 0 ? PALETTE.spiritCyan : PALETTE.tuyulPale;
      ctx.fillRect(gx, gy, 1, 1);
    }
  }

  private drawPentunganOrbiters(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const positions = getPentunganPositions(snapshot.player);
    if (positions.length === 0) return;

    const ctx = this.ctx;
    const club = this.atlas.sprites.pentungan_club.frames[0];
    const spec = WEAPONS.pentungan.levels[(snapshot.player.weapons.pentungan ?? 1) - 1];
    const centerX = snapshot.player.x - camX;
    const centerY = snapshot.player.y - camY;

    for (let i = 0; i < positions.length; i += 1) {
      const pos = positions[i];

      // Curved gold-wood pixel slash smear arc behind each orbiting pentungan
      const steps = 8;
      for (let s = steps; s >= 1; s -= 1) {
        const trailAngle = pos.angle - s * 0.11;
        const cosA = Math.cos(trailAngle);
        const sinA = Math.sin(trailAngle);
        const outerX = Math.round(centerX + cosA * (spec.radius + 1));
        const outerY = Math.round(centerY + sinA * (spec.radius + 1));
        const innerX = Math.round(centerX + cosA * (spec.radius - 2));
        const innerY = Math.round(centerY + sinA * (spec.radius - 2));

        ctx.fillStyle =
          s <= 2
            ? PALETTE.paleLantern
            : s <= 4
              ? PALETTE.lanternGlow
              : s <= 6
                ? PALETTE.jamuGold
                : PALETTE.bambooLight;
        const size = s <= 3 ? 2 : 1;
        ctx.fillRect(outerX, outerY, size, size);
        if (s <= 5) {
          ctx.fillStyle = s <= 2 ? PALETTE.lanternGlow : PALETTE.woodBamboo;
          ctx.fillRect(innerX, innerY, 1, 1);
        }
      }

      const sx = Math.round(pos.x - camX);
      const sy = Math.round(pos.y - camY);
      ctx.drawImage(club as unknown as CanvasImageSource, sx - 5, sy - 5);
    }
  }

  private drawProjectiles(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;
    const dustTick = Math.floor(this.clock * 18);

    for (let i = 0; i < snapshot.projectiles.length; i += 1) {
      const p = snapshot.projectiles[i];
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - camY);
      if (sx < -16 || sx > VIRTUAL_WIDTH + 16 || sy < -16 || sy > VIRTUAL_HEIGHT + 16) continue;

      if (p.kind === 'sandal') {
        // 2-arc wind swirl circling around spinning boomerang sandal
        const swirlBase = this.clock * 16 + p.id;
        for (let arc = 0; arc < 2; arc += 1) {
          const arcOffset = swirlBase + arc * Math.PI;
          for (let step = 0; step < 3; step += 1) {
            const ang = arcOffset + step * 0.42;
            const r = 6 + (step === 1 ? 1 : 0);
            const wx = Math.round(sx + Math.cos(ang) * r);
            const wy = Math.round(sy + Math.sin(ang) * r);
            ctx.fillStyle = step === 0 ? PALETTE.ghostWhite : PALETTE.spiritCyan;
            ctx.fillRect(wx, wy, 1, 1);
          }
        }

        // Extra cyan/cream slipstream pixels when returning
        if (p.returning && (dustTick + p.id) % 2 === 0) {
          ctx.fillStyle = (dustTick + p.id) % 4 === 0 ? PALETTE.spiritCyan : PALETTE.warmCream;
          const ox = Math.round(-Math.sign(p.vx) * 5);
          const oy = Math.round(-Math.sign(p.vy) * 5);
          ctx.fillRect(sx + ox, sy + oy, 1, 1);
          ctx.fillRect(sx + ox + 1, sy + oy - 1, 1, 1);
        }

        // 4-angle (0/90/180/270 deg) pixel-snapped spinning flip-flop
        const step = Math.floor(Math.abs(p.angle) / (Math.PI / 2)) % 4;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate((step * Math.PI) / 2);
        ctx.drawImage(
          this.atlas.sprites.sandal_proj.frames[0] as unknown as CanvasImageSource,
          -4,
          -4,
        );
        ctx.restore();
      } else if (p.kind === 'ketapel') {
        // Glowing paleLantern stepped beam velocity tail
        const cosA = Math.cos(p.angle);
        const sinA = Math.sin(p.angle);
        for (let step = 7; step >= 1; step -= 1) {
          const tx = Math.round(sx - cosA * step * 1.45);
          const ty = Math.round(sy - sinA * step * 1.45);
          ctx.fillStyle =
            step <= 2
              ? PALETTE.textCrisp
              : step <= 4
                ? PALETTE.paleLantern
                : step <= 6
                  ? PALETTE.lanternGlow
                  : PALETTE.emberOrange;
          const sz = step <= 2 ? 2 : 1;
          ctx.fillRect(tx - Math.floor(sz / 2), ty - Math.floor(sz / 2), sz, sz);
        }
        const frame = Math.floor(this.clock * 18) % 2;
        ctx.drawImage(
          this.atlas.sprites.ketapel_proj.frames[frame] as unknown as CanvasImageSource,
          sx - 3,
          sy - 3,
        );
      } else {
        // Spectral Kuntilanak spirit orb with faint trailing wisp
        const cosA = Math.cos(p.angle);
        const sinA = Math.sin(p.angle);
        ctx.fillStyle = PALETTE.spiritPurple;
        ctx.fillRect(Math.round(sx - cosA * 4), Math.round(sy - sinA * 4), 2, 2);
        ctx.fillStyle = PALETTE.spiritCyan;
        ctx.fillRect(Math.round(sx - cosA * 2), Math.round(sy - sinA * 2), 1, 1);

        const frame = Math.floor(this.clock * 10) % 2;
        ctx.drawImage(
          this.atlas.sprites.spirit_orb.frames[frame] as unknown as CanvasImageSource,
          sx - 4,
          sy - 4,
        );
      }
    }
  }

  private drawBossTelegraphs(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < snapshot.enemies.length; i += 1) {
      const boss = snapshot.enemies[i];
      if (boss.kind !== 'genderuwo' || !boss.bossState) continue;
      const bs = boss.bossState;

      if (bs.phase === 'CHARGE_TELEGRAPH') {
        const blink = Math.floor(this.clock * 16) % 2 === 0;
        const bx = Math.round(boss.x - camX);
        const by = Math.round(boss.y - camY);
        const tx = Math.round(bs.targetX - camX);
        const ty = Math.round(bs.targetY - camY);
        const dx = tx - bx;
        const dy = ty - by;
        const dist = Math.hypot(dx, dy);

        ctx.save();
        if (dist > 1) {
          const halfWidth = 13;
          const nx = (-dy / dist) * halfWidth;
          const ny = (dx / dist) * halfWidth;
          ctx.fillStyle = blink ? 'rgba(230, 57, 70, 0.22)' : 'rgba(255, 209, 102, 0.14)';
          ctx.beginPath();
          ctx.moveTo(bx + nx, by + ny);
          ctx.lineTo(tx + nx, ty + ny);
          ctx.lineTo(tx - nx, ty - ny);
          ctx.lineTo(bx - nx, by - ny);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = blink ? PALETTE.dangerRed : PALETTE.lanternGlow;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(bx + nx, by + ny);
          ctx.lineTo(tx + nx, ty + ny);
          ctx.moveTo(bx - nx, by - ny);
          ctx.lineTo(tx - nx, ty - ny);
          ctx.stroke();
        }

        ctx.strokeStyle = blink ? PALETTE.dangerRed : PALETTE.lanternGlow;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = 'rgba(230, 57, 70, 0.26)';
        ctx.fillRect(tx - 6, ty - 6, 12, 12);
        ctx.restore();
      } else if (bs.phase === 'SLAM_TELEGRAPH') {
        const bx = Math.round(boss.x - camX);
        const by = Math.round(boss.y - camY);
        const progress = Math.min(
          1,
          Math.max(0, 1 - boss.aiTimer / Math.max(0.01, bs.phaseDuration)),
        );
        const innerR = Math.max(4, Math.round(52 * progress));

        drawQuantizedPixelDisc(ctx, bx, by, innerR, 'rgba(230, 57, 70, 0.16)');
        drawPixelCircleOutline(ctx, bx, by, 52, PALETTE.dangerRed, 2);
        drawPixelCircleOutline(ctx, bx, by, innerR, PALETTE.lanternGlow, 1);
      }
    }
  }

  private pushLight(x: number, y: number, radius: number, rgb: string, glowAlpha: number): void {
    const idx = this.activeLights.length;
    if (idx >= MAX_LIGHT_SOURCES) return;
    if (
      x + radius < -6 ||
      x - radius > VIRTUAL_WIDTH + 6 ||
      y + radius < -6 ||
      y - radius > VIRTUAL_HEIGHT + 6
    ) {
      return;
    }
    const slot = this.lightPool[idx];
    slot.x = x;
    slot.y = y;
    slot.radius = radius;
    slot.rgb = rgb;
    slot.glowAlpha = glowAlpha;
    this.activeLights.push(slot);
  }

  private collectLights(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    this.activeLights.length = 0;
    const flicker = Math.floor(this.clock * 5.5) % 2 === 0 ? 2 : 0;

    // 1. Central Pos Ronda Petromaks lantern (r = 86 + flicker)
    this.pushLight(
      POS_RONDA_CENTER.x - camX,
      POS_RONDA_CENTER.y - camY - 2,
      86 + flicker,
      '255, 159, 28',
      0.16,
    );

    // 2. All 8 Village Obor Torches (r = 40 + flicker)
    for (let i = 0; i < this.world.torches.length; i += 1) {
      const ob = this.world.torches[i];
      const f = i % 2 === 0 ? flicker : 2 - flicker;
      this.pushLight(ob.x - camX, ob.y - camY - 7, 40 + f, '255, 159, 28', 0.16);
    }

    // 3. Warm Kampung House Window Lights (r = 28)
    for (let i = 0; i < this.world.windowLights.length; i += 1) {
      const w = this.world.windowLights[i];
      this.pushLight(w.x - camX, w.y - camY, 28, '255, 159, 28', 0.12);
    }

    if (snapshot.status !== 'CHAR_SELECT') {
      const px = snapshot.player.x - camX;
      const py = snapshot.player.y - camY;

      // 4. Player Personal Ronda Lantern (r = 58)
      this.pushLight(px, py, 58, '255, 209, 102', 0.11);

      // 5. Active Aura Garam (r = spec.radius + 10)
      const auraLv = snapshot.player.weapons.aura_garam ?? 0;
      if (auraLv > 0) {
        const spec = WEAPONS.aura_garam.levels[auraLv - 1];
        const pulsing = snapshot.player.auraPulseTimer > 0;
        this.pushLight(px, py, spec.radius + 10, '92, 225, 230', pulsing ? 0.15 : 0.11);
      }

      // 6. Level-Up Golden Sky-Pillar Light Source (r = 64)
      const beam = this.vfx.getLevelUpBeamState();
      if (beam.active) {
        this.pushLight(px, py - 10, 64, '255, 243, 176', 0.22);
      }

      // 7. Ketapel Bolts (r = 16) & Kuntilanak Spirit Orbs (r = 14)
      for (let i = 0; i < snapshot.projectiles.length; i += 1) {
        const pr = snapshot.projectiles[i];
        if (pr.kind === 'ketapel') {
          this.pushLight(pr.x - camX, pr.y - camY, 16, '255, 243, 176', 0.24);
        } else if (pr.kind === 'spirit_orb') {
          this.pushLight(pr.x - camX, pr.y - camY, 14, '92, 225, 230', 0.16);
        }
      }

      // 8. Gold XP Gems & Peti Ronda Chests (r = 18)
      for (let i = 0; i < snapshot.pickups.length; i += 1) {
        const item = snapshot.pickups[i];
        if (item.kind === 'PETI_RONDA') {
          this.pushLight(item.x - camX, item.y - camY, 18, '255, 209, 102', 0.16);
        } else if (item.xpValue >= 25) {
          this.pushLight(item.x - camX, item.y - camY, 16, '255, 209, 102', 0.13);
        }
      }

      // 9. Boss Genderuwo Glowing Red Eyes
      for (let i = 0; i < snapshot.enemies.length; i += 1) {
        const e = snapshot.enemies[i];
        if (e.kind === 'genderuwo') {
          this.pushLight(
            e.x + e.facingX * 2 - camX,
            e.y - 7 - camY,
            18,
            '230, 57, 70',
            0.22,
          );
        }
      }
    }
  }

  private drawVignetteAndEdgePulses(): void {
    const ctx = this.ctx;

    // Subtle dark night edge vignette (keeps arena center crystal clear)
    ctx.fillStyle = 'rgba(7, 9, 20, 0.28)';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, 6);
    ctx.fillRect(0, VIRTUAL_HEIGHT - 6, VIRTUAL_WIDTH, 6);
    ctx.fillRect(0, 6, 6, VIRTUAL_HEIGHT - 12);
    ctx.fillRect(VIRTUAL_WIDTH - 6, 6, 6, VIRTUAL_HEIGHT - 12);

    // Crimson edge pulse when Boss Genderuwo spawns
    if (this.bossSpawnPulseTimer > 0) {
      const pulseAlpha = (0.14 + 0.16 * Math.abs(Math.sin(this.clock * 10))).toFixed(2);
      ctx.fillStyle = `rgba(230, 57, 70, ${pulseAlpha})`;
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, 5);
      ctx.fillRect(0, VIRTUAL_HEIGHT - 5, VIRTUAL_WIDTH, 5);
      ctx.fillRect(0, 5, 5, VIRTUAL_HEIGHT - 10);
      ctx.fillRect(VIRTUAL_WIDTH - 5, 5, 5, VIRTUAL_HEIGHT - 10);
    }

    // Red hurt border flash
    if (this.hurtFlashTimer > 0) {
      ctx.fillStyle = 'rgba(230, 57, 70, 0.45)';
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, 4);
      ctx.fillRect(0, VIRTUAL_HEIGHT - 4, VIRTUAL_WIDTH, 4);
      ctx.fillRect(0, 4, 4, VIRTUAL_HEIGHT - 8);
      ctx.fillRect(VIRTUAL_WIDTH - 4, 4, 4, VIRTUAL_HEIGHT - 8);
    }
  }

  private triggerShake(magnitude: number, duration: number): void {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeDuration = Math.max(this.shakeDuration, this.shakeTimer);
  }
}
