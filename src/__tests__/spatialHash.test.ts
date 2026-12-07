import { describe, expect, it } from 'vitest';
import { createMulberry32 } from '../core/rng';
import { SpatialHashGrid } from '../core/spatialHash';

interface MockBody {
  id: number;
  x: number;
  y: number;
  radius: number;
}

describe('SpatialHashGrid', () => {
  it('returns 100% identical results to brute-force search across 250 random entities', () => {
    const rng = createMulberry32(9001);
    const grid = new SpatialHashGrid<MockBody>(48, 16);
    const entities: MockBody[] = [];

    for (let i = 0; i < 250; i += 1) {
      const entity: MockBody = {
        id: i,
        x: 16 + rng() * 1568,
        y: 16 + rng() * 1168,
        radius: i % 20 === 0 ? 13 : 6,
      };
      entities.push(entity);
      grid.insert(entity);
    }

    const scratch: MockBody[] = [];
    for (let q = 0; q < 50; q += 1) {
      const qx = rng() * 1600;
      const qy = rng() * 1200;
      const qr = 12 + rng() * 64;

      const expectedIds = entities
        .filter((e) => {
          const dx = e.x - qx;
          const dy = e.y - qy;
          const maxD = qr + e.radius;
          return dx * dx + dy * dy <= maxD * maxD;
        })
        .map((e) => e.id)
        .sort((a, b) => a - b);

      const actualIds = grid
        .query(qx, qy, qr, scratch)
        .map((e) => e.id)
        .sort((a, b) => a - b);

      expect(actualIds).toEqual(expectedIds);
    }
  });

  it('clears cleanly without retaining stale references', () => {
    const grid = new SpatialHashGrid<MockBody>(48, 16);
    grid.insert({ id: 1, x: 100, y: 100, radius: 6 });
    expect(grid.query(100, 100, 10)).toHaveLength(1);
    grid.clear();
    expect(grid.query(100, 100, 10)).toHaveLength(0);
  });
});
