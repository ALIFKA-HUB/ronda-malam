import { describe, expect, it } from 'vitest';
import { MAX_GEMS, POS_RONDA_BOX } from '../core/config';
import { GameEngine, resolveCircleAABB } from '../core/gameEngine';
import { createMulberry32 } from '../core/rng';
import type { StorageLike } from '../core/saveStore';
import type { WeaponId } from '../core/types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

describe('GameEngine', () => {
  it('enforces 0.50s i-frames so overlapping enemies only damage once in 0.1s', () => {
    const engine = new GameEngine({ rng: createMulberry32(1), storage: createMemoryStorage() });
    engine.startRun('hansip');
    const hpStart = engine.getSnapshot().player.hp;

    engine.debugSpawnEnemy('tuyul', 800, 640);
    engine.debugSpawnEnemy('tuyul', 802, 640);

    engine.update(0.05, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().player.hp).toBe(hpStart - 8);

    engine.update(0.05, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().player.hp).toBe(hpStart - 8);
  });

  it('pushes circular entities out of Pos Ronda AABB along shortest penetration axis', () => {
    const out = resolveCircleAABB(800, 616, 6, POS_RONDA_BOX);
    expect(out.y).toBeGreaterThanOrEqual(POS_RONDA_BOX.maxY + 6 - 0.001);
  });

  it('normalizes diagonal movement speed to match cardinal speed', () => {
    const cardinalEngine = new GameEngine({
      rng: createMulberry32(5),
      storage: createMemoryStorage(),
    });
    cardinalEngine.startRun('jamu');
    const startX = cardinalEngine.getSnapshot().player.x;
    const startY = cardinalEngine.getSnapshot().player.y;
    cardinalEngine.update(0.05, { moveX: 1, moveY: 0 });
    const cardinalDist = Math.hypot(
      cardinalEngine.getSnapshot().player.x - startX,
      cardinalEngine.getSnapshot().player.y - startY,
    );

    const diagEngine = new GameEngine({
      rng: createMulberry32(5),
      storage: createMemoryStorage(),
    });
    diagEngine.startRun('jamu');
    diagEngine.update(0.05, { moveX: 1, moveY: 1 });
    const diagDist = Math.hypot(
      diagEngine.getSnapshot().player.x - startX,
      diagEngine.getSnapshot().player.y - startY,
    );

    expect(diagDist).toBeCloseTo(cardinalDist, 4);
  });

  it('damages and kills enemies across all 4 auto-attack weapons', () => {
    const weapons: WeaponId[] = ['pentungan', 'aura_garam', 'sandal', 'ketapel'];
    for (const weapon of weapons) {
      const engine = new GameEngine({ rng: createMulberry32(99), storage: createMemoryStorage() });
      engine.startRun('hansip');
      const snap = engine.getSnapshot();
      snap.player.weapons = { [weapon]: 2 };
      snap.player.weaponTimers = { [weapon]: 0 };

      const target = engine.debugSpawnEnemy('tuyul', 824, 640);
      target.hp = 12;

      let sawHit = false;
      let sawKill = false;
      for (let i = 0; i < 40; i += 1) {
        const events = engine.update(0.05, { moveX: 0, moveY: 0 });
        if (events.some((e) => e.type === 'HIT_ENEMY')) sawHit = true;
        if (events.some((e) => e.type === 'ENEMY_KILLED')) sawKill = true;
        if (sawKill) break;
      }

      expect(sawHit).toBe(true);
      expect(sawKill).toBe(true);
    }
  });

  it('drops Peti Ronda on Pocong Merah kill and preserves XP carry-over across multi-level-up', () => {
    const engine = new GameEngine({ rng: createMulberry32(55), storage: createMemoryStorage() });
    engine.startRun('hansip');

    const miniBoss = engine.debugSpawnEnemy('pocong_merah', 834, 640);
    miniBoss.hp = 1;
    engine.update(0.05, { moveX: 0, moveY: 0 });
    const chest = engine.getSnapshot().pickups.find((p) => p.kind === 'PETI_RONDA');
    expect(chest).toBeDefined();
    expect(chest?.xpValue).toBe(50);
    expect(chest?.healValue).toBe(40);

    // Move chest onto player to collect it and verify multi-level-up XP carry-over
    chest!.x = engine.getSnapshot().player.x;
    chest!.y = engine.getSnapshot().player.y;

    engine.update(0.016, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().status).toBe('LEVEL_UP');
    expect(engine.getSnapshot().player.level).toBe(2);
    expect(engine.getSnapshot().player.xp).toBe(40);

    engine.selectUpgrade(0);
    expect(engine.getSnapshot().status).toBe('PLAYING');

    engine.update(0.016, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().status).toBe('LEVEL_UP');
    expect(engine.getSnapshot().player.level).toBe(3);
    expect(engine.getSnapshot().player.xp).toBe(19);
  });

  it('merges 150 XP gems down to <= 120 while conserving exact 300 total XP', () => {
    const engine = new GameEngine({ rng: createMulberry32(12), storage: createMemoryStorage() });
    engine.startRun('hansip');

    for (let i = 0; i < 150; i += 1) {
      engine.debugSpawnPickup({
        kind: 'XP_GEM',
        x: 200 + (i % 30) * 10,
        y: 200 + Math.floor(i / 30) * 10,
        xpValue: 2,
        healValue: 0,
        magnetized: false,
        spawnAge: 100 - i * 0.5,
      });
    }

    engine.update(0.016, { moveX: 0, moveY: 0 });
    const gems = engine.getSnapshot().pickups.filter((p) => p.kind === 'XP_GEM');
    const totalXp = gems.reduce((acc, g) => acc + g.xpValue, 0);

    expect(gems.length).toBeLessThanOrEqual(MAX_GEMS);
    expect(totalXp).toBe(300);
  });

  it('runs Boss Genderuwo Chase -> Charge -> Chase -> Ground Slam cycle with BOSS_SLAM event', () => {
    const engine = new GameEngine({ rng: createMulberry32(88), storage: createMemoryStorage() });
    engine.startRun('hansip');
    const snap = engine.getSnapshot();
    snap.player.hp = 9999;
    snap.player.maxHp = 9999;
    snap.player.weapons = {};

    const boss = engine.debugSpawnEnemy('genderuwo', 960, 640);
    const phasesSeen = new Set<string>();
    let sawBossSlam = false;

    for (let i = 0; i < 200; i += 1) {
      const events = engine.update(0.05, { moveX: 0, moveY: 0 });
      if (boss.bossState) phasesSeen.add(boss.bossState.phase);
      if (events.some((e) => e.type === 'BOSS_SLAM')) sawBossSlam = true;
    }

    expect(phasesSeen.has('CHASE')).toBe(true);
    expect(phasesSeen.has('CHARGE_TELEGRAPH')).toBe(true);
    expect(phasesSeen.has('CHARGING')).toBe(true);
    expect(phasesSeen.has('SLAM_TELEGRAPH')).toBe(true);
    expect(phasesSeen.has('SLAM_SHOCKWAVE')).toBe(true);
    expect(sawBossSlam).toBe(true);
  });

  it('supports Boss overtime past 05:00 and triggers VICTORY + totalWins increment on Boss kill', () => {
    const storage = createMemoryStorage();
    const engine = new GameEngine({ rng: createMulberry32(33), storage });
    engine.startRun('hansip');
    engine.debugSetElapsedSeconds(305);

    const boss = engine.debugSpawnEnemy('genderuwo', 800, 700);
    engine.update(0.016, { moveX: 0, moveY: 0 });
    expect(engine.getSnapshot().status).toBe('PLAYING');

    boss.hp = 1;
    let victoryEvent = false;
    for (let i = 0; i < 30; i += 1) {
      const events = engine.update(0.05, { moveX: 0, moveY: 0 });
      if (events.some((e) => e.type === 'VICTORY')) {
        victoryEvent = true;
        break;
      }
    }

    expect(victoryEvent).toBe(true);
    expect(engine.getSnapshot().status).toBe('VICTORY');
    expect(engine.getSnapshot().save.totalWins).toBe(1);
  });

  it('handles PAUSED, quitToMenu, toggleMute, and GAME_OVER state transitions cleanly', () => {
    const storage = createMemoryStorage();
    const engine = new GameEngine({ rng: createMulberry32(77), storage });
    expect(engine.getSnapshot().status).toBe('CHAR_SELECT');
    expect(engine.toggleMute()).toBe(true);
    expect(engine.getSnapshot().save.muted).toBe(true);

    engine.startRun('anakkos');
    expect(engine.getSnapshot().status).toBe('PLAYING');

    engine.pause();
    expect(engine.getSnapshot().status).toBe('PAUSED');
    const pausedTime = engine.getSnapshot().elapsedSeconds;
    expect(engine.update(0.05, { moveX: 1, moveY: 0 })).toEqual([]);
    expect(engine.getSnapshot().elapsedSeconds).toBe(pausedTime);

    engine.resume();
    expect(engine.getSnapshot().status).toBe('PLAYING');

    engine.getSnapshot().player.hp = 8;
    engine.debugSpawnEnemy('pocong', 800, 640);
    const events = engine.update(0.05, { moveX: 0, moveY: 0 });
    expect(events.some((e) => e.type === 'GAME_OVER')).toBe(true);
    expect(engine.getSnapshot().status).toBe('GAME_OVER');

    engine.quitToMenu();
    expect(engine.getSnapshot().status).toBe('CHAR_SELECT');
    expect(engine.getSnapshot().enemies).toHaveLength(0);
  });

  it('simulates 600 ticks of 200 enemies + 4 Lv5 weapons under 4ms/tick budget', () => {
    const rng = createMulberry32(404);
    const engine = new GameEngine({ rng, storage: createMemoryStorage() });
    engine.startRun('hansip');
    const snap = engine.getSnapshot();
    snap.player.hp = 999999;
    snap.player.maxHp = 999999;
    snap.player.weapons = { pentungan: 5, aura_garam: 5, sandal: 5, ketapel: 5 };
    snap.player.passives = { refleks_ronda: 5, sendal_lari: 5, kantong_magnet: 2 };

    for (let i = 0; i < 200; i += 1) {
      const angle = (i / 200) * Math.PI * 2;
      const dist = 200 + (i % 5) * 35;
      const enemy = engine.debugSpawnEnemy(
        i % 3 === 0 ? 'kuntilanak' : i % 2 === 0 ? 'pocong' : 'tuyul',
        800 + Math.cos(angle) * dist,
        640 + Math.sin(angle) * dist,
      );
      enemy.hp = 99999;
    }

    for (let i = 0; i < 120; i += 1) {
      engine.debugSpawnPickup({
        kind: 'XP_GEM',
        x: 100 + (i % 20) * 12,
        y: 100 + Math.floor(i / 20) * 12,
        xpValue: 2,
        healValue: 0,
        magnetized: false,
        spawnAge: 1,
      });
    }

    const start = performance.now();
    for (let tick = 0; tick < 600; tick += 1) {
      if (engine.getSnapshot().status === 'LEVEL_UP') {
        engine.selectUpgrade(0);
      }
      engine.update(1 / 60, { moveX: 0.7, moveY: -0.7 });
    }
    const elapsedMs = performance.now() - start;
    const avgMsPerTick = elapsedMs / 600;
    expect(avgMsPerTick).toBeLessThan(4);
  });
});
