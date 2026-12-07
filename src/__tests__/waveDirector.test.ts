import { describe, expect, it } from 'vitest';
import { PLAYABLE_BOUNDS } from '../core/config';
import { createMulberry32 } from '../core/rng';
import type { WaveState } from '../core/types';
import {
  createEnemyEntity,
  findSafeSpawnPoint,
  getWavePhase,
  updateWaveDirector,
} from '../core/waveDirector';

describe('waveDirector', () => {
  it('progresses wave phases cleanly at 0s, 65s, 130s, 210s, and 270s', () => {
    expect(getWavePhase(0).index).toBe(0);
    expect(getWavePhase(65).index).toBe(1);
    expect(getWavePhase(130).index).toBe(2);
    expect(getWavePhase(210).index).toBe(3);
    expect(getWavePhase(270).index).toBe(4);
  });

  it('spawns Mini-Boss Pocong Merah exactly once at 210s and Boss Genderuwo exactly once at 270s with BOSS_SPAWN event', () => {
    const rng = createMulberry32(777);
    let idSeq = 1;
    const wave: WaveState = {
      spawnTimer: 0,
      miniBossSpawned: false,
      bossSpawned: false,
      currentPhaseIndex: 0,
    };

    const at210 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 210,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 160,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at210.spawned.filter((e) => e.kind === 'pocong_merah')).toHaveLength(1);
    expect(wave.miniBossSpawned).toBe(true);

    const at215 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 215,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 160,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at215.spawned.filter((e) => e.kind === 'pocong_merah')).toHaveLength(0);

    const at270 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 270,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 45,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at270.spawned.filter((e) => e.kind === 'genderuwo')).toHaveLength(1);
    expect(at270.events.some((ev) => ev.type === 'BOSS_SPAWN')).toBe(true);

    const at280 = updateWaveDirector({
      dt: 0.05,
      elapsedSeconds: 280,
      wave,
      playerX: 800,
      playerY: 640,
      activeRegularCount: 45,
      nextEntityId: () => idSeq++,
      rng,
    });
    expect(at280.spawned.filter((e) => e.kind === 'genderuwo')).toHaveLength(0);
    expect(at280.events.some((ev) => ev.type === 'BOSS_SPAWN')).toBe(false);
  });

  it('always spawns >= 180px from player and inside [16, 1584] x [16, 1184] even in arena corners', () => {
    const rng = createMulberry32(2026);
    const positions = [
      { x: 800, y: 640 },
      { x: 16, y: 16 },
      { x: 1584, y: 16 },
      { x: 16, y: 1184 },
      { x: 1584, y: 1184 },
    ];

    for (const pos of positions) {
      for (let i = 0; i < 100; i += 1) {
        const pt = findSafeSpawnPoint(pos.x, pos.y, rng);
        expect(pt.x).toBeGreaterThanOrEqual(PLAYABLE_BOUNDS.minX);
        expect(pt.x).toBeLessThanOrEqual(PLAYABLE_BOUNDS.maxX);
        expect(pt.y).toBeGreaterThanOrEqual(PLAYABLE_BOUNDS.minY);
        expect(pt.y).toBeLessThanOrEqual(PLAYABLE_BOUNDS.maxY);
        const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
        expect(dist).toBeGreaterThanOrEqual(180);
      }
    }
  });

  it('initializes Boss Genderuwo with CHASE state and nextAttack CHARGE', () => {
    const boss = createEnemyEntity(10, 'genderuwo', 400, 300);
    expect(boss.hp).toBe(1400);
    expect(boss.radius).toBe(13);
    expect(boss.bossState?.phase).toBe('CHASE');
    expect(boss.bossState?.nextAttack).toBe('CHARGE');
  });
});
