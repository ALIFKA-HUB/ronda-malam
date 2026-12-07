import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  OBOR_POSITIONS,
  PLAYER_SPAWN,
  POS_RONDA_BOX,
  POS_RONDA_CENTER,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  WEAPONS,
} from '../core/config';
import { createMulberry32 } from '../core/rng';
import type {
  EnemyEntity,
  EnemyKind,
  GameEvent,
  GameStateSnapshot,
  GameStatus,
} from '../core/types';
import { getPentunganPositions } from '../core/weaponSystem';
import { PALETTE } from './palette';
import type { SpriteAtlas } from './spriteCompiler';
import { PIXEL_FONT_5X7, type SpriteKey } from './sprites';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface DamagePopup {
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

interface Firefly {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  ampX: number;
  ampY: number;
}

interface DrawableItem {
  sortY: number;
  draw: () => void;
}

const MAX_PARTICLES = 150;
const MAX_POPUPS = 60;
const FIREFLY_COUNT = 18;
const CAMERA_FOLLOW_RATE = 16;

const ENEMY_PARTICLE_COLORS: Record<EnemyKind, readonly string[]> = {
  tuyul: [PALETTE.tuyulPale, PALETTE.ghostWhite, PALETTE.hansipGreen],
  pocong: [PALETTE.ghostWhite, PALETTE.panelBorder, PALETTE.dangerRed],
  kuntilanak: [PALETTE.ghostWhite, PALETTE.hairVoid, PALETTE.spiritCyan],
  pocong_merah: [PALETTE.dangerRed, PALETTE.jamuGold, PALETTE.lanternGlow],
  genderuwo: [PALETTE.hairVoid, PALETTE.dangerRed, PALETTE.lanternGlow, PALETTE.warmCream],
};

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

function drawQuantizedPixelDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
): void {
  const r = Math.round(radius);
  if (r <= 0) return;
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const rSq = r * r;
  const totalRows = r * 2;
  ctx.fillStyle = color;

  let runStart = 0;
  let runHalfW = Math.round(Math.sqrt(Math.max(0, rSq - (0.5 - r) * (0.5 - r))));

  for (let row = 1; row < totalRows; row += 1) {
    const dy = row + 0.5 - r;
    const halfW = Math.round(Math.sqrt(Math.max(0, rSq - dy * dy)));
    if (halfW !== runHalfW) {
      if (runHalfW > 0) {
        ctx.fillRect(ix - runHalfW, iy - r + runStart, runHalfW * 2, row - runStart);
      }
      runStart = row;
      runHalfW = halfW;
    }
  }
  if (runHalfW > 0) {
    ctx.fillRect(ix - runHalfW, iy - r + runStart, runHalfW * 2, totalRows - runStart);
  }
}

function drawPixelCircleOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  dashStep = 1,
): void {
  ctx.fillStyle = color;
  let x = Math.round(radius);
  let y = 0;
  let err = 1 - x;
  let count = 0;
  const rx = Math.round(cx);
  const ry = Math.round(cy);

  while (x >= y) {
    if (dashStep <= 1 || count % dashStep === 0) {
      if (y === 0) {
        if (x === 0) {
          ctx.fillRect(rx, ry, 1, 1);
        } else {
          ctx.fillRect(rx + x, ry, 1, 1);
          ctx.fillRect(rx - x, ry, 1, 1);
          ctx.fillRect(rx, ry + x, 1, 1);
          ctx.fillRect(rx, ry - x, 1, 1);
        }
      } else if (x === y) {
        ctx.fillRect(rx + x, ry + y, 1, 1);
        ctx.fillRect(rx - x, ry + y, 1, 1);
        ctx.fillRect(rx - x, ry - y, 1, 1);
        ctx.fillRect(rx + x, ry - y, 1, 1);
      } else {
        ctx.fillRect(rx + x, ry + y, 1, 1);
        ctx.fillRect(rx + y, ry + x, 1, 1);
        ctx.fillRect(rx - y, ry + x, 1, 1);
        ctx.fillRect(rx - x, ry + y, 1, 1);
        ctx.fillRect(rx - x, ry - y, 1, 1);
        ctx.fillRect(rx - y, ry - x, 1, 1);
        ctx.fillRect(rx + y, ry - x, 1, 1);
        ctx.fillRect(rx + x, ry - y, 1, 1);
      }
    }
    y += 1;
    count += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x + 1);
    }
  }
}

function drawBandedLanternGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  colorRgb = '255, 209, 102',
): void {
  // Concentric quantized pixel discs whose stacked alpha produces crisp 0.04 / 0.08 / 0.14 bands
  const bands: ReadonlyArray<[number, number]> = [
    [1.0, 0.04],
    [0.68, 0.045],
    [0.38, 0.06],
  ];

  for (let i = 0; i < bands.length; i += 1) {
    const r = Math.max(4, Math.round(outerRadius * bands[i][0]));
    drawQuantizedPixelDisc(ctx, cx, cy, r, `rgba(${colorRgb}, ${bands[i][1]})`);
  }
}

function drawPixelBitmapText(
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

export class CanvasRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly atlas: SpriteAtlas;
  private readonly worldCanvas: HTMLCanvasElement;
  private readonly particles: Particle[] = [];
  private readonly popups: DamagePopup[] = [];
  private readonly fireflies: Firefly[] = [];
  private readonly drawQueue: DrawableItem[] = [];

  private particleCursor = 0;
  private popupCursor = 0;
  private clock = 0;
  private camFloatX = PLAYER_SPAWN.x - VIRTUAL_WIDTH / 2;
  private camFloatY = PLAYER_SPAWN.y - VIRTUAL_HEIGHT / 2;
  private camInitialized = false;
  private lastStatus: GameStatus | null = null;
  private lastPlayerX = PLAYER_SPAWN.x;
  private lastPlayerY = PLAYER_SPAWN.y;
  private shakeTimer = 0;
  private shakeDuration = 0.12;
  private shakeMagnitude = 0;
  private hurtFlashTimer = 0;
  private bossSpawnPulseTimer = 0;
  private kentonganShakeTimer = 0;
  private slamRing: { x: number; y: number; timer: number; maxRadius: number } | null = null;
  private vfxRng = createMulberry32(0x16b17);

  constructor(canvas: HTMLCanvasElement, atlas: SpriteAtlas) {
    canvas.width = VIRTUAL_WIDTH;
    canvas.height = VIRTUAL_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D CanvasRenderingContext2D');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
    this.atlas = atlas;

    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        color: PALETTE.textCrisp,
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

    const flyRng = createMulberry32(0x4b554e);
    for (let i = 0; i < FIREFLY_COUNT; i += 1) {
      this.fireflies.push({
        baseX: 80 + flyRng() * (ARENA_WIDTH - 160),
        baseY: 80 + flyRng() * (ARENA_HEIGHT - 160),
        phase: flyRng() * Math.PI * 2,
        speed: 0.7 + flyRng() * 0.9,
        ampX: 16 + flyRng() * 28,
        ampY: 12 + flyRng() * 22,
      });
    }

    this.worldCanvas = this.bakeKampungWorld();
  }

  resetEffects(): void {
    for (let i = 0; i < this.particles.length; i += 1) this.particles[i].active = false;
    for (let i = 0; i < this.popups.length; i += 1) this.popups[i].active = false;
    this.shakeTimer = 0;
    this.shakeDuration = 0.12;
    this.shakeMagnitude = 0;
    this.hurtFlashTimer = 0;
    this.bossSpawnPulseTimer = 0;
    this.kentonganShakeTimer = 0;
    this.slamRing = null;
    this.camInitialized = false;
    this.lastPlayerX = PLAYER_SPAWN.x;
    this.lastPlayerY = PLAYER_SPAWN.y;
  }

  ingestEvents(events: readonly GameEvent[]): void {
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'HIT_ENEMY') {
        const isBig = ev.damage >= 28;
        this.spawnPopup(
          ev.x + (this.vfxRng() - 0.5) * 8,
          ev.y - 10,
          String(ev.damage),
          isBig ? PALETTE.lanternGlow : PALETTE.textCrisp,
          false,
        );
      } else if (ev.type === 'ENEMY_KILLED') {
        const colors = ENEMY_PARTICLE_COLORS[ev.kind];
        const count = ev.kind === 'genderuwo' ? 24 : ev.kind === 'pocong_merah' ? 14 : 6;
        for (let p = 0; p < count; p += 1) {
          const angle = this.vfxRng() * Math.PI * 2;
          const speed = 22 + this.vfxRng() * (ev.kind === 'genderuwo' ? 75 : 42);
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            0.28 + this.vfxRng() * 0.25,
            ev.kind === 'genderuwo' ? 3 : 2,
            colors[p % colors.length],
          );
        }
        if (ev.kind === 'pocong_merah' || ev.kind === 'genderuwo') {
          this.triggerShake(2, 0.16);
        }
      } else if (ev.type === 'PLAYER_HURT') {
        this.triggerShake(2, 0.12);
        this.hurtFlashTimer = 0.14;
        this.spawnPopup(
          this.lastPlayerX,
          this.lastPlayerY - 12,
          `-${ev.damage}`,
          PALETTE.dangerRed,
          true,
        );
      } else if (ev.type === 'BOSS_SPAWN') {
        this.kentonganShakeTimer = 0.9;
        this.bossSpawnPulseTimer = 1.6;
        this.triggerShake(2, 0.25);
      } else if (ev.type === 'BOSS_SLAM') {
        this.triggerShake(3, 0.2);
        this.slamRing = { x: ev.x, y: ev.y, timer: 0.24, maxRadius: ev.radius };
        for (let p = 0; p < 16; p += 1) {
          const angle = (p / 16) * Math.PI * 2;
          this.spawnParticle(
            ev.x + Math.cos(angle) * 14,
            ev.y + Math.sin(angle) * 14,
            Math.cos(angle) * 65,
            Math.sin(angle) * 65,
            0.35,
            2,
            p % 2 === 0 ? PALETTE.dangerRed : PALETTE.warmCream,
          );
        }
      } else if (ev.type === 'PICKUP_CHEST') {
        this.spawnPopup(ev.x, ev.y - 12, `+${ev.heal}`, PALETTE.hansipGreen, false);
        for (let p = 0; p < 14; p += 1) {
          const angle = (p / 14) * Math.PI * 2;
          this.spawnParticle(
            ev.x,
            ev.y,
            Math.cos(angle) * 48,
            Math.sin(angle) * 48,
            0.4,
            2,
            p % 2 === 0 ? PALETTE.lanternGlow : PALETTE.textCrisp,
          );
        }
      } else if (ev.type === 'LEVEL_UP') {
        for (let p = 0; p < 12; p += 1) {
          const angle = (p / 12) * Math.PI * 2;
          this.spawnParticle(
            this.lastPlayerX,
            this.lastPlayerY,
            Math.cos(angle) * 34,
            Math.sin(angle) * 34,
            0.38,
            2,
            p % 2 === 0 ? PALETTE.lanternGlow : PALETTE.warmCream,
          );
        }
      }
    }
  }

  render(snapshot: GameStateSnapshot, dt: number): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const safeDt = Math.max(0, dt);
    this.clock += safeDt;
    this.lastPlayerX = snapshot.player.x;
    this.lastPlayerY = snapshot.player.y;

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
    if (this.slamRing) {
      this.slamRing.timer -= safeDt;
      if (this.slamRing.timer <= 0) this.slamRing = null;
    }

    // Update particles & popups when active or during title backdrop
    if (snapshot.status === 'PLAYING' || snapshot.status === 'CHAR_SELECT') {
      this.updateVfxPools(safeDt, snapshot.player.x, snapshot.player.y);
    }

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

    // Additive decaying trauma shake offset (applied on top of follow, never written into follow state)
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

    // 1. Single-blit pre-baked Nusantara Night Kampung world slice
    ctx.drawImage(
      this.worldCanvas,
      camX,
      camY,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
      0,
      0,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
    );

    // 2. Ground-plane Aura Garam & Boss Telegraphs (underneath sprites)
    if (snapshot.status !== 'CHAR_SELECT') {
      this.drawAuraGaram(snapshot, camX, camY);
      this.drawBossTelegraphs(snapshot, camX, camY);
    }

    // 3. Y-Sorted Entities, Pos Ronda Landmark, 4 Obor Torches, Pickups, Enemies & Player
    this.drawQueue.length = 0;

    // Central Pos Ronda landmark
    this.drawQueue.push({
      sortY: POS_RONDA_BOX.maxY,
      draw: () => this.drawPosRonda(camX, camY),
    });

    // 4 Village Bamboo Obor Torches
    const torchFrame = Math.floor(this.clock * 6) % 2;
    const torchSprite = this.atlas.sprites.obor_torch.frames[torchFrame];
    for (let i = 0; i < OBOR_POSITIONS.length; i += 1) {
      const ob = OBOR_POSITIONS[i];
      if (ob.x < camX - 16 || ob.x > camX + VIRTUAL_WIDTH + 16) continue;
      if (ob.y < camY - 16 || ob.y > camY + VIRTUAL_HEIGHT + 16) continue;
      this.drawQueue.push({
        sortY: ob.y,
        draw: () => {
          const sx = Math.round(ob.x - camX);
          const sy = Math.round(ob.y - camY);
          drawPixelOvalShadow(ctx, sx, sy, 3, 1);
          ctx.drawImage(torchSprite as unknown as CanvasImageSource, sx - 4, sy - 11);
        },
      });
    }

    // Pickups (XP Gems & Peti Ronda)
    for (let i = 0; i < snapshot.pickups.length; i += 1) {
      const item = snapshot.pickups[i];
      const sx = Math.round(item.x - camX);
      const sy = Math.round(item.y - camY);
      if (sx < -16 || sx > VIRTUAL_WIDTH + 16 || sy < -16 || sy > VIRTUAL_HEIGHT + 16) continue;

      this.drawQueue.push({
        sortY: item.y,
        draw: () => {
          if (item.kind === 'PETI_RONDA') {
            const frameIdx = Math.floor(this.clock * 4) % 2;
            const sprite = this.atlas.sprites.peti_ronda.frames[frameIdx];
            drawPixelOvalShadow(ctx, sx, sy + 4, 6, 2);
            ctx.drawImage(sprite as unknown as CanvasImageSource, sx - 7, sy - 6);
          } else {
            const key: SpriteKey =
              item.xpValue >= 25 ? 'gem_gold' : item.xpValue >= 5 ? 'gem_blue' : 'gem_green';
            const glint = Math.floor(this.clock * 5 + item.id) % 4 === 0 ? 1 : 0;
            const bob = Math.round(Math.sin(this.clock * 5 + item.id) * 1);
            drawPixelOvalShadow(ctx, sx, sy + 3, 3, 1);
            ctx.drawImage(
              this.atlas.sprites[key].frames[glint] as unknown as CanvasImageSource,
              sx - 4,
              sy - 4 + bob,
            );
          }
        },
      });
    }

    // Enemies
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

    // Player (visible during gameplay / pause / end states)
    if (snapshot.status !== 'CHAR_SELECT') {
      const p = snapshot.player;
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - camY);
      this.drawQueue.push({
        sortY: p.y + 6,
        draw: () => {
          const blinkHide = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 24) % 2 === 0;
          drawPixelOvalShadow(ctx, sx, sy + 6, 5, 2);
          if (blinkHide) return;
          const compiled = this.atlas.sprites[p.characterId];
          const frameIdx = p.isMoving ? Math.floor(p.animTimer * 8) % 2 : 0;
          const bob = !p.isMoving && Math.floor(p.animTimer * 2.5) % 2 === 1 ? -1 : 0;
          const img = p.facingX < 0 ? compiled.flipped[frameIdx] : compiled.frames[frameIdx];
          ctx.drawImage(img as unknown as CanvasImageSource, sx - 8, sy - 8 + bob);
        },
      });
    }

    this.drawQueue.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < this.drawQueue.length; i += 1) {
      this.drawQueue[i].draw();
    }

    // 4. Active Weapon Orbiters & Projectiles
    if (snapshot.status !== 'CHAR_SELECT') {
      this.drawPentunganOrbiters(snapshot, camX, camY);
      this.drawProjectiles(snapshot, camX, camY);
    }

    // 5. Pixel Burst Particles & Boss Slam Shockwave
    this.drawParticles(camX, camY);
    if (this.slamRing) {
      const progress = 1 - this.slamRing.timer / 0.24;
      const r = Math.max(6, Math.round(this.slamRing.maxRadius * progress));
      drawPixelCircleOutline(
        ctx,
        this.slamRing.x - camX,
        this.slamRing.y - camY,
        r,
        PALETTE.textCrisp,
      );
      drawPixelCircleOutline(
        ctx,
        this.slamRing.x - camX,
        this.slamRing.y - camY,
        Math.max(2, r - 2),
        PALETTE.dangerRed,
      );
    }

    // 6. Tropical Night Atmosphere (Kunang-Kunang Fireflies & Wave 3+ Spectral Mist)
    this.drawAtmosphere(snapshot, camX, camY);

    // 7. Quantized 3-Band Pixel Lantern Lighting & Corner Night Vignette
    this.drawLightingAndVignette(snapshot, camX, camY);

    // 8. 5x7 Pixel Bitmap Damage Popups (always sharp above lighting)
    this.drawPopups(camX, camY);
  }

  private bakeKampungWorld(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = ARENA_WIDTH;
    canvas.height = ARENA_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.imageSmoothingEnabled = false;

    const rng = createMulberry32(0x524f4e44);

    // Base Deep Grass fill
    ctx.fillStyle = PALETTE.deepGrass;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // 4 deterministic 16x16 grass variants (tufts, clovers, fallen leaves, subtle stone chips)
    for (let ty = 0; ty < ARENA_HEIGHT; ty += 16) {
      for (let tx = 0; tx < ARENA_WIDTH; tx += 16) {
        const variant = Math.floor(rng() * 4);
        if (variant === 0) {
          ctx.fillStyle = PALETTE.grassAccent;
          ctx.fillRect(tx + 3, ty + 5, 2, 1);
          ctx.fillRect(tx + 4, ty + 4, 1, 2);
          ctx.fillRect(tx + 11, ty + 12, 2, 1);
        } else if (variant === 1) {
          ctx.fillStyle = PALETTE.grassAccent;
          ctx.fillRect(tx + 7, ty + 3, 1, 3);
          ctx.fillRect(tx + 9, ty + 4, 1, 2);
          ctx.fillRect(tx + 2, ty + 11, 2, 2);
        } else if (variant === 2) {
          ctx.fillStyle = PALETTE.grassAccent;
          ctx.fillRect(tx + 5, ty + 9, 3, 1);
          if (rng() < 0.22) {
            ctx.fillStyle = PALETTE.woodBamboo;
            ctx.fillRect(tx + 10, ty + 6, 2, 1);
          }
        } else if (rng() < 0.16) {
          ctx.fillStyle = PALETTE.midnightInk;
          ctx.fillRect(tx + 6, ty + 8, 2, 1);
        }

        // Subtle warm stone chips along grass margins near the crossroads
        const nearHorizPath = Math.abs(ty - POS_RONDA_CENTER.y) < 38;
        const nearVertPath = Math.abs(tx - POS_RONDA_CENTER.x) < 40;
        if ((nearHorizPath || nearVertPath) && rng() < 0.14) {
          ctx.fillStyle = PALETTE.warmCream;
          ctx.fillRect(tx + 8, ty + 7, 1, 1);
        }
      }
    }

    // Crossroads village dirt paths (horizontal & vertical through Pos Ronda)
    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(24, POS_RONDA_CENTER.y - 22, ARENA_WIDTH - 48, 44);
    ctx.fillRect(POS_RONDA_CENTER.x - 24, 24, 48, ARENA_HEIGHT - 48);

    // Dithered grass borders along crossroads edges for organic pixel transitions
    ctx.fillStyle = PALETTE.deepGrass;
    for (let x = 24; x < ARENA_WIDTH - 24; x += 4) {
      if (Math.abs(x - POS_RONDA_CENTER.x) > 80) {
        ctx.fillRect(x, POS_RONDA_CENTER.y - 22, 2, 2);
        ctx.fillRect(x + 2, POS_RONDA_CENTER.y + 20, 2, 2);
      }
    }
    for (let y = 24; y < ARENA_HEIGHT - 24; y += 4) {
      if (Math.abs(y - POS_RONDA_CENTER.y) > 80) {
        ctx.fillRect(POS_RONDA_CENTER.x - 24, y, 2, 2);
        ctx.fillRect(POS_RONDA_CENTER.x + 22, y + 2, 2, 2);
      }
    }

    // Beaten-earth circular plaza around Pos Ronda (radius 84px)
    const plazaR = 84;
    const innerRSq = (plazaR - 6) * (plazaR - 6);
    const outerRSq = plazaR * plazaR;
    ctx.fillStyle = PALETTE.dirtPath;
    for (let py = -plazaR; py <= plazaR; py += 2) {
      for (let px = -plazaR; px <= plazaR; px += 2) {
        const dSq = px * px + py * py;
        if (dSq <= innerRSq || (dSq <= outerRSq && ((px + py) & 2) === 0)) {
          ctx.fillRect(POS_RONDA_CENTER.x + px, POS_RONDA_CENTER.y + py, 2, 2);
        }
      }
    }

    // Dithered path pebbles & warm dirt flecks
    for (let i = 0; i < 420; i += 1) {
      const horiz = rng() < 0.5;
      const sx = horiz
        ? 30 + Math.floor(rng() * (ARENA_WIDTH - 60))
        : POS_RONDA_CENTER.x - 22 + Math.floor(rng() * 44);
      const sy = horiz
        ? POS_RONDA_CENTER.y - 20 + Math.floor(rng() * 40)
        : 30 + Math.floor(rng() * (ARENA_HEIGHT - 60));
      ctx.fillStyle = rng() < 0.65 ? PALETTE.midnightInk : PALETTE.woodBamboo;
      ctx.fillRect(sx, sy, 2, 1);
    }

    // Stepping stones around Pos Ronda entrance
    const stones: ReadonlyArray<[number, number]> = [
      [794, 632],
      [804, 636],
      [790, 646],
      [808, 650],
    ];
    for (const [sx, sy] of stones) {
      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(sx - 1, sy - 1, 8, 5);
      ctx.fillStyle = PALETTE.woodBamboo;
      ctx.fillRect(sx, sy, 6, 3);
      ctx.fillStyle = PALETTE.warmCream;
      ctx.fillRect(sx + 1, sy, 2, 1);
    }

    // Perimeter dark tropical banyan/banana canopy silhouette framing the village
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(0, 0, ARENA_WIDTH, 14);
    ctx.fillRect(0, ARENA_HEIGHT - 14, ARENA_WIDTH, 14);
    ctx.fillRect(0, 0, 14, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - 14, 0, 14, ARENA_HEIGHT);

    // Layered dark tropical foliage clusters along outer edges
    for (let x = 0; x < ARENA_WIDTH; x += 24) {
      const hTop = 10 + Math.floor(rng() * 6);
      const hBot = 10 + Math.floor(rng() * 6);
      ctx.fillStyle = PALETTE.deepGrass;
      ctx.fillRect(x + 2, 0, 18, hTop - 2);
      ctx.fillRect(x + 4, ARENA_HEIGHT - hBot + 2, 16, hBot - 2);
      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(x + 6, 0, 10, Math.max(4, hTop - 6));
      ctx.fillRect(x + 8, ARENA_HEIGHT - Math.max(4, hBot - 6), 10, Math.max(4, hBot - 6));
    }
    for (let y = 0; y < ARENA_HEIGHT; y += 24) {
      const wLeft = 10 + Math.floor(rng() * 6);
      const wRight = 10 + Math.floor(rng() * 6);
      ctx.fillStyle = PALETTE.deepGrass;
      ctx.fillRect(0, y + 2, wLeft - 2, 18);
      ctx.fillRect(ARENA_WIDTH - wRight + 2, y + 4, wRight - 2, 16);
      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(0, y + 6, Math.max(4, wLeft - 6), 10);
      ctx.fillRect(ARENA_WIDTH - Math.max(4, wRight - 6), y + 8, Math.max(4, wRight - 6), 10);
    }

    // Top & bottom woven pagar bambu silang along [12, 1588] x [12, 1188]
    for (let x = 12; x < ARENA_WIDTH - 12; x += 16) {
      for (const y of [10, ARENA_HEIGHT - 16]) {
        ctx.fillStyle = PALETTE.midnightInk;
        ctx.fillRect(x, y, 16, 7);
        ctx.fillStyle = PALETTE.woodBamboo;
        ctx.fillRect(x, y + 1, 16, 2);
        ctx.fillRect(x, y + 4, 16, 2);
        ctx.fillRect(x + 2, y, 3, 7);
        ctx.fillRect(x + 10, y + 1, 2, 5);
        ctx.fillStyle = PALETTE.warmCream;
        ctx.fillRect(x + 3, y + 1, 1, 1);
      }
    }

    // Left & right woven pagar bambu silang rails
    for (let y = 12; y < ARENA_HEIGHT - 12; y += 16) {
      for (const x of [10, ARENA_WIDTH - 16]) {
        ctx.fillStyle = PALETTE.midnightInk;
        ctx.fillRect(x, y, 7, 16);
        ctx.fillStyle = PALETTE.woodBamboo;
        ctx.fillRect(x + 1, y, 2, 16);
        ctx.fillRect(x + 4, y, 2, 16);
        ctx.fillRect(x, y + 3, 7, 3);
        ctx.fillRect(x + 1, y + 10, 5, 2);
        ctx.fillStyle = PALETTE.warmCream;
        ctx.fillRect(x + 1, y + 4, 1, 1);
      }
    }

    return canvas;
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
    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(x + 8, y + 14, 1, 12);
    ctx.fillRect(x + w - 9, y + 14, 1, 12);

    // Raised wooden balai/dipan floor
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 2, y + 22, w - 4, 18);
    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(x + 4, y + 24, w - 8, 14);
    ctx.fillStyle = PALETTE.woodBamboo;
    for (let px = x + 4; px < x + w - 4; px += 4) {
      ctx.fillRect(px, y + 24, 3, 12);
    }

    // Front 2 corner bamboo pillars
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 3, y + 12, 4, 27);
    ctx.fillRect(x + w - 7, y + 12, 4, 27);
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(x + 4, y + 13, 2, 25);
    ctx.fillRect(x + w - 6, y + 13, 2, 25);

    // Hanging Kentongan Bambu (shakes horizontally for 0.9s on BOSS_SPAWN)
    const kentShake =
      this.kentonganShakeTimer > 0 ? Math.round(Math.sin(this.clock * 55) * 2) : 0;
    const kx = x + w - 12 + kentShake;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(kx, y + 15, 5, 11);
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(kx + 1, y + 16, 3, 9);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(kx + 2, y + 18, 1, 5);

    // Hanging glowing Petromaks lantern under roof
    const lx = x + Math.floor(w / 2) - 2;
    const ly = y + 16;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(lx, ly, 5, 6);
    ctx.fillStyle = PALETTE.lanternGlow;
    ctx.fillRect(lx + 1, ly + 1, 3, 4);
    ctx.fillStyle = PALETTE.textCrisp;
    ctx.fillRect(lx + 2, ly + 2, 1, 2);

    // Pitched Joglo wooden shingle roof
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x - 2, y + 6, w + 4, 11);
    ctx.fillRect(x + 4, y + 2, w - 8, 6);
    ctx.fillRect(x + 12, y - 1, w - 24, 4);

    ctx.fillStyle = PALETTE.dirtPath;
    ctx.fillRect(x, y + 7, w, 8);
    ctx.fillRect(x + 6, y + 3, w - 12, 5);
    ctx.fillStyle = PALETTE.woodBamboo;
    for (let rx = x + 2; rx < x + w - 2; rx += 6) {
      ctx.fillRect(rx, y + 8, 4, 6);
    }
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(x + 14, y, w - 28, 2);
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
    drawQuantizedPixelDisc(
      ctx,
      px,
      py,
      r,
      pulsing ? 'rgba(92, 225, 230, 0.22)' : 'rgba(92, 225, 230, 0.09)',
    );

    drawPixelCircleOutline(
      ctx,
      px,
      py,
      r,
      pulsing ? PALETTE.ghostWhite : PALETTE.spiritCyan,
      pulsing ? 1 : 2,
    );
    drawPixelCircleOutline(ctx, px, py, Math.max(8, r - 4), 'rgba(92, 225, 230, 0.45)', 3);

    // 8 Orbiting pixel salt/herb grains
    ctx.fillStyle = PALETTE.ghostWhite;
    for (let i = 0; i < 8; i += 1) {
      const ang = this.clock * 1.9 + (i * Math.PI * 2) / 8;
      const gx = Math.round(px + Math.cos(ang) * (r - 2));
      const gy = Math.round(py + Math.sin(ang) * (r - 2));
      ctx.fillRect(gx, gy, i % 2 === 0 ? 2 : 1, 1);
    }
  }

  private drawPentunganOrbiters(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const positions = getPentunganPositions(snapshot.player);
    if (positions.length === 0) return;

    const ctx = this.ctx;
    const club = this.atlas.sprites.pentungan_club.frames[0];
    const spec = WEAPONS.pentungan.levels[(snapshot.player.weapons.pentungan ?? 1) - 1];

    for (let i = 0; i < positions.length; i += 1) {
      const pos = positions[i];
      // 3-dot golden motion afterimage trail
      for (let t = 1; t <= 3; t += 1) {
        const trailAngle = pos.angle - t * 0.22;
        const tx = Math.round(snapshot.player.x + Math.cos(trailAngle) * spec.radius - camX);
        const ty = Math.round(snapshot.player.y + Math.sin(trailAngle) * spec.radius - camY);
        ctx.fillStyle = `rgba(255, 209, 102, ${0.42 - t * 0.1})`;
        const dotSize = 3 - Math.floor(t / 2);
        ctx.fillRect(tx - 1, ty - 1, dotSize, dotSize);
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
        // Subtle cyan/cream pixel dust puff behind returning boomerang sandal
        if (p.returning && (dustTick + p.id) % 3 === 0) {
          ctx.fillStyle = (dustTick + p.id) % 2 === 0 ? PALETTE.spiritCyan : PALETTE.warmCream;
          const ox = Math.round(-Math.sign(p.vx) * 4);
          const oy = Math.round(-Math.sign(p.vy) * 4);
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
        // Crisp 4px pixel-stepped beam velocity streak tail
        const cosA = Math.cos(p.angle);
        const sinA = Math.sin(p.angle);
        for (let step = 4; step >= 1; step -= 1) {
          const tx = Math.round(sx - cosA * step * 1.4);
          const ty = Math.round(sy - sinA * step * 1.4);
          ctx.fillStyle = step <= 2 ? PALETTE.textCrisp : PALETTE.lanternGlow;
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
        // 26px wide translucent danger corridor along boss charge path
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

          // Blinking dashed outer rails of the 26px corridor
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

        // Center dashed charge line & impact marker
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
        const progress = Math.min(1, Math.max(0, 1 - boss.aiTimer / Math.max(0.01, bs.phaseDuration)));
        const innerR = Math.max(4, Math.round(52 * progress));

        drawQuantizedPixelDisc(ctx, bx, by, innerR, 'rgba(230, 57, 70, 0.16)');

        drawPixelCircleOutline(ctx, bx, by, 52, PALETTE.dangerRed, 2);
        drawPixelCircleOutline(ctx, bx, by, innerR, PALETTE.lanternGlow, 1);
      }
    }
  }

  private drawAtmosphere(snapshot: GameStateSnapshot, camX: number, camY: number): void {
    const ctx = this.ctx;

    // 18 drifting Nusantara Kunang-Kunang fireflies
    for (let i = 0; i < this.fireflies.length; i += 1) {
      const f = this.fireflies[i];
      const wx = f.baseX + Math.sin(this.clock * f.speed + f.phase) * f.ampX;
      const wy = f.baseY + Math.cos(this.clock * f.speed * 0.8 + f.phase) * f.ampY;
      const sx = Math.round(wx - camX);
      const sy = Math.round(wy - camY);
      if (sx < 0 || sx >= VIRTUAL_WIDTH || sy < 0 || sy >= VIRTUAL_HEIGHT) continue;

      const glow = Math.sin(this.clock * 4 + f.phase);
      if (glow > -0.2) {
        ctx.fillStyle = glow > 0.5 ? PALETTE.lanternGlow : PALETTE.hansipGreen;
        ctx.fillRect(sx, sy, glow > 0.65 ? 2 : 1, 1);
      }
    }

    // Wave 3+ (Angin Malam Jumat) subtle spectral night mist bands
    if (snapshot.wave.currentPhaseIndex >= 2) {
      ctx.fillStyle =
        snapshot.wave.currentPhaseIndex >= 4
          ? 'rgba(230, 57, 70, 0.05)'
          : 'rgba(92, 225, 230, 0.05)';
      for (let b = 0; b < 3; b += 1) {
        const y = 26 + b * 54;
        const offset = Math.round((this.clock * (12 + b * 4)) % VIRTUAL_WIDTH);
        ctx.fillRect(-offset, y, VIRTUAL_WIDTH, 10);
        ctx.fillRect(VIRTUAL_WIDTH - offset, y, VIRTUAL_WIDTH, 10);
      }
    }
  }

  private drawLightingAndVignette(
    snapshot: GameStateSnapshot,
    camX: number,
    camY: number,
  ): void {
    const ctx = this.ctx;
    const flicker = Math.floor(this.clock * 5.5) % 2 === 0 ? 2 : 0;

    // Warm Pos Ronda lantern glow (3-band quantized)
    drawBandedLanternGlow(
      ctx,
      POS_RONDA_CENTER.x - camX,
      POS_RONDA_CENTER.y - camY,
      78 + flicker,
    );

    // 4 Village obor torch glows
    for (let i = 0; i < OBOR_POSITIONS.length; i += 1) {
      const ob = OBOR_POSITIONS[i];
      const sx = ob.x - camX;
      const sy = ob.y - camY - 6;
      if (sx < -40 || sx > VIRTUAL_WIDTH + 40 || sy < -40 || sy > VIRTUAL_HEIGHT + 40) continue;
      drawBandedLanternGlow(ctx, sx, sy, 34 + (i % 2 === 0 ? flicker : 2 - flicker));
    }

    // Player personal ronda lantern glow
    if (snapshot.status !== 'CHAR_SELECT') {
      drawBandedLanternGlow(ctx, snapshot.player.x - camX, snapshot.player.y - camY, 48);
    }

    // Crisp dark night edge vignette (keeps center crystal clear)
    ctx.fillStyle = 'rgba(13, 16, 33, 0.35)';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, 8);
    ctx.fillRect(0, VIRTUAL_HEIGHT - 8, VIRTUAL_WIDTH, 8);
    ctx.fillRect(0, 8, 8, VIRTUAL_HEIGHT - 16);
    ctx.fillRect(VIRTUAL_WIDTH - 8, 8, 8, VIRTUAL_HEIGHT - 16);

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

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string,
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.size = size;
    slot.color = color;
  }

  private spawnPopup(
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
    slot.vy = -24;
    slot.life = 0.45;
    slot.maxLife = 0.45;
    slot.text = text;
    slot.color = color;
    slot.attachToPlayer = attachToPlayer;
  }

  private triggerShake(magnitude: number, duration: number): void {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeDuration = Math.max(this.shakeDuration, this.shakeTimer);
  }

  private updateVfxPools(dt: number, playerX: number, playerY: number): void {
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.max(0, 1 - 4 * dt);
      pt.vy *= Math.max(0, 1 - 4 * dt);
    }

    for (let i = 0; i < this.popups.length; i += 1) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      if (pop.attachToPlayer) {
        pop.x = playerX;
        pop.y = playerY - 12;
        pop.attachToPlayer = false;
      }
      pop.life -= dt;
      if (pop.life <= 0) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
    }
  }

  private drawParticles(camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < this.particles.length; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      const sx = Math.round(pt.x - camX);
      const sy = Math.round(pt.y - camY);
      if (sx < -4 || sx > VIRTUAL_WIDTH + 4 || sy < -4 || sy > VIRTUAL_HEIGHT + 4) continue;
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx, sy, pt.size, pt.size);
    }
  }

  private drawPopups(camX: number, camY: number): void {
    const ctx = this.ctx;
    for (let i = 0; i < this.popups.length; i += 1) {
      const pop = this.popups[i];
      if (!pop.active) continue;
      const sx = Math.round(pop.x - camX);
      const sy = Math.round(pop.y - camY);
      if (sx < -20 || sx > VIRTUAL_WIDTH + 20 || sy < -10 || sy > VIRTUAL_HEIGHT + 10) continue;
      ctx.globalAlpha = Math.min(1, pop.life / 0.18);
      drawPixelBitmapText(ctx, pop.text, sx, sy, pop.color);
      ctx.globalAlpha = 1;
    }
  }
}
