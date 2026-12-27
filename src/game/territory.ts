import type { Rect } from '../data/levels.ts';

export const GROUND = { none: 0, pink: 1, enemy: 2, bleached: 3 } as const;
export type Ground = (typeof GROUND)[keyof typeof GROUND];

const CELL = 20;

/** Who owns each patch of ground. The pretty splats are drawn elsewhere; this grid drives the rules. */
export class Territory {
  readonly cols: number;
  readonly rows: number;
  private readonly cells: Uint8Array;
  private pinkCells = 0;

  constructor(w: number, h: number, fill: Ground = GROUND.none) {
    this.cols = Math.ceil(w / CELL);
    this.rows = Math.ceil(h / CELL);
    this.cells = new Uint8Array(this.cols * this.rows).fill(fill);
  }

  at(x: number, y: number): Ground {
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return GROUND.none;
    return this.cells[r * this.cols + c] as Ground;
  }

  private set(i: number, owner: Ground): void {
    const old = this.cells[i];
    if (old === owner) return;
    if (old === GROUND.pink) this.pinkCells--;
    if (owner === GROUND.pink) this.pinkCells++;
    this.cells[i] = owner;
  }

  /** Paints a circle. With `only`, just the cells that owner held change hands. */
  paint(x: number, y: number, radius: number, owner: Ground, only?: Ground): void {
    const c0 = Math.max(0, Math.floor((x - radius) / CELL));
    const c1 = Math.min(this.cols - 1, Math.floor((x + radius) / CELL));
    const r0 = Math.max(0, Math.floor((y - radius) / CELL));
    const r1 = Math.min(this.rows - 1, Math.floor((y + radius) / CELL));
    for (let r = r0; r <= r1; r++) {
      const dy = (r + 0.5) * CELL - y;
      for (let c = c0; c <= c1; c++) {
        const dx = (c + 0.5) * CELL - x;
        const i = r * this.cols + c;
        if (dx * dx + dy * dy <= radius * radius && (only === undefined || this.cells[i] === only)) {
          this.set(i, owner);
        }
      }
    }
  }

  fill(owner: Ground): void {
    this.cells.fill(owner);
    this.pinkCells = owner === GROUND.pink ? this.cells.length : 0;
  }

  /** Share of the whole map that is pink, 0 to 1. */
  get pinkShare(): number {
    return this.pinkCells / this.cells.length;
  }

  pinkShareIn(area: Rect): number {
    const c0 = Math.max(0, Math.floor(area.x / CELL));
    const c1 = Math.min(this.cols, Math.ceil((area.x + area.w) / CELL));
    const r0 = Math.max(0, Math.floor(area.y / CELL));
    const r1 = Math.min(this.rows, Math.ceil((area.y + area.h) / CELL));
    let pink = 0;
    for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) if (this.cells[r * this.cols + c] === GROUND.pink) pink++;
    }
    return pink / Math.max(1, (c1 - c0) * (r1 - r0));
  }
}
