import { describe, expect, it } from 'vitest';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CHARACTERS,
  POS_RONDA_BOX,
  WEAPONS,
  xpRequired,
} from '../core/config';
import { createMulberry32 } from '../core/rng';

describe('core config & seeded RNG', () => {
  it('computes exact GDD XP thresholds for levels 1, 2, and 5', () => {
    expect(xpRequired(1)).toBe(10);
    expect(xpRequired(2)).toBe(21);
    expect(xpRequired(5)).toBe(61);
  });

  it('defines arena bounds and Pos Ronda collider matching GDD', () => {
    expect(ARENA_WIDTH).toBe(1600);
    expect(ARENA_HEIGHT).toBe(1200);
    expect(POS_RONDA_BOX).toEqual({ minX: 776, maxX: 824, minY: 580, maxY: 620 });
  });

  it('configures 3 distinct starter characters and Lv1-5 weapon progression', () => {
    expect(CHARACTERS.hansip.baseHp).toBe(120);
    expect(CHARACTERS.hansip.knockbackMult).toBeCloseTo(1.1);
    expect(CHARACTERS.jamu.baseSpeed).toBe(78);
    expect(CHARACTERS.anakkos.baseCooldownMult).toBeCloseTo(0.9);
    expect(CHARACTERS.anakkos.baseMagnetRadius).toBeCloseTo(33.6);

    for (const weapon of Object.values(WEAPONS)) {
      expect(weapon.levels).toHaveLength(5);
      for (let i = 1; i < weapon.levels.length; i += 1) {
        expect(weapon.levels[i].damage).toBeGreaterThanOrEqual(weapon.levels[i - 1].damage);
      }
    }
  });

  it('produces deterministic sequence with createMulberry32', () => {
    const a = createMulberry32(123456);
    const b = createMulberry32(123456);
    const seqA = [a(), a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
