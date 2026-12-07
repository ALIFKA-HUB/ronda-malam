import {
  ENEMIES,
  PLAYABLE_BOUNDS,
  POS_RONDA_BOX,
  POS_RONDA_CENTER,
  WAVE_PHASES,
  type WavePhaseConfig,
} from './config';
import type { EnemyEntity, EnemyKind, GameEvent, WaveState } from './types';

const SPAWN_MIN_RING = 190;
const SPAWN_MAX_RING = 230;
const MIN_SAFE_DIST = 180;
const POS_RONDA_MARGIN = 18;

export function getWavePhase(elapsedSeconds: number): WavePhaseConfig {
  let active = WAVE_PHASES[0];
  for (let i = 0; i < WAVE_PHASES.length; i += 1) {
    if (elapsedSeconds >= WAVE_PHASES[i].startSec) {
      active = WAVE_PHASES[i];
    }
  }
  return active;
}

function isValidSpawnPoint(x: number, y: number, playerX: number, playerY: number): boolean {
  if (
    x < PLAYABLE_BOUNDS.minX ||
    x > PLAYABLE_BOUNDS.maxX ||
    y < PLAYABLE_BOUNDS.minY ||
    y > PLAYABLE_BOUNDS.maxY
  ) {
    return false;
  }
  if (Math.hypot(x - playerX, y - playerY) < MIN_SAFE_DIST) {
    return false;
  }
  if (
    x > POS_RONDA_BOX.minX - POS_RONDA_MARGIN &&
    x < POS_RONDA_BOX.maxX + POS_RONDA_MARGIN &&
    y > POS_RONDA_BOX.minY - POS_RONDA_MARGIN &&
    y < POS_RONDA_BOX.maxY + POS_RONDA_MARGIN
  ) {
    return false;
  }
  return true;
}

export function findSafeSpawnPoint(
  playerX: number,
  playerY: number,
  rng: () => number,
): { x: number; y: number } {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = SPAWN_MIN_RING + rng() * (SPAWN_MAX_RING - SPAWN_MIN_RING);
    const sx = playerX + Math.cos(angle) * dist;
    const sy = playerY + Math.sin(angle) * dist;
    if (isValidSpawnPoint(sx, sy, playerX, playerY)) {
      return { x: sx, y: sy };
    }
  }

  const towardCenter = Math.atan2(POS_RONDA_CENTER.y - playerY, POS_RONDA_CENTER.x - playerX);
  const fallbackDist = 205;
  for (let step = 0; step < 36; step += 1) {
    const sign = step % 2 === 0 ? 1 : -1;
    const offset = Math.ceil(step / 2) * (Math.PI / 18) * sign;
    const angle = towardCenter + offset;
    const sx = playerX + Math.cos(angle) * fallbackDist;
    const sy = playerY + Math.sin(angle) * fallbackDist;
    if (isValidSpawnPoint(sx, sy, playerX, playerY)) {
      return { x: sx, y: sy };
    }
  }

  return {
    x: playerX < POS_RONDA_CENTER.x ? playerX + 200 : playerX - 200,
    y: playerY < POS_RONDA_CENTER.y ? playerY + 200 : playerY - 200,
  };
}

function pickWeightedKind(
  weights: ReadonlyArray<{ kind: EnemyKind; weight: number }>,
  rng: () => number,
): EnemyKind {
  let total = 0;
  for (let i = 0; i < weights.length; i += 1) total += weights[i].weight;
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i].weight;
    if (roll <= 0) return weights[i].kind;
  }
  return weights[weights.length - 1].kind;
}

export function createEnemyEntity(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
): EnemyEntity {
  const cfg = ENEMIES[kind];
  const base: EnemyEntity = {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    dashVx: 0,
    dashVy: 0,
    isDashing: false,
    facingX: 1,
    hp: cfg.hp,
    maxHp: cfg.hp,
    radius: cfg.radius,
    contactDamage: cfg.contactDamage,
    hitFlashTimer: 0,
    slowTimer: 0,
    slowFactor: 0,
    aiTimer: kind === 'pocong' ? 0.6 : kind === 'pocong_merah' ? 0.45 : kind === 'kuntilanak' ? 1.8 : 0,
  };

  if (kind === 'genderuwo') {
    base.aiTimer = 3.0;
    base.bossState = {
      phase: 'CHASE',
      nextAttack: 'CHARGE',
      targetX: x,
      targetY: y,
      phaseDuration: 3.0,
      slamApplied: false,
    };
  }

  return base;
}

export function updateWaveDirector(params: {
  dt: number;
  elapsedSeconds: number;
  wave: WaveState;
  playerX: number;
  playerY: number;
  activeRegularCount: number;
  nextEntityId: () => number;
  rng: () => number;
}): { spawned: EnemyEntity[]; events: GameEvent[] } {
  const { dt, elapsedSeconds, wave, playerX, playerY, activeRegularCount, nextEntityId, rng } =
    params;

  const spawned: EnemyEntity[] = [];
  const events: GameEvent[] = [];
  const phase = getWavePhase(elapsedSeconds);

  if (phase.index !== wave.currentPhaseIndex) {
    wave.currentPhaseIndex = phase.index;
    events.push({ type: 'WAVE_PHASE', phaseIndex: phase.index, title: phase.title });
  }

  if (elapsedSeconds >= 210 && !wave.miniBossSpawned) {
    wave.miniBossSpawned = true;
    const pt = findSafeSpawnPoint(playerX, playerY, rng);
    spawned.push(createEnemyEntity(nextEntityId(), 'pocong_merah', pt.x, pt.y));
  }

  if (elapsedSeconds >= 270 && !wave.bossSpawned) {
    wave.bossSpawned = true;
    const pt = findSafeSpawnPoint(playerX, playerY, rng);
    spawned.push(createEnemyEntity(nextEntityId(), 'genderuwo', pt.x, pt.y));
    events.push({ type: 'BOSS_SPAWN', x: pt.x, y: pt.y });
  }

  wave.spawnTimer -= dt;
  if (wave.spawnTimer <= 0) {
    wave.spawnTimer += phase.interval;
    const batch =
      phase.minBatch + Math.floor(rng() * (phase.maxBatch - phase.minBatch + 1));
    let currentRegular = activeRegularCount;

    for (let i = 0; i < batch; i += 1) {
      if (currentRegular >= phase.cap) break;
      const kind = pickWeightedKind(phase.weights, rng);
      const pt = findSafeSpawnPoint(playerX, playerY, rng);
      spawned.push(createEnemyEntity(nextEntityId(), kind, pt.x, pt.y));
      currentRegular += 1;
    }
  }

  return { spawned, events };
}
