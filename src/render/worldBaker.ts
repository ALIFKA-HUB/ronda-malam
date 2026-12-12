import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  OBOR_POSITIONS,
  POS_RONDA_CENTER,
} from '../core/config';
import { createMulberry32 } from '../core/rng';
import { PALETTE } from './palette';
import {
  defaultCanvasFactory,
  type CanvasFactory,
  type CanvasSurface,
} from './spriteCompiler';

export interface PuddleSpot {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface TorchSpot {
  x: number;
  y: number;
}

export interface WindowLightSpot {
  x: number;
  y: number;
}

export interface SwayingTreeSpot {
  x: number;
  y: number;
  phase: number;
}

export interface BakedWorld {
  canvas: CanvasSurface;
  puddles: readonly PuddleSpot[];
  torches: readonly TorchSpot[];
  windowLights: readonly WindowLightSpot[];
  swayingTrees: readonly SwayingTreeSpot[];
}

const WORLD_SEED = 0x524f4e44;
const PLAZA_RADIUS = 88;

interface NorthSouthHouseSpec {
  x: number;
  w: number;
  windows: 1 | 2;
}

interface SideHouseSpec {
  y: number;
  h: number;
}

const NORTH_HOUSES: readonly NorthSouthHouseSpec[] = [
  { x: 86, w: 84, windows: 2 },
  { x: 214, w: 76, windows: 1 },
  { x: 342, w: 88, windows: 2 },
  { x: 478, w: 78, windows: 1 },
  { x: 612, w: 84, windows: 2 },
  { x: 904, w: 86, windows: 2 },
  { x: 1036, w: 78, windows: 1 },
  { x: 1164, w: 84, windows: 2 },
];

const SOUTH_HOUSES: readonly NorthSouthHouseSpec[] = [
  { x: 344, w: 84, windows: 1 },
  { x: 478, w: 80, windows: 2 },
  { x: 612, w: 84, windows: 1 },
  { x: 904, w: 86, windows: 2 },
  { x: 1038, w: 78, windows: 1 },
  { x: 1168, w: 86, windows: 2 },
  { x: 1320, w: 82, windows: 1 },
];

const WEST_HOUSES: readonly SideHouseSpec[] = [
  { y: 215, h: 66 },
  { y: 395, h: 68 },
  { y: 724, h: 66 },
];

const EAST_HOUSES: readonly SideHouseSpec[] = [
  { y: 392, h: 68 },
  { y: 724, h: 66 },
  { y: 912, h: 64 },
];

const TREE_BASE_COORDS: ReadonlyArray<readonly [number, number]> = [
  // North edge framing houses & Gapura RT 05
  [42, 46],
  [190, 44],
  [318, 46],
  [452, 44],
  [584, 46],
  [732, 44],
  [870, 44],
  [1012, 46],
  [1140, 44],
  [1278, 48],
  // NE Sudut Keramat grove
  [1415, 50],
  [1545, 78],
  [1552, 235],
  // East edge
  [1552, 345],
  [1550, 520],
  [1550, 680],
  [1552, 855],
  [1546, 1065],
  // South edge framing houses & Gapura RT 05
  [1445, 1152],
  [1288, 1150],
  [1014, 1152],
  [872, 1154],
  [730, 1154],
  [584, 1152],
  [316, 1150],
  // SW Sudut Keramat grove & West edge
  [175, 1148],
  [48, 1110],
  [46, 955],
  [48, 845],
  [50, 682],
  [50, 518],
  [48, 340],
  [50, 150],
];

function smoothStep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function getHorizRoadCenterY(x: number): number {
  const distCenter = Math.abs(x - POS_RONDA_CENTER.x);
  const distEdge = Math.min(x, ARENA_WIDTH - x);
  const damp = smoothStep01((distCenter - 88) / 72) * smoothStep01((distEdge - 28) / 64);
  const wave = Math.sin(x * 0.011) * 5.5 + Math.cos(x * 0.023) * 2.2;
  return POS_RONDA_CENTER.y + Math.round(wave * damp);
}

function getVertRoadCenterX(y: number): number {
  const distCenter = Math.abs(y - POS_RONDA_CENTER.y);
  const distEdge = Math.min(y, ARENA_HEIGHT - y);
  const damp = smoothStep01((distCenter - 88) / 72) * smoothStep01((distEdge - 48) / 72);
  const wave = Math.sin(y * 0.013) * 5.5 + Math.cos(y * 0.027) * 2.2;
  return POS_RONDA_CENTER.x + Math.round(wave * damp);
}

function isNearRoadOrPlaza(x: number, y: number, pad = 28): boolean {
  const dx = x - POS_RONDA_CENTER.x;
  const dy = y - POS_RONDA_CENTER.y;
  if (dx * dx + dy * dy < (PLAZA_RADIUS + pad) * (PLAZA_RADIUS + pad)) {
    return true;
  }
  if (Math.abs(y - getHorizRoadCenterY(x)) < 24 + pad) {
    return true;
  }
  if (Math.abs(x - getVertRoadCenterX(y)) < 24 + pad) {
    return true;
  }
  return false;
}

function fillPixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  const irx = Math.round(rx);
  const iry = Math.round(ry);
  if (irx <= 0 || iry <= 0) return;

  const icx = Math.round(cx);
  const icy = Math.round(cy);
  ctx.fillStyle = color;

  for (let dy = -iry; dy <= iry; dy += 1) {
    const norm = dy / (iry + 0.35);
    const span = Math.round(irx * Math.sqrt(Math.max(0, 1 - norm * norm)));
    if (span > 0) {
      ctx.fillRect(icx - span, icy + dy, span * 2, 1);
    }
  }
}

function buildWorldMetadata(rng: () => number): {
  puddles: PuddleSpot[];
  torches: TorchSpot[];
  windowLights: WindowLightSpot[];
  swayingTrees: SwayingTreeSpot[];
} {
  const puddles: PuddleSpot[] = [
    { x: 742, y: 638, rx: 14, ry: 7 },
    { x: 858, y: 566, rx: 13, ry: 6 },
    { x: 540, y: getHorizRoadCenterY(540) + 18, rx: 16, ry: 7 },
    { x: 1062, y: getHorizRoadCenterY(1062) - 18, rx: 15, ry: 7 },
    { x: getVertRoadCenterX(370) - 20, y: 370, rx: 14, ry: 7 },
    { x: getVertRoadCenterX(835) + 20, y: 835, rx: 15, ry: 7 },
    { x: 300, y: getHorizRoadCenterY(300) - 17, rx: 14, ry: 6 },
    { x: 1300, y: getHorizRoadCenterY(1300) + 18, rx: 16, ry: 7 },
  ];

  const torches: TorchSpot[] = [
    // 4 inner Pos Ronda torches (aligned with OBOR_POSITIONS)
    ...OBOR_POSITIONS.map((pos) => ({ x: pos.x, y: pos.y })),
    // 4 outer N / S / W / E village road torches for distant kiting visibility
    { x: getVertRoadCenterX(260) - 34, y: 260 },
    { x: getVertRoadCenterX(940) + 34, y: 940 },
    { x: 390, y: getHorizRoadCenterY(390) - 34 },
    { x: 1210, y: getHorizRoadCenterY(1210) + 34 },
  ];

  const windowLights: WindowLightSpot[] = [];

  for (const h of NORTH_HOUSES) {
    if (h.windows === 2) {
      windowLights.push({ x: h.x + 17, y: 25 });
      windowLights.push({ x: h.x + h.w - 17, y: 25 });
    } else {
      windowLights.push({ x: h.x + h.w - 20, y: 25 });
    }
  }

  for (const h of SOUTH_HOUSES) {
    if (h.windows === 2) {
      windowLights.push({ x: h.x + 18, y: ARENA_HEIGHT - 25 });
      windowLights.push({ x: h.x + h.w - 18, y: ARENA_HEIGHT - 25 });
    } else {
      windowLights.push({ x: h.x + Math.floor(h.w / 2), y: ARENA_HEIGHT - 25 });
    }
  }

  for (const h of WEST_HOUSES) {
    windowLights.push({ x: 24, y: h.y + Math.floor(h.h / 2) });
  }

  for (const h of EAST_HOUSES) {
    windowLights.push({ x: ARENA_WIDTH - 24, y: h.y + Math.floor(h.h / 2) });
  }

  // Gapura RT 05 hanging gate lanterns (North & South village entrances)
  windowLights.push({ x: POS_RONDA_CENTER.x, y: 26 });
  windowLights.push({ x: POS_RONDA_CENTER.x, y: 1176 });

  const swayingTrees: SwayingTreeSpot[] = TREE_BASE_COORDS.map(([x, y]) => ({
    x,
    y,
    phase: Math.round(rng() * Math.PI * 2 * 1000) / 1000,
  }));

  return { puddles, torches, windowLights, swayingTrees };
}

function drawBaseGrass(ctx: CanvasRenderingContext2D, rng: () => number): void {
  ctx.fillStyle = PALETTE.deepGrass;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Subtle organic shadowed mossy turf patches near outer kampung quadrants
  for (let i = 0; i < 110; i += 1) {
    const px = Math.floor(rng() * (ARENA_WIDTH - 64)) + 32;
    const py = Math.floor(rng() * (ARENA_HEIGHT - 64)) + 32;
    const rx = 8 + Math.floor(rng() * 14);
    const ry = 5 + Math.floor(rng() * 9);
    fillPixelEllipse(ctx, px, py, rx, ry, PALETTE.mossShadow);
  }

  // Deterministic 16x16 hue-shifted grass tiles (mossShadow -> deepGrass -> grassAccent -> foliageLight)
  for (let ty = 0; ty < ARENA_HEIGHT; ty += 16) {
    for (let tx = 0; tx < ARENA_WIDTH; tx += 16) {
      const variant = Math.floor(rng() * 5);
      if (variant === 0) {
        ctx.fillStyle = PALETTE.mossShadow;
        ctx.fillRect(tx + 3, ty + 6, 3, 1);
        ctx.fillStyle = PALETTE.grassAccent;
        ctx.fillRect(tx + 3, ty + 5, 2, 1);
        ctx.fillRect(tx + 4, ty + 4, 1, 2);
        ctx.fillRect(tx + 11, ty + 12, 2, 1);
      } else if (variant === 1) {
        ctx.fillStyle = PALETTE.grassAccent;
        ctx.fillRect(tx + 7, ty + 3, 1, 3);
        ctx.fillRect(tx + 9, ty + 4, 1, 2);
        ctx.fillStyle = PALETTE.foliageLight;
        ctx.fillRect(tx + 7, ty + 3, 1, 1);
        ctx.fillStyle = PALETTE.mossShadow;
        ctx.fillRect(tx + 2, ty + 12, 2, 1);
      } else if (variant === 2) {
        ctx.fillStyle = PALETTE.grassAccent;
        ctx.fillRect(tx + 5, ty + 9, 3, 1);
        if (rng() < 0.24) {
          ctx.fillStyle = PALETTE.woodBamboo;
          ctx.fillRect(tx + 10, ty + 6, 2, 1);
        }
      } else if (variant === 3) {
        ctx.fillStyle = PALETTE.mossShadow;
        ctx.fillRect(tx + 6, ty + 8, 3, 2);
        if (rng() < 0.35) {
          ctx.fillStyle = PALETTE.foliageLight;
          ctx.fillRect(tx + 12, ty + 4, 1, 1);
        }
      } else if (rng() < 0.2) {
        ctx.fillStyle = PALETTE.hansipShade;
        ctx.fillRect(tx + 4, ty + 10, 2, 1);
        ctx.fillStyle = PALETTE.foliageLight;
        ctx.fillRect(tx + 4, ty + 9, 1, 1);
      }

      // Subtle moonlit pebble specks along crossroads margins
      const nearHoriz = Math.abs(ty - POS_RONDA_CENTER.y) < 42;
      const nearVert = Math.abs(tx - POS_RONDA_CENTER.x) < 44;
      if ((nearHoriz || nearVert) && rng() < 0.14) {
        ctx.fillStyle = rng() < 0.5 ? PALETTE.stoneGray : PALETTE.warmCream;
        ctx.fillRect(tx + 8, ty + 7, 1, 1);
      }
    }
  }
}

function drawOrganicCrossroads(ctx: CanvasRenderingContext2D, rng: () => number): void {
  const step = 4;
  const hCount = Math.ceil((ARENA_WIDTH - 32) / step);
  const hCy = new Int16Array(hCount);
  const hHalfW = new Int16Array(hCount);
  for (let i = 0; i < hCount; i += 1) {
    const x = 16 + i * step;
    hCy[i] = getHorizRoadCenterY(x);
    hHalfW[i] = 22 + Math.round(Math.sin(x * 0.019) * 1.5);
  }

  const vCount = Math.ceil((ARENA_HEIGHT - 32) / step);
  const vCx = new Int16Array(vCount);
  const vHalfW = new Int16Array(vCount);
  for (let i = 0; i < vCount; i += 1) {
    const y = 16 + i * step;
    vCx[i] = getVertRoadCenterX(y);
    vHalfW[i] = 23 + Math.round(Math.sin(y * 0.017) * 1.5);
  }

  // Pass 1: Shaded grass shoulders (mossShadow)
  ctx.fillStyle = PALETTE.mossShadow;
  for (let i = 0; i < hCount; i += 1) {
    const x = 16 + i * step;
    const top = hCy[i] - hHalfW[i];
    ctx.fillRect(x, top - 2, step, 2);
    ctx.fillRect(x, top + hHalfW[i] * 2, step, 2);
  }
  for (let i = 0; i < vCount; i += 1) {
    const y = 16 + i * step;
    const left = vCx[i] - vHalfW[i];
    ctx.fillRect(left - 2, y, 2, step);
    ctx.fillRect(left + vHalfW[i] * 2, y, 2, step);
  }

  // Pass 2: Base beaten dirt path (dirtPath)
  ctx.fillStyle = PALETTE.dirtPath;
  for (let i = 0; i < hCount; i += 1) {
    const x = 16 + i * step;
    ctx.fillRect(x, hCy[i] - hHalfW[i], step, hHalfW[i] * 2);
  }
  for (let i = 0; i < vCount; i += 1) {
    const y = 16 + i * step;
    ctx.fillRect(vCx[i] - vHalfW[i], y, vHalfW[i] * 2, step);
  }

  // Pass 3: Wheel & foot ruts along road shoulders (mudShadow)
  ctx.fillStyle = PALETTE.mudShadow;
  for (let i = 0; i < hCount; i += 1) {
    const x = 16 + i * step;
    ctx.fillRect(x, hCy[i] - 13, step, 3);
    ctx.fillRect(x, hCy[i] + 10, step, 3);
  }
  for (let i = 0; i < vCount; i += 1) {
    const y = 16 + i * step;
    ctx.fillRect(vCx[i] - 14, y, 3, step);
    ctx.fillRect(vCx[i] + 11, y, 3, step);
  }

  // Pass 4: Warm worn road crown (warmDirt)
  ctx.fillStyle = PALETTE.warmDirt;
  for (let i = 0; i < hCount; i += 1) {
    ctx.fillRect(16 + i * step, hCy[i] - 7, step, 14);
  }
  for (let i = 0; i < vCount; i += 1) {
    ctx.fillRect(vCx[i] - 7, 16 + i * step, 14, step);
  }

  // Pass 5: Ordered dithered grass-to-dirt edge pixels (deepGrass)
  ctx.fillStyle = PALETTE.deepGrass;
  for (let i = 0; i < hCount; i += 1) {
    const x = 16 + i * step;
    if (Math.abs(x - POS_RONDA_CENTER.x) < 28) continue;
    const ditherOffset = (i & 1) * 2;
    const top = hCy[i] - hHalfW[i];
    ctx.fillRect(x + ditherOffset, top, 2, 2);
    ctx.fillRect(x + (2 - ditherOffset), top + hHalfW[i] * 2 - 2, 2, 2);
  }
  for (let i = 0; i < vCount; i += 1) {
    const y = 16 + i * step;
    if (Math.abs(y - POS_RONDA_CENTER.y) < 28) continue;
    const ditherOffset = (i & 1) * 2;
    const left = vCx[i] - vHalfW[i];
    ctx.fillRect(left, y + ditherOffset, 2, 2);
    ctx.fillRect(left + vHalfW[i] * 2 - 2, y + (2 - ditherOffset), 2, 2);
  }

  // Pass 6: Ordered dither transition between warmDirt crown and dirtPath shoulders
  ctx.fillStyle = PALETTE.dirtPath;
  for (let i = 0; i < hCount; i += 1) {
    const x = 16 + i * step;
    if (Math.abs(x - POS_RONDA_CENTER.x) < 22) continue;
    const ditherOffset = (i & 1) * 2;
    ctx.fillRect(x + ditherOffset, hCy[i] - 7, 2, 1);
    ctx.fillRect(x + (2 - ditherOffset), hCy[i] + 6, 2, 1);
  }
  for (let i = 0; i < vCount; i += 1) {
    const y = 16 + i * step;
    if (Math.abs(y - POS_RONDA_CENTER.y) < 22) continue;
    const ditherOffset = (i & 1) * 2;
    ctx.fillRect(vCx[i] - 7, y + ditherOffset, 1, 2);
    ctx.fillRect(vCx[i] + 6, y + (2 - ditherOffset), 1, 2);
  }

  // Scattered organic path pebbles & warm dirt flecks along both roads
  for (let i = 0; i < 420; i += 1) {
    const horiz = rng() < 0.5;
    let sx: number;
    let sy: number;
    if (horiz) {
      sx = 34 + Math.floor(rng() * (ARENA_WIDTH - 68));
      sy = getHorizRoadCenterY(sx) - 18 + Math.floor(rng() * 36);
    } else {
      sy = 42 + Math.floor(rng() * (ARENA_HEIGHT - 84));
      sx = getVertRoadCenterX(sy) - 19 + Math.floor(rng() * 38);
    }
    const roll = rng();
    if (roll < 0.52) {
      ctx.fillStyle = PALETTE.mudShadow;
    } else if (roll < 0.82) {
      ctx.fillStyle = PALETTE.bambooLight;
    } else {
      ctx.fillStyle = PALETTE.stoneGray;
    }
    ctx.fillRect(sx, sy, 2, 1);
  }
}

function drawPosRondaCourtyard(ctx: CanvasRenderingContext2D): void {
  const cx = POS_RONDA_CENTER.x;
  const cy = POS_RONDA_CENTER.y;

  // Outer grass rim shadow (radius 91)
  fillPixelEllipse(ctx, cx, cy, PLAZA_RADIUS + 3, PLAZA_RADIUS + 3, PALETTE.mossShadow);
  // Base 88px beaten-earth courtyard disc
  fillPixelEllipse(ctx, cx, cy, PLAZA_RADIUS, PLAZA_RADIUS, PALETTE.dirtPath);
  // Warm inner worn plaza disc (radius 68)
  fillPixelEllipse(ctx, cx, cy, 68, 68, PALETTE.warmDirt);

  // Seamless warmDirt road entry spokes connecting N/S/E/W crossroads into the inner courtyard
  ctx.fillStyle = PALETTE.warmDirt;
  ctx.fillRect(cx - 7, cy - PLAZA_RADIUS, 14, PLAZA_RADIUS * 2);
  ctx.fillRect(cx - PLAZA_RADIUS, cy - 7, PLAZA_RADIUS * 2, 14);

  // Ordered checkerboard dither band between warmDirt (64..70) and dirtPath
  ctx.fillStyle = PALETTE.dirtPath;
  for (let py = -70; py <= 70; py += 2) {
    for (let px = -70; px <= 70; px += 2) {
      if (Math.abs(px) < 8 || Math.abs(py) < 8) continue;
      const dSq = px * px + py * py;
      if (dSq >= 63 * 63 && dSq <= 69 * 69 && ((px + py) & 2) === 0) {
        ctx.fillRect(cx + px, cy + py, 2, 2);
      }
    }
  }

  // Stone curbing ring around 88px courtyard perimeter (with N/S/E/W road entry openings)
  const curbSegments = 48;
  for (let i = 0; i < curbSegments; i += 1) {
    const ang = (i / curbSegments) * Math.PI * 2;
    const bx = Math.round(cx + Math.cos(ang) * (PLAZA_RADIUS - 2));
    const by = Math.round(cy + Math.sin(ang) * (PLAZA_RADIUS - 2));

    // Leave clean road openings at N / S / E / W crossroads entrances
    if (Math.abs(bx - cx) < 22 || Math.abs(by - cy) < 22) continue;

    // Stone block with directional top-left moonlight highlight + dark mortar outline
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(bx - 4, by - 3, 8, 6);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.stoneGray : PALETTE.panelDark;
    ctx.fillRect(bx - 3, by - 2, 6, 4);
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(bx - 3, by + 1, 6, 1);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.panelBorder : PALETTE.stoneGray;
    ctx.fillRect(bx - 3, by - 2, 4, 1);
  }

  // Subtle sunken earth shadow apron around Pos Ronda base
  ctx.fillStyle = PALETTE.mudShadow;
  ctx.fillRect(cx - 28, cy - 22, 56, 46);
  ctx.fillStyle = PALETTE.dirtPath;
  ctx.fillRect(cx - 26, cy - 20, 52, 42);

  // Flagstone stepping stones approaching Pos Ronda entrance & courtyard diagonals
  const steppingStones: ReadonlyArray<readonly [number, number, number, number]> = [
    [793, 628, 8, 4],
    [803, 635, 7, 4],
    [790, 646, 8, 4],
    [806, 653, 8, 4],
    [794, 665, 9, 4],
    [795, 566, 8, 4],
    [756, 598, 7, 4],
    [838, 598, 7, 4],
  ];
  for (const [sx, sy, sw, sh] of steppingStones) {
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(sx - 1, sy + 1, sw + 2, sh + 1);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(sx - 1, sy - 1, sw + 2, sh + 2);
    ctx.fillStyle = PALETTE.stoneGray;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = PALETTE.panelBorder;
    ctx.fillRect(sx + 1, sy, Math.max(2, sw - 3), 1);
    ctx.fillStyle = PALETTE.warmCream;
    ctx.fillRect(sx + 1, sy, 2, 1);
  }
}

function drawPuddles(ctx: CanvasRenderingContext2D, puddles: readonly PuddleSpot[]): void {
  for (const p of puddles) {
    // Wet mud margin
    fillPixelEllipse(ctx, p.x, p.y + 1, p.rx + 2, p.ry + 1, PALETTE.mudShadow);
    // Crisp dark midnightInk rim
    fillPixelEllipse(ctx, p.x, p.y, p.rx + 1, p.ry + 1, PALETTE.midnightInk);
    // Reflective puddleBlue water surface
    fillPixelEllipse(ctx, p.x, p.y, p.rx, p.ry, PALETTE.puddleBlue);
    // Deep night sky reflection pool
    fillPixelEllipse(ctx, p.x + 1, p.y + 1, Math.max(2, p.rx - 4), Math.max(2, p.ry - 2), PALETTE.panelDark);
    // Subtle moonlight edge pixels along upper-left shoreline
    ctx.fillStyle = PALETTE.panelBorder;
    ctx.fillRect(p.x - Math.floor(p.rx * 0.55), p.y - Math.floor(p.ry * 0.6), 3, 1);
    ctx.fillRect(p.x - Math.floor(p.rx * 0.3), p.y - Math.floor(p.ry * 0.72), 2, 1);
    ctx.fillStyle = PALETTE.spiritCyan;
    ctx.fillRect(p.x - Math.floor(p.rx * 0.45), p.y - Math.floor(p.ry * 0.6), 1, 1);
    ctx.fillStyle = PALETTE.stoneGray;
    ctx.fillRect(p.x + Math.floor(p.rx * 0.25), p.y + Math.floor(p.ry * 0.35), 2, 1);
  }
}

function drawTorchBases(ctx: CanvasRenderingContext2D, torches: readonly TorchSpot[]): void {
  for (const t of torches) {
    fillPixelEllipse(ctx, t.x, t.y + 5, 7, 3, PALETTE.mudShadow);
    fillPixelEllipse(ctx, t.x, t.y + 5, 5, 2, PALETTE.warmDirt);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(t.x - 3, t.y + 4, 6, 3);
    ctx.fillStyle = PALETTE.stoneGray;
    ctx.fillRect(t.x - 2, t.y + 4, 2, 1);
    ctx.fillRect(t.x + 1, t.y + 5, 2, 1);
  }
}

function drawTombstone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tall: boolean,
): void {
  const h = tall ? 13 : 10;

  // Raised earthen grave mound in front of nisan
  fillPixelEllipse(ctx, x + 4, y + h + 2, 7, 3, PALETTE.deepVoid);
  fillPixelEllipse(ctx, x + 4, y + h + 1, 6, 2, PALETTE.mudShadow);

  // Traditional curved Javanese batu nisan silhouette with 1px midnightInk outline
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x + 2, y - 1, 5, 2);
  ctx.fillRect(x + 1, y + 1, 7, h - 1);
  ctx.fillRect(x, y + h - 2, 9, 3);

  // Weathered stoneGray body + directional top-left moonlight rim + cool purple/hairVoid right shade
  ctx.fillStyle = PALETTE.stoneGray;
  ctx.fillRect(x + 3, y, 3, 1);
  ctx.fillRect(x + 2, y + 1, 5, h - 2);
  ctx.fillRect(x + 1, y + h - 1, 7, 1);

  ctx.fillStyle = PALETTE.panelBorder;
  ctx.fillRect(x + 2, y + 1, 1, h - 4);
  ctx.fillRect(x + 3, y, 2, 1);

  ctx.fillStyle = PALETTE.hairVoid;
  ctx.fillRect(x + 6, y + 2, 1, h - 3);
  ctx.fillRect(x + 5, y + h - 1, 3, 1);

  ctx.fillStyle = PALETTE.spiritPurple;
  ctx.fillRect(x + 5, y + 3, 1, h - 5);

  // Subtle carved niche & base moss
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x + 4, y + 3, 1, 3);
  ctx.fillStyle = PALETTE.foliageLight;
  ctx.fillRect(x + 1, y + h - 1, 2, 1);
}

function drawSudutKeramat(ctx: CanvasRenderingContext2D, rng: () => number): void {
  // NE Corner: eerie weathered graves + kamboja frangipani petals
  fillPixelEllipse(ctx, 1435, 165, 118, 90, PALETTE.mossShadow);
  fillPixelEllipse(ctx, 1445, 155, 84, 62, PALETTE.deepVoid);
  fillPixelEllipse(ctx, 1440, 160, 78, 56, PALETTE.mossShadow);

  // Subtle spiritPurple night mist speckles on turf
  ctx.fillStyle = PALETTE.spiritPurple;
  for (let i = 0; i < 42; i += 1) {
    const px = 1340 + Math.floor(rng() * 195);
    const py = 78 + Math.floor(rng() * 175);
    ctx.fillRect(px, py, 2, 1);
  }

  const neGraves: ReadonlyArray<readonly [number, number, boolean]> = [
    [1362, 108, true],
    [1418, 96, false],
    [1478, 112, true],
    [1388, 168, false],
    [1454, 174, true],
    [1502, 154, false],
  ];
  for (const [gx, gy, tall] of neGraves) {
    drawTombstone(ctx, gx, gy, tall);
  }

  // Scattered white/gold kamboja petals (NE)
  for (let i = 0; i < 36; i += 1) {
    const px = 1344 + Math.floor(rng() * 185);
    const py = 86 + Math.floor(rng() * 155);
    ctx.fillStyle = i % 3 === 0 ? PALETTE.lanternGlow : PALETTE.warmCream;
    ctx.fillRect(px, py, 2, 1);
    if (i % 4 === 0) {
      ctx.fillStyle = PALETTE.lanternGlow;
      ctx.fillRect(px + 1, py, 1, 1);
    }
  }

  // SW Corner: weathered graves + kamboja frangipani petals
  fillPixelEllipse(ctx, 165, 1038, 118, 88, PALETTE.mossShadow);
  fillPixelEllipse(ctx, 155, 1046, 82, 58, PALETTE.deepVoid);
  fillPixelEllipse(ctx, 160, 1042, 76, 52, PALETTE.mossShadow);

  ctx.fillStyle = PALETTE.spiritPurple;
  for (let i = 0; i < 42; i += 1) {
    const px = 64 + Math.floor(rng() * 195);
    const py = 948 + Math.floor(rng() * 170);
    ctx.fillRect(px, py, 2, 1);
  }

  const swGraves: ReadonlyArray<readonly [number, number, boolean]> = [
    [92, 982, true],
    [148, 968, false],
    [212, 988, true],
    [118, 1046, false],
    [182, 1054, true],
    [232, 1034, false],
  ];
  for (const [gx, gy, tall] of swGraves) {
    drawTombstone(ctx, gx, gy, tall);
  }

  // Scattered white/gold kamboja petals (SW)
  for (let i = 0; i < 36; i += 1) {
    const px = 72 + Math.floor(rng() * 185);
    const py = 958 + Math.floor(rng() * 152);
    ctx.fillStyle = i % 3 === 0 ? PALETTE.lanternGlow : PALETTE.warmCream;
    ctx.fillRect(px, py, 2, 1);
    if (i % 4 === 0) {
      ctx.fillStyle = PALETTE.lanternGlow;
      ctx.fillRect(px, py + 1, 1, 1);
    }
  }
}

function drawBambooStack(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // Cast ground shadow
  ctx.fillStyle = PALETTE.deepVoid;
  ctx.fillRect(x - 1, y + 6, 18, 3);

  // Outer silhouette
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x, y, 16, 7);

  // 3 stacked bamboo culms (bottom 2 + top 1) with warm top highlights & node rings
  const rows: ReadonlyArray<readonly [number, number, number]> = [
    [x + 2, y + 1, 12],
    [x + 1, y + 3, 14],
    [x + 1, y + 5, 14],
  ];
  for (const [rx, ry, rw] of rows) {
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(rx, ry, rw, 2);
    ctx.fillStyle = PALETTE.bambooLight;
    ctx.fillRect(rx, ry, rw, 1);
    // Bamboo internode segments
    ctx.fillStyle = PALETTE.mudShadow;
    ctx.fillRect(rx + 4, ry, 1, 2);
    ctx.fillRect(rx + 9, ry, 1, 2);
    // Cut cream end cap
    ctx.fillStyle = PALETTE.warmCream;
    ctx.fillRect(rx + rw - 1, ry, 1, 1);
  }
}

function drawJasmineCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rng: () => number,
): void {
  // Shadowed foliage base
  fillPixelEllipse(ctx, x, y + 3, 8, 4, PALETTE.deepVoid);
  fillPixelEllipse(ctx, x, y + 1, 7, 4, PALETTE.mossShadow);
  fillPixelEllipse(ctx, x - 1, y, 6, 3, PALETTE.deepGrass);
  fillPixelEllipse(ctx, x - 2, y - 1, 4, 2, PALETTE.hansipShade);

  // Moonlit top-left leaf highlights
  ctx.fillStyle = PALETTE.foliageLight;
  ctx.fillRect(x - 4, y - 2, 3, 1);
  ctx.fillRect(x, y - 2, 2, 1);

  // Delicate white/cream wild melati (jasmine) blossoms
  const petals = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < petals; i += 1) {
    const px = x - 4 + Math.floor(rng() * 9);
    const py = y - 2 + Math.floor(rng() * 5);
    ctx.fillStyle = i % 2 === 0 ? PALETTE.ghostWhite : PALETTE.warmCream;
    ctx.fillRect(px, py, 1, 1);
    if (i === 0) {
      ctx.fillRect(px + 1, py, 1, 1);
    }
  }
}

function drawGroundProps(ctx: CanvasRenderingContext2D, rng: () => number): void {
  const bambooCoords: ReadonlyArray<readonly [number, number]> = [
    [624, 534],
    [964, 672],
    [720, 314],
    [874, 886],
    [466, 648],
    [1134, 546],
    [244, 480],
    [1352, 718],
  ];
  for (const [bx, by] of bambooCoords) {
    drawBambooStack(ctx, bx, by);
  }

  // Deterministic wild jasmine clusters scattered in grassy village yards
  let placed = 0;
  let attempts = 0;
  while (placed < 32 && attempts < 240) {
    attempts += 1;
    const jx = 76 + Math.floor(rng() * (ARENA_WIDTH - 152));
    const jy = 78 + Math.floor(rng() * (ARENA_HEIGHT - 156));
    if (isNearRoadOrPlaza(jx, jy, 24)) continue;
    // Avoid directly covering tombstones in NE/SW corners
    if ((jx > 1330 && jy < 245) || (jx < 270 && jy > 955)) continue;
    drawJasmineCluster(ctx, jx, jy, rng);
    placed += 1;
  }
}

function drawLitWindow(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const x = cx - 4;
  const y = cy - 3;
  // Wooden outer frame
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x - 1, y - 1, 10, 9);
  ctx.fillStyle = PALETTE.woodBamboo;
  ctx.fillRect(x, y, 8, 7);
  // Warm glowing amber/gold interior pane
  ctx.fillStyle = PALETTE.emberOrange;
  ctx.fillRect(x + 1, y + 1, 6, 5);
  ctx.fillStyle = PALETTE.lanternGlow;
  ctx.fillRect(x + 2, y + 1, 4, 4);
  ctx.fillStyle = PALETTE.paleLantern;
  ctx.fillRect(x + 3, y + 2, 2, 2);
  // Crisp cross mullion & window sill
  ctx.fillStyle = PALETTE.mudShadow;
  ctx.fillRect(x + 3, y + 1, 1, 5);
  ctx.fillRect(x + 1, y + 3, 6, 1);
  ctx.fillStyle = PALETTE.bambooLight;
  ctx.fillRect(x - 1, y + 7, 10, 1);
}

function drawNorthHouse(ctx: CanvasRenderingContext2D, spec: NorthSouthHouseSpec): void {
  const { x, w, windows } = spec;

  // Ground cast shadow under house wall
  ctx.fillStyle = PALETTE.deepVoid;
  ctx.fillRect(x - 2, 33, w + 4, 5);

  // House walls (plaster + timber framing)
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x, 16, w, 19);
  ctx.fillStyle = PALETTE.panelDark;
  ctx.fillRect(x + 2, 18, w - 4, 15);
  ctx.fillStyle = PALETTE.mudShadow;
  ctx.fillRect(x + 2, 18, w - 4, 4);
  // Timber corner & mid pillars
  ctx.fillStyle = PALETTE.woodBamboo;
  ctx.fillRect(x + 2, 18, 3, 15);
  ctx.fillRect(x + w - 5, 18, 3, 15);
  // Wooden doorway (centered for 2-window homes, left-aligned for 1-window cottages)
  const doorX = windows === 2 ? x + Math.floor(w / 2) - 4 : x + 16;
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(doorX, 21, 9, 13);
  ctx.fillStyle = PALETTE.dirtPath;
  ctx.fillRect(doorX + 1, 22, 7, 11);
  ctx.fillStyle = PALETTE.woodBamboo;
  ctx.fillRect(doorX + 2, 23, 2, 9);
  ctx.fillRect(doorX + 5, 23, 2, 9);

  // Pitched Javanese genteng terracotta roof
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x - 4, 0, w + 8, 19);
  ctx.fillStyle = PALETTE.terracotta;
  ctx.fillRect(x - 2, 2, w + 4, 15);
  // Upper ridge taper & wuwungan highlight
  ctx.fillStyle = PALETTE.crimsonShade;
  ctx.fillRect(x + 4, 0, w - 8, 3);
  ctx.fillStyle = PALETTE.jamuGold;
  ctx.fillRect(x + 6, 1, w - 12, 2);
  // Vertical clay roof tile ribs
  ctx.fillStyle = PALETTE.crimsonShade;
  for (let rx = x; rx < x + w; rx += 5) {
    ctx.fillRect(rx, 4, 2, 12);
  }
  // Deep under-eave shadow
  ctx.fillStyle = PALETTE.mudShadow;
  ctx.fillRect(x - 2, 15, w + 4, 2);

  // Lit glowing warm windows + doorstep warm spill
  if (windows === 2) {
    drawLitWindow(ctx, x + 17, 25);
    drawLitWindow(ctx, x + w - 17, 25);
    ctx.fillStyle = PALETTE.warmDirt;
    ctx.fillRect(x + 12, 34, 10, 2);
    ctx.fillRect(x + w - 22, 34, 10, 2);
  } else {
    const wx = x + w - 20;
    drawLitWindow(ctx, wx, 25);
    ctx.fillStyle = PALETTE.warmDirt;
    ctx.fillRect(wx - 5, 34, 10, 2);
  }
}

function drawSouthHouse(ctx: CanvasRenderingContext2D, spec: NorthSouthHouseSpec): void {
  const { x, w, windows } = spec;
  const topY = ARENA_HEIGHT - 36;

  // Northern yard shadow in front of south house wall
  ctx.fillStyle = PALETTE.deepVoid;
  ctx.fillRect(x - 2, topY - 3, w + 4, 4);

  // Peeking timber facade & glowing windows facing the kampung lane
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x, topY, w, 20);
  ctx.fillStyle = PALETTE.panelDark;
  ctx.fillRect(x + 2, topY + 2, w - 4, 16);
  ctx.fillStyle = PALETTE.woodBamboo;
  ctx.fillRect(x + 2, topY + 2, 3, 16);
  ctx.fillRect(x + w - 5, topY + 2, 3, 16);

  if (windows === 2) {
    drawLitWindow(ctx, x + 18, ARENA_HEIGHT - 25);
    drawLitWindow(ctx, x + w - 18, ARENA_HEIGHT - 25);
    ctx.fillStyle = PALETTE.warmDirt;
    ctx.fillRect(x + 13, topY - 2, 10, 2);
    ctx.fillRect(x + w - 23, topY - 2, 10, 2);
  } else {
    const wx = x + Math.floor(w / 2);
    drawLitWindow(ctx, wx, ARENA_HEIGHT - 25);
    ctx.fillStyle = PALETTE.warmDirt;
    ctx.fillRect(wx - 5, topY - 2, 10, 2);
  }

  // Pitched terracotta genteng roof edge along bottom border
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(x - 4, ARENA_HEIGHT - 18, w + 8, 18);
  ctx.fillStyle = PALETTE.terracotta;
  ctx.fillRect(x - 2, ARENA_HEIGHT - 16, w + 4, 16);
  ctx.fillStyle = PALETTE.crimsonShade;
  for (let rx = x; rx < x + w; rx += 5) {
    ctx.fillRect(rx, ARENA_HEIGHT - 15, 2, 15);
  }
  ctx.fillStyle = PALETTE.jamuGold;
  ctx.fillRect(x + 4, ARENA_HEIGHT - 16, w - 8, 2);
}

function drawSideHouse(
  ctx: CanvasRenderingContext2D,
  spec: SideHouseSpec,
  side: 'west' | 'east',
): void {
  const { y, h } = spec;
  const winY = y + Math.floor(h / 2);

  if (side === 'west') {
    ctx.fillStyle = PALETTE.deepVoid;
    ctx.fillRect(30, y - 2, 6, h + 4);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(0, y, 32, h);
    // Terracotta roof strip on outer west side
    ctx.fillStyle = PALETTE.terracotta;
    ctx.fillRect(0, y + 2, 17, h - 4);
    ctx.fillStyle = PALETTE.crimsonShade;
    for (let ry = y + 4; ry < y + h - 4; ry += 5) {
      ctx.fillRect(1, ry, 15, 2);
    }
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(2, y + 4, 2, h - 8);
    // Inner wall facing village
    ctx.fillStyle = PALETTE.panelDark;
    ctx.fillRect(18, y + 2, 12, h - 4);
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(18, y + 2, 12, 2);
    ctx.fillRect(18, y + h - 4, 12, 2);
    drawLitWindow(ctx, 24, winY);
  } else {
    const x0 = ARENA_WIDTH - 32;
    ctx.fillStyle = PALETTE.deepVoid;
    ctx.fillRect(x0 - 4, y - 2, 6, h + 4);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x0, y, 32, h);
    // Inner wall facing village
    ctx.fillStyle = PALETTE.panelDark;
    ctx.fillRect(x0 + 2, y + 2, 12, h - 4);
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(x0 + 2, y + 2, 12, 2);
    ctx.fillRect(x0 + 2, y + h - 4, 12, 2);
    // Terracotta roof strip on outer east side
    ctx.fillStyle = PALETTE.terracotta;
    ctx.fillRect(x0 + 15, y + 2, 17, h - 4);
    ctx.fillStyle = PALETTE.crimsonShade;
    for (let ry = y + 4; ry < y + h - 4; ry += 5) {
      ctx.fillRect(x0 + 16, ry, 15, 2);
    }
    ctx.fillStyle = PALETTE.jamuGold;
    ctx.fillRect(ARENA_WIDTH - 4, y + 4, 2, h - 8);
    drawLitWindow(ctx, ARENA_WIDTH - 24, winY);
  }
}

function drawGapuraRT05(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const leftPillarX = cx - 32;
  const rightPillarX = cx + 25;
  const topY = cy - 18;

  // Ground shadows under bamboo pillars
  ctx.fillStyle = PALETTE.deepVoid;
  ctx.fillRect(leftPillarX - 2, cy + 7, 11, 4);
  ctx.fillRect(rightPillarX - 2, cy + 7, 11, 4);

  // Left & right bamboo/merah-putih pillars
  for (const px of [leftPillarX, rightPillarX]) {
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(px, topY + 6, 7, 22);
    ctx.fillStyle = PALETTE.woodBamboo;
    ctx.fillRect(px + 1, topY + 7, 5, 20);
    ctx.fillStyle = PALETTE.bambooLight;
    ctx.fillRect(px + 2, topY + 7, 2, 20);
    // Festive red-and-white independence stripes on posts
    ctx.fillStyle = PALETTE.dangerRed;
    ctx.fillRect(px + 1, topY + 11, 5, 3);
    ctx.fillRect(px + 1, topY + 19, 5, 3);
    ctx.fillStyle = PALETTE.ghostWhite;
    ctx.fillRect(px + 1, topY + 14, 5, 3);
    ctx.fillRect(px + 1, topY + 22, 5, 2);
    // Stone plinth foot
    ctx.fillStyle = PALETTE.stoneGray;
    ctx.fillRect(px, topY + 25, 7, 3);
  }

  // Arched bamboo crossbeam & terracotta mini-canopy roof
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(cx - 36, topY + 1, 72, 11);
  ctx.fillRect(cx - 28, topY - 2, 56, 4);

  // Mini terracotta roof ridge
  ctx.fillStyle = PALETTE.terracotta;
  ctx.fillRect(cx - 34, topY + 2, 68, 3);
  ctx.fillStyle = PALETTE.jamuGold;
  ctx.fillRect(cx - 26, topY - 1, 52, 2);

  // Merah-Putih (Red & White) Nusantara banner beam
  ctx.fillStyle = PALETTE.dangerRed;
  ctx.fillRect(cx - 33, topY + 5, 66, 3);
  ctx.fillStyle = PALETTE.crimsonShade;
  ctx.fillRect(cx - 33, topY + 7, 66, 1);
  ctx.fillStyle = PALETTE.ghostWhite;
  ctx.fillRect(cx - 33, topY + 8, 66, 3);

  // Center plaque ("RT 05" crisp 3x5 pixel glyphs inside 26x7 cream plaque + 28x9 ink border)
  ctx.fillStyle = PALETTE.midnightInk;
  ctx.fillRect(cx - 14, topY + 4, 28, 9);
  ctx.fillStyle = PALETTE.warmCream;
  ctx.fillRect(cx - 13, topY + 5, 26, 7);

  const gy = topY + 6;
  const drawMiniGlyph = (gx: number, rows: readonly string[], color: string): void => {
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let c = 0; c < row.length; c += 1) {
        if (row[c] === '#') {
          ctx.fillRect(gx + c, gy + r, 1, 1);
        }
      }
    }
  };

  drawMiniGlyph(cx - 8, ['##.', '#.#', '##.', '#.#', '#.#'], PALETTE.crimsonShade); // R
  drawMiniGlyph(cx - 4, ['###', '.#.', '.#.', '.#.', '.#.'], PALETTE.crimsonShade); // T
  drawMiniGlyph(cx + 2, ['###', '#.#', '#.#', '#.#', '###'], PALETTE.midnightInk); // 0
  drawMiniGlyph(cx + 6, ['###', '#..', '###', '..#', '###'], PALETTE.midnightInk); // 5

  // Hanging warm lanterns beneath the Gapura beam
  for (const lx of [cx - 21, cx, cx + 19]) {
    const ly = lx === cx ? topY + 13 : topY + 11;
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(lx - 1, ly, 4, 5);
    ctx.fillStyle = PALETTE.emberOrange;
    ctx.fillRect(lx, ly + 1, 2, 3);
    ctx.fillStyle = PALETTE.paleLantern;
    ctx.fillRect(lx, ly + 1, 1, 2);
  }
}

function drawPerimeterFoliageAndFence(
  ctx: CanvasRenderingContext2D,
  rng: () => number,
  swayingTrees: readonly SwayingTreeSpot[],
): void {
  // Deep dark outer tropical canopy edge strip
  ctx.fillStyle = PALETTE.deepVoid;
  ctx.fillRect(0, 0, ARENA_WIDTH, 12);
  ctx.fillRect(0, ARENA_HEIGHT - 12, ARENA_WIDTH, 12);
  ctx.fillRect(0, 0, 12, ARENA_HEIGHT);
  ctx.fillRect(ARENA_WIDTH - 12, 0, 12, ARENA_HEIGHT);

  // Layered night tropical leaf silhouettes along outer borders
  for (let x = 0; x < ARENA_WIDTH; x += 24) {
    const hTop = 10 + Math.floor(rng() * 6);
    const hBot = 10 + Math.floor(rng() * 6);
    ctx.fillStyle = PALETTE.mossShadow;
    ctx.fillRect(x + 2, 0, 18, hTop);
    ctx.fillRect(x + 4, ARENA_HEIGHT - hBot, 16, hBot);
    ctx.fillStyle = PALETTE.deepGrass;
    ctx.fillRect(x + 4, 0, 14, Math.max(4, hTop - 3));
    ctx.fillRect(x + 6, ARENA_HEIGHT - Math.max(4, hBot - 3), 12, Math.max(4, hBot - 3));
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(x + 6, 0, 10, Math.max(3, hTop - 6));
    ctx.fillRect(x + 8, ARENA_HEIGHT - Math.max(3, hBot - 6), 10, Math.max(3, hBot - 6));
  }

  for (let y = 0; y < ARENA_HEIGHT; y += 24) {
    const wLeft = 10 + Math.floor(rng() * 6);
    const wRight = 10 + Math.floor(rng() * 6);
    ctx.fillStyle = PALETTE.mossShadow;
    ctx.fillRect(0, y + 2, wLeft, 18);
    ctx.fillRect(ARENA_WIDTH - wRight, y + 4, wRight, 16);
    ctx.fillStyle = PALETTE.deepGrass;
    ctx.fillRect(0, y + 4, Math.max(4, wLeft - 3), 14);
    ctx.fillRect(ARENA_WIDTH - Math.max(4, wRight - 3), y + 6, Math.max(4, wRight - 3), 12);
    ctx.fillStyle = PALETTE.midnightInk;
    ctx.fillRect(0, y + 6, Math.max(3, wLeft - 6), 10);
    ctx.fillRect(ARENA_WIDTH - Math.max(3, wRight - 6), y + 8, Math.max(3, wRight - 6), 10);
  }

  // Woven pagar bambu silang (bamboo cross-fence) along edges, leaving openings at 4 roads
  for (let x = 12; x < ARENA_WIDTH - 12; x += 16) {
    if (Math.abs(x + 8 - POS_RONDA_CENTER.x) < 34) continue;
    for (const y of [10, ARENA_HEIGHT - 16]) {
      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(x, y, 16, 7);
      ctx.fillStyle = PALETTE.woodBamboo;
      ctx.fillRect(x, y + 1, 16, 2);
      ctx.fillRect(x, y + 4, 16, 2);
      ctx.fillRect(x + 2, y, 3, 7);
      ctx.fillRect(x + 10, y + 1, 2, 5);
      ctx.fillStyle = PALETTE.bambooLight;
      ctx.fillRect(x, y + 1, 16, 1);
      ctx.fillStyle = PALETTE.warmCream;
      ctx.fillRect(x + 3, y + 1, 1, 1);
      ctx.fillRect(x + 10, y + 4, 1, 1);
    }
  }

  for (let y = 12; y < ARENA_HEIGHT - 12; y += 16) {
    if (Math.abs(y + 8 - POS_RONDA_CENTER.y) < 32) continue;
    for (const x of [10, ARENA_WIDTH - 16]) {
      ctx.fillStyle = PALETTE.midnightInk;
      ctx.fillRect(x, y, 7, 16);
      ctx.fillStyle = PALETTE.woodBamboo;
      ctx.fillRect(x + 1, y, 2, 16);
      ctx.fillRect(x + 4, y, 2, 16);
      ctx.fillRect(x, y + 3, 7, 3);
      ctx.fillRect(x + 1, y + 10, 5, 2);
      ctx.fillStyle = PALETTE.bambooLight;
      ctx.fillRect(x + 1, y, 1, 16);
      ctx.fillStyle = PALETTE.warmCream;
      ctx.fillRect(x + 1, y + 4, 1, 1);
      ctx.fillRect(x + 4, y + 10, 1, 1);
    }
  }

  // Silhouetted perimeter kampung houses with terracotta genteng roofs & glowing warm windows
  for (const h of NORTH_HOUSES) {
    drawNorthHouse(ctx, h);
  }
  for (const h of SOUTH_HOUSES) {
    drawSouthHouse(ctx, h);
  }
  for (const h of WEST_HOUSES) {
    drawSideHouse(ctx, h, 'west');
  }
  for (const h of EAST_HOUSES) {
    drawSideHouse(ctx, h, 'east');
  }

  // Gapura RT 05 arches at North (800, 26) and South (800, 1176) road gates
  drawGapuraRT05(ctx, POS_RONDA_CENTER.x, 26);
  drawGapuraRT05(ctx, POS_RONDA_CENTER.x, 1176);

  // Soft ground canopy shadows anchored beneath every dynamic swaying banana_tree spot
  for (const tree of swayingTrees) {
    fillPixelEllipse(ctx, tree.x, tree.y + 8, 11, 5, PALETTE.deepVoid);
    fillPixelEllipse(ctx, tree.x, tree.y + 7, 9, 4, PALETTE.mossShadow);
  }
}

export function bakeKampungWorld(factory: CanvasFactory = defaultCanvasFactory): BakedWorld {
  const rng = createMulberry32(WORLD_SEED);
  const metadata = buildWorldMetadata(rng);

  const canvas = factory(ARENA_WIDTH, ARENA_HEIGHT);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      canvas,
      puddles: metadata.puddles,
      torches: metadata.torches,
      windowLights: metadata.windowLights,
      swayingTrees: metadata.swayingTrees,
    };
  }

  ctx.imageSmoothingEnabled = false;

  // 1. Base hue-shifted night grass turf
  drawBaseGrass(ctx, rng);

  // 2. Undulating organic crossroads dirt paths
  drawOrganicCrossroads(ctx, rng);

  // 3. 88px Pos Ronda courtyard plaza with stone curbing & stepping stones
  drawPosRondaCourtyard(ctx);

  // 4. 8 reflective night rain puddles near crossroads & plaza
  drawPuddles(ctx, metadata.puddles);

  // 5. Grounded stone/dirt pads beneath all 8 kampung torches
  drawTorchBases(ctx, metadata.torches);

  // 6. Sudut Keramat (weathered tombstones + kamboja petals in NE & SW corners)
  drawSudutKeramat(ctx, rng);

  // 7. Non-colliding kampung ground props (bamboo stacks & wild jasmine clusters)
  drawGroundProps(ctx, rng);

  // 8. Perimeter foliage, woven pagar bambu, terracotta houses, Gapura RT 05 & tree shadows
  drawPerimeterFoliageAndFence(ctx, rng, metadata.swayingTrees);

  return {
    canvas,
    puddles: metadata.puddles,
    torches: metadata.torches,
    windowLights: metadata.windowLights,
    swayingTrees: metadata.swayingTrees,
  };
}
