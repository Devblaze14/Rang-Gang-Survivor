import { enemyShot } from '../game/enemies.ts';
import type { Run } from '../game/run.ts';
import type { BossPart } from '../game/types.ts';
import { Boss } from './boss.ts';

const LANES = 8;
const STACK_HP = 550;

/** Level 2. Runs entirely on the beat: ring, ring, lanes flash, DROP, then his speakers smoke. */
export class DjDhamaka extends Boss {
  private beat = 0;
  private rebuilt = false;

  constructor(run: Run, x: number, y: number) {
    super('dj', x, y);
    this.y = run.level.arena.y + 235;
    this.addPart('main', 62);
    this.buildStacks();
  }

  get shielded(): boolean {
    return this.parts.some((p) => p.name.startsWith('stack') && p.alive);
  }

  private buildStacks(): void {
    this.parts = this.parts.filter((p) => p.alive);
    for (const side of [-1, 1]) {
      const s = this.addPart(side < 0 ? 'stackL' : 'stackR', 44, STACK_HP);
      s.x = this.x + side * 150;
      s.y = this.y + 34;
    }
  }

  protected override multiplier(part: BossPart): number {
    if (part.name !== 'main') return 1;
    return this.shielded ? 0 : super.multiplier(part);
  }

  protected override onPartBroken(run: Run, part: BossPart): void {
    run.paintPink(part.x, part.y, 90);
    run.emit({ t: 'puff', x: part.x, y: part.y, r: 80, color: this.def.color, count: 20 });
    run.emit({ t: 'freeze', ms: 60 });
    run.sound('boom');
  }

  protected think(run: Run): void {
    const main = this.parts[0]!;
    main.x = this.x;
    main.y = this.y;
    if (!this.rebuilt && this.share <= 0.5) {
      this.rebuilt = true;
      this.buildStacks();
      run.emit({ t: 'text', x: this.x, y: this.y - 110, text: 'Speakers rebuilt! Two rings now!', color: this.def.color });
      run.sound('boss');
    }
    if (this.weak && this.t > 2.5) this.weak = false;
    if (run.onBeat) this.onBeat(run);
  }

  /** Sixteen-beat phrase: four bars of four. */
  private onBeat(run: Run): void {
    const b = this.beat++ % 16;
    if (b === 0) this.go('rings');
    if (b === 0 || b === 4) this.ring(run);
    if (this.rebuilt && (b === 2 || b === 6)) this.ring(run);
    if (b === 6 && !this.rebuilt) this.notes(run);
    if (b === 8) {
      this.go('lanes');
      this.lanes(run);
    }
    if (b === 12) {
      // The drop itself is fired by the lane warnings; now he is open.
      this.go('smoke');
      this.weak = true;
      run.emit({ t: 'shake', power: 9 });
      run.sound('boom');
    }
  }

  private ring(run: Run): void {
    const p = run.player;
    const aim = Math.atan2(p.y - this.y, p.x - this.x);
    run.addRing({
      x: this.x, y: this.y, max: 1000, speed: 255, damage: 13 * run.level.dmgMul,
      gap: aim + run.rng.range(-0.75, 0.75), gapHalf: 0.42, color: this.def.color, cause: 'a Bass Ring',
    });
    run.sound('drum');
  }

  private notes(run: Run): void {
    const aim = Math.atan2(run.player.y - this.y, run.player.x - this.x);
    for (const off of [-0.35, 0, 0.35]) {
      enemyShot(run, this.x, this.y + 30, aim + off, 175, 9 * run.level.dmgMul, this.def.color, this.def.name, 11);
      run.shots.items[run.shots.items.length - 1]!.kind = 'note';
    }
  }

  private lanes(run: Run): void {
    const a = run.level.arena;
    const w = a.w / LANES;
    const odd = run.rng.int(2);
    const dur = run.beatLength * 4;
    for (let i = odd; i < LANES; i += 2) {
      const x = a.x + (i + 0.5) * w;
      run.warnLine(x, a.y, x, a.y + a.h, w / 2 - 5, dur, i % 4 < 2 ? this.def.color : '#0F9BFF', 'the Drop', 20 * run.level.dmgMul, () => {
        for (let k = 0; k < 9; k++) run.paintEnemy(x + run.rng.range(-20, 20), a.y + ((k + 0.5) / 9) * a.h, 46, this.def.color);
      });
    }
    run.emit({ t: 'text', x: this.x, y: this.y - 110, text: 'Drop the beat...', color: this.def.color });
    run.sound('warn');
  }
}
