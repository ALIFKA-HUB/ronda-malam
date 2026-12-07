import type { UpgradeIconId } from '../core/types';
import { PALETTE_CHAR_MAP } from './palette';
import { ICON_SPRITES, SPRITE_DEFS, type SpriteKey } from './sprites';

export interface CanvasSurface {
  width: number;
  height: number;
  getContext(contextId: '2d'): CanvasRenderingContext2D | null;
  toDataURL?(type?: string): string;
}

export type CanvasFactory = (width: number, height: number) => CanvasSurface;

export interface CompiledSprite {
  width: number;
  height: number;
  frames: readonly [CanvasSurface, CanvasSurface];
  flipped: readonly [CanvasSurface, CanvasSurface];
  flash: readonly [CanvasSurface, CanvasSurface];
  flashFlipped: readonly [CanvasSurface, CanvasSurface];
}

export interface SpriteAtlas {
  sprites: Record<SpriteKey, CompiledSprite>;
  icons: Record<UpgradeIconId, CanvasSurface>;
  iconDataUrls: Record<UpgradeIconId, string>;
}

export function defaultCanvasFactory(width: number, height: number): CanvasSurface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function validateSpriteMatrix(
  name: string,
  rows: readonly string[],
  expectedWidth: number,
  expectedHeight: number,
): void {
  if (rows.length !== expectedHeight) {
    throw new Error(`Sprite ${name}: expected ${expectedHeight} rows, got ${rows.length}`);
  }
  let opaquePixels = 0;
  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    if (row.length !== expectedWidth) {
      throw new Error(
        `Sprite ${name} row ${y}: expected width ${expectedWidth}, got ${row.length}`,
      );
    }
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      if (!PALETTE_CHAR_MAP[ch]) {
        throw new Error(`Sprite ${name} (${x},${y}): unknown palette char "${ch}"`);
      }
      opaquePixels += 1;
    }
  }
  if (opaquePixels === 0) {
    throw new Error(`Sprite ${name}: matrix contains zero opaque pixels`);
  }
}

function renderMatrixToSurface(
  rows: readonly string[],
  width: number,
  height: number,
  options: { flipX?: boolean; flashWhite?: boolean; scale?: number },
  factory: CanvasFactory,
): CanvasSurface {
  const scale = options.scale ?? 1;
  const surface = factory(width * scale, height * scale);
  const ctx = surface.getContext('2d');
  if (!ctx) return surface;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < height; y += 1) {
    const row = rows[y];
    for (let x = 0; x < width; x += 1) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = options.flashWhite ? '#ffffff' : PALETTE_CHAR_MAP[ch];
      if (!color) continue;
      const drawX = options.flipX ? width - 1 - x : x;
      ctx.fillStyle = color;
      ctx.fillRect(drawX * scale, y * scale, scale, scale);
    }
  }
  return surface;
}

export function compileAllSprites(factory: CanvasFactory = defaultCanvasFactory): SpriteAtlas {
  const sprites = {} as Record<SpriteKey, CompiledSprite>;

  for (const key of Object.keys(SPRITE_DEFS) as SpriteKey[]) {
    const def = SPRITE_DEFS[key];
    validateSpriteMatrix(`${key}[0]`, def.frames[0], def.width, def.height);
    validateSpriteMatrix(`${key}[1]`, def.frames[1], def.width, def.height);

    sprites[key] = {
      width: def.width,
      height: def.height,
      frames: [
        renderMatrixToSurface(def.frames[0], def.width, def.height, {}, factory),
        renderMatrixToSurface(def.frames[1], def.width, def.height, {}, factory),
      ],
      flipped: [
        renderMatrixToSurface(def.frames[0], def.width, def.height, { flipX: true }, factory),
        renderMatrixToSurface(def.frames[1], def.width, def.height, { flipX: true }, factory),
      ],
      flash: [
        renderMatrixToSurface(def.frames[0], def.width, def.height, { flashWhite: true }, factory),
        renderMatrixToSurface(def.frames[1], def.width, def.height, { flashWhite: true }, factory),
      ],
      flashFlipped: [
        renderMatrixToSurface(
          def.frames[0],
          def.width,
          def.height,
          { flipX: true, flashWhite: true },
          factory,
        ),
        renderMatrixToSurface(
          def.frames[1],
          def.width,
          def.height,
          { flipX: true, flashWhite: true },
          factory,
        ),
      ],
    };
  }

  const icons = {} as Record<UpgradeIconId, CanvasSurface>;
  const iconDataUrls = {} as Record<UpgradeIconId, string>;

  for (const iconKey of Object.keys(ICON_SPRITES) as UpgradeIconId[]) {
    const rows = ICON_SPRITES[iconKey];
    validateSpriteMatrix(`icon:${iconKey}`, rows, 12, 12);
    const small = renderMatrixToSurface(rows, 12, 12, { scale: 1 }, factory);
    const scaled = renderMatrixToSurface(rows, 12, 12, { scale: 3 }, factory);
    icons[iconKey] = small;
    iconDataUrls[iconKey] = scaled.toDataURL ? scaled.toDataURL('image/png') : '';
  }

  return { sprites, icons, iconDataUrls };
}
