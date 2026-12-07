export interface SpatialEntity {
  x: number;
  y: number;
  radius?: number;
}

const ROW_STRIDE = 2048;

export class SpatialHashGrid<T extends SpatialEntity> {
  private readonly cellSize: number;
  private readonly maxEntityRadius: number;
  private readonly buckets = new Map<number, T[]>();
  private readonly activeKeys: number[] = [];

  constructor(cellSize = 48, maxEntityRadius = 16) {
    this.cellSize = cellSize;
    this.maxEntityRadius = maxEntityRadius;
  }

  clear(): void {
    for (let i = 0; i < this.activeKeys.length; i += 1) {
      const bucket = this.buckets.get(this.activeKeys[i]);
      if (bucket) {
        bucket.length = 0;
      }
    }
    this.activeKeys.length = 0;
  }

  insert(entity: T): void {
    const cx = Math.floor(entity.x / this.cellSize);
    const cy = Math.floor(entity.y / this.cellSize);
    const key = cx * ROW_STRIDE + cy;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    if (bucket.length === 0) {
      this.activeKeys.push(key);
    }
    bucket.push(entity);
  }

  query(x: number, y: number, radius: number, out: T[] = []): T[] {
    out.length = 0;
    const reach = radius + this.maxEntityRadius;
    const minCx = Math.floor((x - reach) / this.cellSize);
    const maxCx = Math.floor((x + reach) / this.cellSize);
    const minCy = Math.floor((y - reach) / this.cellSize);
    const maxCy = Math.floor((y + reach) / this.cellSize);

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      const baseKey = cx * ROW_STRIDE;
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const bucket = this.buckets.get(baseKey + cy);
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i += 1) {
          const item = bucket[i];
          const dx = item.x - x;
          const dy = item.y - y;
          const maxD = radius + (item.radius ?? 0);
          if (dx * dx + dy * dy <= maxD * maxD) {
            out.push(item);
          }
        }
      }
    }

    return out;
  }
}
