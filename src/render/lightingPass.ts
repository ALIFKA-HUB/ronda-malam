import { VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../core/config';
import {
  defaultCanvasFactory,
  type CanvasFactory,
  type CanvasSurface,
} from './spriteCompiler';

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  rgb: string;
  glowAlpha?: number;
}

export const WAVE_DARKNESS_ALPHA: readonly number[] = [0.34, 0.39, 0.43, 0.48, 0.50];

export const MAX_LIGHTNING_ALPHA = 0.28;

const MIN_DARKNESS_ALPHA = 0.34;
const MAX_DARKNESS_ALPHA = 0.50;
const BOSS_RUMBLE_INTERVAL_SEC = 18;
const BOSS_RUMBLE_ALPHA = 0.16;
const BOSS_RUMBLE_DURATION_SEC = 0.07;

export function getWaveDarknessAlpha(phaseIndex: number): number {
  if (!Number.isFinite(phaseIndex)) {
    return MIN_DARKNESS_ALPHA;
  }
  const idx = Math.max(0, Math.min(WAVE_DARKNESS_ALPHA.length - 1, Math.floor(phaseIndex)));
  const alpha = WAVE_DARKNESS_ALPHA[idx];
  return Math.max(MIN_DARKNESS_ALPHA, Math.min(MAX_DARKNESS_ALPHA, alpha));
}

export function drawQuantizedPixelDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
): void {
  if (!Number.isFinite(radius)) return;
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

export function drawPixelCircleOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  dashStep = 1,
): void {
  if (!Number.isFinite(radius)) return;
  let x = Math.round(radius);
  if (x < 0) return;

  ctx.fillStyle = color;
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

function setCompositeOp(
  ctx: CanvasRenderingContext2D,
  op: GlobalCompositeOperation,
): boolean {
  try {
    if (typeof ctx.globalCompositeOperation === 'string') {
      ctx.globalCompositeOperation = op;
      return true;
    }
  } catch {
    // Guard against minimal headless mock contexts without writable globalCompositeOperation
  }
  return false;
}

export class LightingPass {
  private readonly lightmapCanvas: CanvasSurface;
  private readonly lightmapCtx: CanvasRenderingContext2D | null;
  private lightningPeakAlpha = 0;
  private lightningTimer = 0;
  private lightningDuration = 0.09;
  private bossRumbleTimer = BOSS_RUMBLE_INTERVAL_SEC;

  constructor(factory: CanvasFactory = defaultCanvasFactory) {
    this.lightmapCanvas = factory(VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    this.lightmapCtx = this.lightmapCanvas.getContext('2d');
    if (this.lightmapCtx) {
      this.lightmapCtx.imageSmoothingEnabled = false;
    }
  }

  triggerLightning(alpha = MAX_LIGHTNING_ALPHA, durationSec = 0.09): void {
    const safeAlpha = Number.isFinite(alpha)
      ? Math.max(0, Math.min(MAX_LIGHTNING_ALPHA, alpha))
      : MAX_LIGHTNING_ALPHA;
    if (safeAlpha <= 0) return;

    const safeDuration = Number.isFinite(durationSec) ? Math.max(0.01, durationSec) : 0.09;
    const current = this.getLightningAlpha();
    this.lightningPeakAlpha = Math.min(MAX_LIGHTNING_ALPHA, Math.max(current, safeAlpha));
    this.lightningDuration = safeDuration;
    this.lightningTimer = safeDuration;
  }

  reset(): void {
    this.lightningPeakAlpha = 0;
    this.lightningTimer = 0;
    this.lightningDuration = 0.09;
    this.bossRumbleTimer = BOSS_RUMBLE_INTERVAL_SEC;
  }

  getLightningAlpha(): number {
    if (this.lightningTimer <= 0 || this.lightningDuration <= 0 || this.lightningPeakAlpha <= 0) {
      return 0;
    }
    const progress = Math.max(0, Math.min(1, this.lightningTimer / this.lightningDuration));
    return Math.min(MAX_LIGHTNING_ALPHA, this.lightningPeakAlpha * progress);
  }

  update(dt: number, bossActive: boolean): void {
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;

    if (this.lightningTimer > 0) {
      this.lightningTimer = Math.max(0, this.lightningTimer - safeDt);
      if (this.lightningTimer === 0) {
        this.lightningPeakAlpha = 0;
      }
    }

    if (bossActive) {
      this.bossRumbleTimer -= safeDt;
      if (this.bossRumbleTimer <= 1e-6) {
        this.bossRumbleTimer = BOSS_RUMBLE_INTERVAL_SEC;
        this.triggerLightning(BOSS_RUMBLE_ALPHA, BOSS_RUMBLE_DURATION_SEC);
      }
    } else {
      this.bossRumbleTimer = BOSS_RUMBLE_INTERVAL_SEC;
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    phaseIndex: number,
    lights: readonly LightSource[],
  ): void {
    // Pass 1: Offscreen 320x180 night darkness cutout (destination-out 2-tier quantized pixel discs)
    const lmCtx = this.lightmapCtx;
    if (lmCtx) {
      lmCtx.imageSmoothingEnabled = false;
      lmCtx.clearRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

      const darknessAlpha = getWaveDarknessAlpha(phaseIndex);
      lmCtx.fillStyle = `rgba(7, 9, 20, ${darknessAlpha})`;
      lmCtx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

      setCompositeOp(lmCtx, 'destination-out');

      for (let i = 0; i < lights.length; i += 1) {
        const light = lights[i];
        const r = Math.round(light.radius);
        if (r <= 0) continue;
        if (
          light.x + r < -4 ||
          light.x - r > VIRTUAL_WIDTH + 4 ||
          light.y + r < -4 ||
          light.y - r > VIRTUAL_HEIGHT + 4
        ) {
          continue;
        }

        drawQuantizedPixelDisc(lmCtx, light.x, light.y, r, 'rgba(0, 0, 0, 0.45)');
        const innerR = Math.max(1, Math.round(r * 0.62));
        drawQuantizedPixelDisc(lmCtx, light.x, light.y, innerR, 'rgba(0, 0, 0, 0.92)');
      }

      setCompositeOp(lmCtx, 'source-over');

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.lightmapCanvas as unknown as CanvasImageSource, 0, 0);
    }

    // Pass 2: Additive warm & spectral glow (concentric quantized pixel discs with distinct per-band alphas)
    setCompositeOp(ctx, 'lighter');

    for (let i = 0; i < lights.length; i += 1) {
      const light = lights[i];
      const glow = light.glowAlpha;
      if (glow === undefined || !Number.isFinite(glow) || glow <= 0) continue;

      const r = Math.round(light.radius);
      if (r <= 0) continue;
      if (
        light.x + r < -4 ||
        light.x - r > VIRTUAL_WIDTH + 4 ||
        light.y + r < -4 ||
        light.y - r > VIRTUAL_HEIGHT + 4
      ) {
        continue;
      }

      const clampedGlow = Math.min(0.45, glow);
      const outerR = Math.max(3, Math.round(r * 0.8));
      const innerR = Math.max(2, Math.round(r * 0.42));
      const outerAlpha = Number((clampedGlow * 0.42).toFixed(4));
      const innerAlpha = Number(clampedGlow.toFixed(4));

      if (outerAlpha > 0 && outerAlpha !== innerAlpha) {
        drawQuantizedPixelDisc(
          ctx,
          light.x,
          light.y,
          outerR,
          `rgba(${light.rgb}, ${outerAlpha})`,
        );
      }
      if (innerAlpha > 0) {
        drawQuantizedPixelDisc(
          ctx,
          light.x,
          light.y,
          innerR,
          `rgba(${light.rgb}, ${innerAlpha})`,
        );
      }
    }

    setCompositeOp(ctx, 'source-over');

    // Pass 3: Subtle Boss lightning flash (hard-capped <= MAX_LIGHTNING_ALPHA)
    const lightningAlpha = this.getLightningAlpha();
    if (lightningAlpha > 0) {
      const clampedFlash = Number(Math.min(MAX_LIGHTNING_ALPHA, lightningAlpha).toFixed(4));
      ctx.fillStyle = `rgba(200, 211, 245, ${clampedFlash})`;
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    }
  }
}
