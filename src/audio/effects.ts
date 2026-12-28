import type { SoundId } from '../game/types.ts';
import type { AudioEngine } from './engine.ts';

const MAX_SAME = 6;

/** Shortest time between two starts of the same sound, so crowds do not turn into noise. */
const GAP: Partial<Record<SoundId, number>> = { hit: 0.045, crit: 0.06, xp: 0.035, hose: 0.18, burst: 0.05, block: 0.08, enemyShot: 0.06, splash: 0.05 };

/** How far the pitch may wander, so sounds heard all the time do not repeat exactly. */
const WANDER: Partial<Record<SoundId, number>> = { pichkari: 0.12, hit: 0.2, burst: 0.14, xp: 0.16, enemyShot: 0.14, hose: 0.1, splash: 0.12, block: 0.1, shotgun: 0.08, mortar: 0.08 };

/** Plays the recorded effects. */
export class SoundEffects {
  private readonly audio: AudioEngine;
  private readonly recent = new Map<SoundId, number[]>();

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  play(id: SoundId): void {
    const { ctx, effects, clips } = this.audio;
    const variants = clips.get(id);
    if (!ctx || ctx.state !== 'running' || !variants) return;
    const now = ctx.currentTime;
    const starts = (this.recent.get(id) ?? []).filter((t) => now - t < 0.4);
    const last = starts[starts.length - 1];
    if (starts.length >= MAX_SAME || (last !== undefined && now - last < (GAP[id] ?? 0.02))) return;
    starts.push(now);
    this.recent.set(id, starts);
    const source = ctx.createBufferSource();
    source.buffer = variants[Math.floor(Math.random() * variants.length)]!;
    source.playbackRate.value = 1 + (Math.random() - 0.5) * (WANDER[id] ?? 0);
    source.connect(effects);
    source.start();
  }
}
