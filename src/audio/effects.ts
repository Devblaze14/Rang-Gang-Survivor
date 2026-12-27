import type { SoundId } from '../game/types.ts';
import { hiss, tone, type AudioEngine, type Hiss, type Tone } from './engine.ts';

const MAX_SAME = 6;

/** Shortest time between two starts of the same sound, so crowds do not turn into noise. */
const GAP: Partial<Record<SoundId, number>> = { hit: 0.045, crit: 0.06, xp: 0.035, hose: 0.18, burst: 0.05, block: 0.08, enemyShot: 0.06, splash: 0.05 };

type Play = (t: (o: Tone) => void, h: (o: Hiss) => void, now: number) => void;

const r = (k: number): number => 1 + (Math.random() - 0.5) * k;

const SOUNDS: Record<SoundId, Play> = {
  pichkari: (t, h) => { h({ time: 0.09, gain: 0.16, freq: 2400 * r(0.2), to: 900, q: 1.4 }); t({ type: 'triangle', from: 760 * r(0.1), to: 330, time: 0.07, gain: 0.07 }); },
  shotgun: (t, h) => { h({ time: 0.22, gain: 0.42, freq: 900, to: 260, q: 0.6 }); t({ from: 170, to: 60, time: 0.16, gain: 0.26 }); },
  mortar: (t) => { t({ from: 210, to: 520, time: 0.14, gain: 0.2 }); t({ type: 'triangle', from: 105, to: 60, time: 0.12, gain: 0.2 }); },
  hose: (_t, h) => { h({ time: 0.16, gain: 0.05, freq: 1500, to: 1100, q: 2 }); },
  drum: (t, h) => { t({ from: 150, to: 52, time: 0.32, gain: 0.55 }); h({ time: 0.05, gain: 0.2, freq: 1400 }); },
  gujiya: (t) => { t({ type: 'triangle', from: 420, to: 840, time: 0.11, gain: 0.12 }); },
  rocket: (t, h) => { h({ time: 0.4, gain: 0.2, freq: 500, to: 2600, q: 1.2 }); t({ type: 'sawtooth', from: 130, to: 420, time: 0.3, gain: 0.06 }); },
  hit: (t, h) => { h({ time: 0.045, gain: 0.13, freq: 1800 * r(0.4), q: 1.2 }); t({ from: 300 * r(0.3), to: 150, time: 0.05, gain: 0.09 }); },
  crit: (t, h) => { h({ time: 0.07, gain: 0.2, freq: 2600 }); t({ type: 'square', from: 880, to: 1320, time: 0.08, gain: 0.06 }); },
  burst: (t, h) => { h({ time: 0.14, gain: 0.24, freq: 1100 * r(0.3), to: 420, q: 0.8 }); t({ from: 480 * r(0.2), to: 960, time: 0.1, gain: 0.13 }); },
  bigBurst: (t, h, n) => { h({ time: 0.4, gain: 0.45, freq: 800, to: 180, q: 0.6 }); t({ from: 130, to: 42, time: 0.35, gain: 0.45 }); [523, 659, 784].forEach((f, i) => t({ type: 'triangle', from: f, time: 0.14, gain: 0.12, at: n + i * 0.06 })); },
  hurt: (t, h) => { t({ type: 'triangle', from: 330, to: 120, time: 0.2, gain: 0.34 }); h({ time: 0.12, gain: 0.26, freq: 700, to: 300 }); },
  xp: (t) => { t({ from: 900 * r(0.25), to: 1500, time: 0.06, gain: 0.06 }); },
  coin: (t, _h, n) => { t({ type: 'square', from: 988, time: 0.06, gain: 0.05 }); t({ type: 'square', from: 1319, time: 0.16, gain: 0.05, at: n + 0.055 }); },
  heal: (t, _h, n) => [523, 659, 784].forEach((f, i) => t({ from: f, time: 0.2, gain: 0.14, at: n + i * 0.07 })),
  levelUp: (t, _h, n) => [523, 659, 784, 1047].forEach((f, i) => t({ type: 'triangle', from: f, time: 0.22, gain: 0.17, at: n + i * 0.065 })),
  blast: (t, h) => { h({ time: 0.6, gain: 0.6, freq: 1800, to: 160, q: 0.5 }); t({ from: 190, to: 38, time: 0.5, gain: 0.6 }); },
  splash: (t, h) => { h({ time: 0.22, gain: 0.3, freq: 1500, to: 380, q: 0.7 }); t({ from: 260, to: 90, time: 0.12, gain: 0.15 }); },
  warn: (t, _h, n) => [0, 0.14].forEach((d) => t({ type: 'square', from: 660, time: 0.09, gain: 0.07, at: n + d })),
  slam: (t, h) => { t({ from: 120, to: 32, time: 0.45, gain: 0.7 }); h({ time: 0.25, gain: 0.35, freq: 400, to: 120 }); },
  enemyShot: (t) => { t({ type: 'triangle', from: 380 * r(0.2), to: 230, time: 0.08, gain: 0.08 }); },
  scooty: (t, _h, n) => { t({ type: 'square', from: 587, time: 0.09, gain: 0.07 }); t({ type: 'square', from: 587, time: 0.12, gain: 0.07, at: n + 0.12 }); },
  boom: (t, h) => { h({ time: 0.45, gain: 0.5, freq: 700, to: 110, q: 0.5 }); t({ from: 150, to: 34, time: 0.4, gain: 0.5 }); },
  train: (t, _h, n) => [0, 0.45].forEach((d) => { for (const f of [311, 370, 466]) t({ type: 'sawtooth', from: f, time: 0.4, gain: 0.07, at: n + d, attack: 0.04 }); }),
  bubble: (t, _h, n) => [0, 0.05, 0.1].forEach((d, i) => t({ from: 420 + i * 160, to: 900 + i * 200, time: 0.07, gain: 0.1, at: n + d })),
  horn: (t, _h, n) => [0, 0.2].forEach((d) => { for (const f of [349, 440]) t({ type: 'sawtooth', from: f, time: 0.17, gain: 0.09, at: n + d, attack: 0.02 }); }),
  chappal: (t, h) => { h({ time: 0.5, gain: 0.14, freq: 500, to: 1600, q: 3 }); t({ type: 'triangle', from: 260, to: 520, time: 0.3, gain: 0.12 }); },
  block: (t) => { t({ type: 'square', from: 1500 * r(0.1), to: 1100, time: 0.05, gain: 0.05 }); },
  boss: (t, h, n) => { [98, 98, 131].forEach((f, i) => t({ type: 'sawtooth', from: f, time: 0.32, gain: 0.22, at: n + i * 0.2, attack: 0.02 })); h({ time: 0.8, gain: 0.25, freq: 200, to: 2400 }); },
  win: (t, h, n) => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => t({ type: 'triangle', from: f, time: 0.32, gain: 0.22, at: n + i * 0.11 })); h({ time: 0.9, gain: 0.3, freq: 1200, to: 5000 }); },
  lose: (t, _h, n) => [440, 392, 349, 262].forEach((f, i) => t({ type: 'triangle', from: f, to: f * 0.94, time: 0.34, gain: 0.22, at: n + i * 0.2 })),
  chest: (t, _h, n) => [659, 831, 988, 1319].forEach((f, i) => t({ type: 'square', from: f, time: 0.16, gain: 0.07, at: n + i * 0.07 })),
  click: (t) => { t({ type: 'triangle', from: 620, to: 880, time: 0.06, gain: 0.14 }); },
  jingle: (t, _h, n) => [784, 988, 1175, 988, 1319].forEach((f, i) => t({ from: f, time: 0.2, gain: 0.11, at: n + i * 0.1 })),
  helper: (t, _h, n) => [392, 523, 659, 784].forEach((f, i) => t({ type: 'square', from: f, time: 0.14, gain: 0.08, at: n + i * 0.05 })),
};

export class SoundEffects {
  private readonly audio: AudioEngine;
  private readonly recent = new Map<SoundId, number[]>();

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  play(id: SoundId): void {
    const { ctx, effects, noise } = this.audio;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const starts = (this.recent.get(id) ?? []).filter((t) => now - t < 0.4);
    const last = starts[starts.length - 1];
    if (starts.length >= MAX_SAME || (last !== undefined && now - last < (GAP[id] ?? 0.02))) return;
    starts.push(now);
    this.recent.set(id, starts);
    SOUNDS[id]((o) => tone(ctx, effects, o), (o) => hiss(ctx, effects, noise, o), now);
  }
}
