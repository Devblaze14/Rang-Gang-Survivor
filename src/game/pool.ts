/** Active list plus a free list, so busy waves do not allocate. */
export class Pool<T extends { alive: boolean }> {
  readonly items: T[] = [];
  private readonly free: T[] = [];
  private readonly create: () => T;

  constructor(create: () => T) {
    this.create = create;
  }

  spawn(): T {
    const item = this.free.pop() ?? this.create();
    item.alive = true;
    this.items.push(item);
    return item;
  }

  /** Return finished items to the free list. */
  sweep(): void {
    let keep = 0;
    for (const item of this.items) {
      if (item.alive) this.items[keep++] = item;
      else this.free.push(item);
    }
    this.items.length = keep;
  }

  clear(): void {
    for (const item of this.items) item.alive = false;
    this.sweep();
  }
}
