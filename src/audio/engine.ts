import type { Settings } from '../systems/storage.ts';

/** Web Audio set-up shared by music and effects. Everything is synthesised; there are no sound files. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  music!: GainNode;
  effects!: GainNode;
  noise!: AudioBuffer;
  private duck = 1;
  private settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  /** Browsers only allow sound after a click, key or touch. */
  start(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.connect(ctx.destination);
    this.music = ctx.createGain();
    this.effects = ctx.createGain();
    this.music.connect(limiter);
    this.effects.connect(limiter);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.apply(this.settings);
  }

  apply(s: Settings): void {
    this.settings = s;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(s.muted ? 0 : s.music * 0.5 * this.duck, t, 0.06);
    this.effects.gain.setTargetAtTime(s.muted ? 0 : s.effects * 0.7, t, 0.02);
  }

  /** Quieter music behind menus. */
  setDuck(k: number): void {
    if (k === this.duck) return;
    this.duck = k;
    this.apply(this.settings);
  }

  hidden(hidden: boolean): void {
    if (!this.ctx) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }
}

export interface Tone {
  type?: OscillatorType;
  from: number;
  to?: number;
  at?: number;
  time: number;
  gain: number;
  attack?: number;
}

export function tone(ctx: AudioContext, out: AudioNode, o: Tone): void {
  const t = o.at ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.from, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain, t + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.time);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + o.time + 0.02);
}

export interface Hiss { at?: number; time: number; gain: number; freq: number; to?: number; q?: number; type?: BiquadFilterType }

export function hiss(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, o: Hiss): void {
  const t = o.at ?? ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(o.gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.time);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + o.time + 0.02);
}
