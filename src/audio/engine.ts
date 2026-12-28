import type { Settings } from '../systems/storage.ts';

const FILES = import.meta.glob<string>('../assets/audio/*.mp3', { eager: true, query: '?url', import: 'default' });
/** File name without folder and ending → address. */
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.mp3$/g, ''), url]));
const isMusic = (name: string): boolean => name.startsWith('music-');
/** Music the player hears first. The other tracks arrive while they play. */
const FIRST_MUSIC = ['music-menu', 'music-1'];
/** Decoded music is large, so only the latest tracks stay in memory. */
const KEEP_TRACKS = 3;

/** Sound files and the Web Audio set-up shared by music and effects. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  music!: GainNode;
  effects!: GainNode;
  /** Effect name → its recorded variants. */
  readonly clips = new Map<string, AudioBuffer[]>();
  private readonly packed = new Map<string, ArrayBuffer>();
  private readonly tracks = new Map<string, AudioBuffer>();
  private readonly decoding = new Set<string>();
  // Decodes before the first click, when a normal context is not allowed yet.
  private readonly decoder = new OfflineAudioContext(1, 1, 44_100);
  private duck = 1;
  private settings: Settings;
  /** Reasons to be silent. Sound runs only while there are none. */
  private readonly silence = new Set<string>();

  constructor(settings: Settings) {
    this.settings = settings;
  }

  /** Loads what the first minutes need. A missing file costs its sound, never the game. */
  async load(progress: (share: number) => void): Promise<void> {
    const first = [...URLS.keys()].filter((n) => !isMusic(n) || FIRST_MUSIC.includes(n));
    let done = 0;
    await Promise.all(first.map(async (name) => {
      await this.fetch(name);
      if (!isMusic(name)) await this.decodeClip(name);
      progress(++done / first.length);
    }));
  }

  async loadRest(): Promise<void> {
    for (const name of URLS.keys()) if (!this.packed.has(name) && isMusic(name)) await this.fetch(name);
  }

  private async fetch(name: string): Promise<void> {
    try {
      const answer = await fetch(URLS.get(name)!);
      if (answer.ok) this.packed.set(name, await answer.arrayBuffer());
    } catch {
      // Stays silent.
    }
  }

  private async decodeClip(name: string): Promise<void> {
    const data = this.packed.get(name);
    if (!data) return;
    this.packed.delete(name);
    try {
      const clip = await this.decoder.decodeAudioData(data);
      const id = name.replace(/-\d+$/, '');
      this.clips.set(id, [...(this.clips.get(id) ?? []), clip]);
    } catch {
      // Stays silent.
    }
  }

  /** The decoded track, or null while it is still on its way. */
  track(name: string): AudioBuffer | null {
    const ready = this.tracks.get(name);
    if (ready) return ready;
    const data = this.packed.get(name);
    if (data && !this.decoding.has(name)) {
      this.decoding.add(name);
      // Decoding empties the buffer it is given, so it gets a copy.
      this.decoder.decodeAudioData(data.slice(0)).then((buffer) => {
        this.tracks.set(name, buffer);
        const [oldest] = this.tracks.keys();
        if (this.tracks.size > KEEP_TRACKS && oldest) this.tracks.delete(oldest);
      }, () => this.packed.delete(name)).finally(() => this.decoding.delete(name));
    }
    return null;
  }

  /** Browsers only allow sound after a click, key or touch. */
  start(): void {
    if (this.ctx) {
      this.refresh();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    limiter.connect(ctx.destination);
    this.music = ctx.createGain();
    this.effects = ctx.createGain();
    this.music.connect(limiter);
    this.effects.connect(limiter);
    this.ctx = ctx;
    this.apply(this.settings);
    this.refresh();
  }

  apply(s: Settings): void {
    this.settings = s;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(s.muted ? 0 : s.music * this.duck, t, 0.06);
    this.effects.gain.setTargetAtTime(s.muted ? 0 : s.effects, t, 0.02);
  }

  /** Quieter music behind menus. */
  setDuck(k: number): void {
    if (k === this.duck) return;
    this.duck = k;
    this.apply(this.settings);
  }

  /** Stops all sound for one `reason` (hidden tab, ad, site muted) until that reason is gone. */
  silenced(reason: string, on: boolean): void {
    if (on) this.silence.add(reason);
    else this.silence.delete(reason);
    this.refresh();
  }

  private refresh(): void {
    if (!this.ctx) return;
    const quiet = this.silence.size > 0;
    if (quiet && this.ctx.state === 'running') void this.ctx.suspend();
    else if (!quiet && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
}
