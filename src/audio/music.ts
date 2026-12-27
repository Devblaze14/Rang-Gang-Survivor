import { hiss, tone, type AudioEngine } from './engine.ts';

/**
 * Original music, generated bar by bar. Each level has its own scale and tune; bosses play a faster,
 * darker variation of the level's tune. Numbers are scale steps, `null` is a rest.
 */
interface Song { root: number; scale: readonly number[]; tune: readonly (number | null)[]; bass: readonly number[] }

const _ = null;
const SONGS: readonly Song[] = [
  { // Mohalla Gully: sunny and skipping
    root: 293.66, scale: [0, 2, 4, 5, 7, 9, 10],
    tune: [0, _, 2, 4, _, 4, 3, 2, 4, _, 5, 4, 2, _, 0, _, 0, _, 2, 4, _, 5, 7, 5, 4, 3, 2, 1, 0, _, _, _],
    bass: [0, 0, 3, 4],
  },
  { // Rang Bazaar: busy, haggling back and forth
    root: 261.63, scale: [0, 1, 4, 5, 7, 8, 11],
    tune: [4, 4, _, 3, 4, _, 5, 4, 3, _, 2, 3, _, 1, 0, _, 2, 2, _, 1, 2, _, 3, 4, 5, 4, 3, 2, 1, _, 0, _],
    bass: [0, 1, 0, 1],
  },
  { // School Maidan: a cheeky playground chant
    root: 329.63, scale: [0, 2, 4, 7, 9, 12, 14],
    tune: [0, 0, 2, _, 3, _, 2, 0, 1, 1, 3, _, 4, _, 3, _, 5, _, 4, 3, 2, _, 3, _, 2, 1, 0, _, 0, _, _, _],
    bass: [0, 0, 2, 1],
  },
  { // Railway Colony: chugging along
    root: 246.94, scale: [0, 2, 3, 5, 7, 9, 10],
    tune: [0, _, 0, 2, 3, _, 3, _, 4, _, 4, 3, 2, _, 2, _, 3, _, 3, 4, 6, _, 4, _, 3, 2, 1, 2, 0, _, 0, _],
    bass: [0, 0, 5, 6],
  },
  { // The White Factory: a washing-machine jingle gone wrong
    root: 277.18, scale: [0, 2, 3, 6, 7, 8, 11],
    tune: [0, 2, 4, 2, 5, _, 4, _, 3, _, 4, 2, 0, _, 6, _, 0, 2, 4, 2, 7, _, 6, _, 5, 4, 3, 2, 1, _, 0, _],
    bass: [0, 5, 3, 4],
  },
];

/** Sixteen steps: D = deep left hand, t = sharp right hand, B = both. */
const DHOL = { wave: 'B.t.t.Dt.tB.t.t.', drive: 'BttDt.DtBttDtDtt', soft: 'D...t...D..t....' } as const;

export type Mood = 'menu' | 'wave' | 'boss' | 'win' | 'off';

export class Music {
  private readonly audio: AudioEngine;
  private step = 0;
  private next = 0;
  private song = SONGS[0]!;
  private mood: Mood = 'off';
  private bpm = 100;

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  play(level: number, mood: Mood, bpm: number): void {
    const song = SONGS[level] ?? SONGS[0]!;
    if (song === this.song && mood === this.mood && bpm === this.bpm) return;
    this.song = song;
    this.mood = mood;
    this.bpm = bpm;
    this.step = 0;
    this.next = 0;
  }

  /** Pulls the music onto the game's own beat, so "the Drop" lands with the drums. */
  sync(beat: number): void {
    const { ctx } = this.audio;
    if (!ctx || this.mood === 'off') return;
    const sixteenth = 60 / this.bpm / 4;
    const step = beat * 4;
    // Where the scheduler thinks this beat falls, compared with now.
    const planned = this.next - (this.step - step) * sixteenth;
    if (Math.abs(planned - ctx.currentTime) > 0.03) {
      this.step = step;
      this.next = ctx.currentTime + 0.005;
    }
  }

  /** Called every frame; schedules a little ahead so timing never depends on frame rate. */
  update(): void {
    const { ctx } = this.audio;
    if (!ctx || ctx.state !== 'running' || this.mood === 'off') return;
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;
    const sixteenth = 60 / this.bpm / 4;
    while (this.next < ctx.currentTime + 0.14) {
      this.schedule(ctx, this.step, this.next, sixteenth);
      this.step++;
      this.next += sixteenth;
    }
  }

  private pitch(degree: number, octave = 0): number {
    const { scale, root } = this.song;
    const n = scale.length;
    const semis = scale[((degree % n) + n) % n]! + 12 * (Math.floor(degree / n) + octave);
    return root * 2 ** (semis / 12);
  }

  private schedule(ctx: AudioContext, step: number, at: number, len: number): void {
    const out = this.audio.music;
    const boss = this.mood === 'boss';
    const menu = this.mood === 'menu';
    const s16 = step % 16;
    const bar = Math.floor(step / 16);

    // Dhol: the heartbeat of everything.
    const hit = (menu ? DHOL.soft : boss || bar % 4 === 3 ? DHOL.drive : DHOL.wave)[s16];
    if (hit === 'D' || hit === 'B') {
      tone(ctx, out, { from: 128, to: 54, time: 0.26, gain: menu ? 0.4 : 0.75, at });
      hiss(ctx, out, this.audio.noise, { time: 0.03, gain: 0.14, freq: 500, at });
    }
    if (hit === 't' || hit === 'B') {
      tone(ctx, out, { type: 'triangle', from: 430, to: 330, time: 0.07, gain: 0.2, at });
      hiss(ctx, out, this.audio.noise, { time: 0.045, gain: s16 % 4 === 0 ? 0.24 : 0.15, freq: 2700, q: 1.5, at });
    }
    // Small hand cymbals on the off-beat.
    if (!menu && s16 % 4 === 2) hiss(ctx, out, this.audio.noise, { time: 0.05, gain: 0.09, freq: 7500, type: 'highpass', at });

    const root = this.song.bass[bar % 4]!;
    if (s16 % (boss ? 2 : 4) === 0) {
      const up = boss && s16 % 4 === 2 ? 1 : 0;
      tone(ctx, out, { type: boss ? 'sawtooth' : 'triangle', from: this.pitch(root, -2 + up), time: len * (boss ? 1.6 : 3), gain: boss ? 0.15 : 0.32, at, attack: 0.01 });
    }

    // The tune moves in eighths; every other four bars it rests so it never nags.
    if (step % 2 === 0 && (boss || menu || bar % 8 < 6)) {
      const note = this.song.tune[(step / 2) % this.song.tune.length];
      if (note !== null && note !== undefined) {
        const octave = boss ? (bar % 4 >= 2 ? 1 : 0) : menu ? 0 : bar % 8 >= 4 ? 1 : 0;
        this.reed(ctx, out, this.pitch(boss && bar % 2 ? note + 2 : note, octave), at, len * 2.1, menu ? 0.07 : 0.095);
      }
    }
    if (boss && s16 % 4 === 0) tone(ctx, out, { type: 'square', from: this.pitch(root + (s16 / 4) * 2, 0), time: len * 1.5, gain: 0.03, at });
  }

  /** Bright, slightly nasal lead with a little vibrato, somewhere between a reed and a harmonium. */
  private reed(ctx: AudioContext, out: AudioNode, freq: number, at: number, time: number, gain: number): void {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq * 5, at);
    f.frequency.exponentialRampToValueAtTime(freq * 2.2, at + time);
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
    g.gain.setValueAtTime(gain * 0.8, at + time * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, at + time);
    const vib = ctx.createOscillator();
    const depth = ctx.createGain();
    vib.frequency.value = 6;
    depth.gain.value = freq * 0.008;
    vib.connect(depth);
    for (const detune of [-7, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq * 0.97, at);
      o.frequency.exponentialRampToValueAtTime(freq, at + 0.035);
      o.detune.value = detune;
      depth.connect(o.frequency);
      o.connect(f);
      o.start(at);
      o.stop(at + time + 0.02);
    }
    vib.start(at);
    vib.stop(at + time + 0.02);
    f.connect(g).connect(out);
  }
}
