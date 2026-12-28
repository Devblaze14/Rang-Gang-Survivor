import type { AudioEngine } from './engine.ts';

export type Mood = 'menu' | 'wave' | 'boss' | 'win' | 'off';

/** Seconds of the loop that each file repeats before and after it. Must match `PAD` in scripts/audio/build.py. */
const PAD = 0.25;
const FADE = 0.05;
/** The ear forgives this much between the drums and the game's beat. */
const SLACK = 0.05;

/** Plays one looping track at a time: each level has a tune, and its boss a harder arrangement of it. */
export class Music {
  private readonly audio: AudioEngine;
  private wanted = '';
  private bpm = 100;
  private playing: { name: string; source: AudioBufferSourceNode; gain: GainNode; began: number; length: number } | null = null;

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  play(level: number, mood: Mood, bpm: number): void {
    this.wanted = mood === 'off' ? '' : mood === 'wave' ? `music-${level + 1}` : mood === 'boss' ? `music-${level + 1}-boss` : `music-${mood}`;
    this.bpm = bpm;
  }

  /** Pulls the music onto the game's own beat, so "the Drop" lands with the drums. */
  sync(beat: number): void {
    const { ctx } = this.audio;
    const now = this.playing;
    if (!ctx || ctx.state !== 'running' || !now || now.name !== this.wanted) return;
    const bar = 240 / this.bpm;
    const at = ctx.currentTime - now.began;
    // Only the place inside the bar matters; the shorter way round is the smaller jump.
    let off = (((beat * 60) / this.bpm - at) % bar + bar) % bar;
    if (off > bar / 2) off -= bar;
    if (Math.abs(off) > SLACK) this.begin(ctx, now.name, at + off);
  }

  /** Called every frame: starts, swaps and stops tracks as soon as they are ready. */
  update(): void {
    const { ctx } = this.audio;
    if (!ctx || ctx.state !== 'running' || this.wanted === (this.playing?.name ?? '')) return;
    if (this.wanted === '') this.stop(ctx);
    else if (this.audio.track(this.wanted)) this.begin(ctx, this.wanted, 0);
    else this.stop(ctx);
  }

  private begin(ctx: AudioContext, name: string, from: number): void {
    const buffer = this.playing?.name === name ? this.playing.source.buffer : this.audio.track(name);
    if (!buffer) return;
    this.stop(ctx);
    const length = buffer.duration - 2 * PAD;
    const at = ((from % length) + length) % length;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = PAD;
    source.loopEnd = PAD + length;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE);
    source.connect(gain).connect(this.audio.music);
    source.start(0, PAD + at);
    this.playing = { name, source, gain, began: ctx.currentTime - at, length };
  }

  private stop(ctx: AudioContext): void {
    if (!this.playing) return;
    const { source, gain } = this.playing;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 2);
    source.stop(ctx.currentTime + FADE * 5);
    this.playing = null;
  }
}
