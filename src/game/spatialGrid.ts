import type { Enemy } from './types.ts';

const CELL = 80;

/** Buckets enemies by position so hits and crowding only look at neighbours. */
export class SpatialGrid {
  private readonly cols: number;
  private readonly rows: number;
  private readonly cells: Enemy[][];
  /** Cells that hold somebody, so clearing does not visit the whole map. */
  private readonly used: Enemy[][] = [];

  constructor(w: number, h: number) {
    this.cols = Math.ceil(w / CELL) + 2;
    this.rows = Math.ceil(h / CELL) + 2;
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
  }

  private col(x: number): number {
    return Math.max(0, Math.min(this.cols - 1, Math.floor(x / CELL) + 1));
  }

  private row(y: number): number {
    return Math.max(0, Math.min(this.rows - 1, Math.floor(y / CELL) + 1));
  }

  rebuild(enemies: readonly Enemy[]): void {
    for (const c of this.used) c.length = 0;
    this.used.length = 0;
    for (const e of enemies) {
      if (!e.alive) continue;
      const cell = this.cells[this.row(e.y) * this.cols + this.col(e.x)] as Enemy[];
      if (cell.length === 0) this.used.push(cell);
      cell.push(e);
    }
  }

  /** Calls `visit` for every living enemy whose body touches the circle. */
  near(x: number, y: number, r: number, visit: (e: Enemy) => void): void {
    const pad = r + 60;
    const c1 = this.col(x + pad);
    const r1 = this.row(y + pad);
    for (let row = this.row(y - pad); row <= r1; row++) {
      for (let col = this.col(x - pad); col <= c1; col++) {
        for (const e of this.cells[row * this.cols + col] as Enemy[]) {
          const dx = e.x - x;
          const dy = e.y - y;
          const reach = r + e.r;
          if (e.alive && dx * dx + dy * dy < reach * reach) visit(e);
        }
      }
    }
  }
}
