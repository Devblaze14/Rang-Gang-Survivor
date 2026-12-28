"""Mixes the game's sound files from real recordings: `python scripts/audio/build.py <sample folder>`.

Needs numpy, scipy, soundfile and ffmpeg. Get the recordings first with fetch.py. The tunes are the game's own;
the instruments are sampled tabla, marimba, xylophone, glockenspiel, oboe, clarinet, trumpet, tuba, bassoon and cello.
Output: src/assets/audio/*.mp3. Music files carry PAD seconds of the loop before and after it, so that MP3 padding is never heard.
"""
import concurrent.futures as cf
import functools
import glob
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy import signal

SAMPLES = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'assets', 'audio')
SR = 44100
PAD = 0.25
A4 = 440.0
rng = np.random.default_rng(7)


# ---- recordings ----

@functools.lru_cache(None)
def load(name):
    x, sr = sf.read(os.path.join(SAMPLES, name), always_2d=True)
    x = x.mean(1)
    if sr != SR:
        x = signal.resample_poly(x, SR, sr)
    peak = np.abs(x).max()
    on = int(np.argmax(np.abs(x) > 0.08 * peak))
    return x[max(0, on - 90):] / peak


@functools.lru_cache(None)
def pitch_of(name, low, high):
    """Finds the played pitch by autocorrelation, because sample libraries disagree on octave names."""
    x = load(name)[2000:2000 + 16384]
    x = x - x.mean()
    spec = np.fft.rfft(x, 65536)
    ac = np.fft.irfft(np.abs(spec) ** 2)
    lo, hi = int(SR / high), int(SR / low)
    lags = np.arange(lo, hi)
    vals = ac[lo:hi]
    best = vals.max()
    # The shortest lag that is nearly as good as the best one is the true period.
    for i in range(1, len(vals) - 1):
        if vals[i] > 0.88 * best and vals[i] >= vals[i - 1] and vals[i] >= vals[i + 1]:
            return SR / lags[i]
    return SR / lags[int(vals.argmax())]


NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


@functools.lru_cache(None)
def bank(folder):
    """All recorded notes of an instrument as (frequency, file), with the octave checked against the sound."""
    notes = []
    for path in glob.glob(os.path.join(SAMPLES, folder, '*')):
        name = folder + '/' + os.path.basename(path)
        m = re.search(r'_([A-G])(#?)(\d)(?=[_.])', name)
        midi = 12 * (int(m[3]) + 1) + NOTE[m[1]] + bool(m[2])
        notes.append((midi, name))
    shifts = []
    for midi, name in notes:
        named = A4 * 2 ** ((midi - 69) / 12)
        heard = pitch_of(name, 28, 4500)
        shifts.append(round(np.log2(heard / named)))
    shift = int(np.median(shifts))
    return shift, sorted((A4 * 2 ** ((midi + 12 * shift - 69) / 12), name) for midi, name in notes)


def shifted(x, ratio):
    if abs(ratio - 1) < 1e-4:
        return x
    return signal.resample(x, max(8, int(len(x) / ratio)))


def fade(x, seconds, attack=0.0):
    x = x.copy()
    n = min(len(x), int(seconds * SR))
    if n:
        x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    a = min(len(x), int(attack * SR))
    if a:
        x[:a] *= np.linspace(0, 1, a)
    return x


@functools.lru_cache(None)
def note(folder, freq, seconds, release=0.08):
    _, notes = bank(folder)
    f, name = min(notes, key=lambda n: abs(np.log2(n[0] / freq)))
    x = load(name)[:int((seconds + release) * SR * freq / f) + 2000]
    return fade(shifted(x, freq / f)[:int((seconds + release) * SR)], release)


# ---- effects ----

def clip(name, gain=1.0, semis=0.0, at=0.0, dur=9.0, rel=0.05, start=0.0, hp=0, lp=0):
    x = load(name)[int(start * SR):]
    x = shifted(x[:int(dur * 3 * SR)], 2 ** (semis / 12))[:int(dur * SR)]
    if hp or lp:
        kind, freq = ('highpass', hp) if hp else ('lowpass', lp)
        x = signal.sosfilt(signal.butter(2, freq, kind, fs=SR, output='sos'), x)
    return at, gain * fade(x, rel, 0.004 if start else 0)


def play(folder, freq, gain=1.0, at=0.0, dur=0.3, rel=0.12):
    return at, gain * note(folder, freq, dur, rel)


def run(folder, freqs, step, gain=1.0, dur=0.3, last=None):
    return [play(folder, f, gain, i * step, last if last and i == len(freqs) - 1 else dur) for i, f in enumerate(freqs)]


W, I, S, P, V, T, L = 'water/', 'impact/', 'slide/', 'plop/', 'woosh/', 'pi/', 'perc/'
CRASH = L + 'cymbal-crash1_mf_rr1.wav'
SWELL = L + 'susCymb1-cresc-Short_v1.wav'
BELL = L + 'Cowbell1_Hit_v4_rr1_Sum.wav'
TIMP = L + 'Timpani3_Hit_v4_rr1_Sum.wav'

# id: (loudness, [layers], ...). Several layer lists make variants that the game picks from at random.
EFFECTS = {
    'pichkari': (0.11, *[[clip(W + a, 1, s, dur=0.13), clip(V + b, 0.5, 5, dur=0.1)] for a, b, s in
                         (('slime_12.ogg', 'Slash.wav', 3), ('slime_07.ogg', 'Swish_1.wav', 5), ('slime_02.ogg', 'Swish_4.wav', 2))]),
    'shotgun': (0.2, [clip(W + 'splash_14.ogg', 0.9, -3, dur=0.35), clip(I + 'impactSoft_heavy_000.ogg', 0.9), clip(V + 'Swish_2.wav', 0.6, -2)]),
    'mortar': (0.13, [clip(S + 'Quick_Rise.wav', 0.6, 2, dur=0.3, rel=0.1), clip(P + 'Plop_-_Airy_1.wav', 1, dur=0.3)]),
    'hose': (0.05, *[[clip(W + 'loop_water_01.ogg', 1, 3, dur=0.24, rel=0.12, start=s)] for s in (0.4, 1.1, 1.9)]),
    'drum': (0.26, [clip(T + 'tabla_ghe2.flac', 1, -2, dur=0.6, rel=0.3), clip(T + 'drum_heavy_kick.flac', 0.6), clip(L + 'Tamb1-Hit_v2_rr1_Sum.wav', 0.25, dur=0.25)]),
    'gujiya': (0.09, [clip(V + 'Classic_Swish_3.wav', 1, 1), clip(V + 'Whistle_3.wav', 0.5, 3)]),
    'rocket': (0.15, [clip(S + 'Fast_Rise.wav', 0.6, 0, dur=0.5, rel=0.15), clip(W + 'splash_15.ogg', 0.7, 3, dur=0.45, rel=0.2)]),
    'hit': (0.09, *[[clip(W + n, 1, s, dur=0.12)] for n, s in (('splash_10.ogg', 4), ('slime_13.ogg', 2), ('slime_16.ogg', 6))]),
    'crit': (0.13, [clip(W + 'slime_04.ogg', 1, 3, dur=0.2), play('xylo', 1760, 0.5, 0, 0.15)]),
    'burst': (0.14, *[[clip(W + n, 1, s, dur=0.35, rel=0.15), clip(P + p, 0.5, 4, dur=0.2)] for n, s, p in
                      (('splash_03.ogg', 0, 'Plop_-_Airy_2.wav'), ('splash_12.ogg', 2, 'Plop_-_Airy_3.wav'), ('slime_08.ogg', -1, 'Plop_-_Viscous_1.wav'))]),
    'bigBurst': (0.24, [clip(W + 'splash_07.ogg', 1, -2, dur=0.9, rel=0.4), clip(T + 'drum_heavy_kick.flac', 0.8), *run('glock', (1047, 1319, 1568), 0.06, 0.3)]),
    'hurt': (0.2, [clip(I + 'impactPunch_medium_000.ogg', 1), clip(W + 'splash_04.ogg', 0.7, dur=0.35, rel=0.2), clip(S + 'Fast_Drop.wav', 0.35, 0, dur=0.3, rel=0.15)]),
    'xp': (0.055, [play('marimba', 1175, 1, 0, 0.12), play('glock', 2349, 0.25, 0, 0.1)]),
    'coin': (0.09, [play('glock', 1976, 0.8, 0, 0.12), play('glock', 2637, 1, 0.06, 0.3), clip(I + 'impactTin_medium_000.ogg', 0.2, 12, dur=0.1)]),
    'heal': (0.13, run('marimba', (523, 659, 784), 0.075, 1, 0.3)),
    'levelUp': (0.18, run('xylo', (523, 659, 784, 1047), 0.065, 0.8, 0.25, 0.6) + run('glock', (1047, 1319, 1568, 2093), 0.065, 0.4, 0.3, 0.7)),
    'blast': (0.32, [clip(W + 'splash_01.ogg', 1, -4, dur=1.1, rel=0.6), clip(W + 'splash_11.ogg', 0.7, -3, dur=1, rel=0.4), clip(T + 'tabla_ghe2.flac', 0.9, -7, dur=0.8, rel=0.4), clip(CRASH, 0.35, 0, dur=0.9, rel=0.7)]),
    'splash': (0.16, *[[clip(W + n, 1, s, dur=0.5, rel=0.25)] for n, s in (('splash_02.ogg', 0), ('splash_05.ogg', -2))]),
    'warn': (0.1, [clip(BELL, 1, 5, 0, 0.12), clip(BELL, 1, 5, 0.14, 0.2)]),
    'slam': (0.34, [clip(T + 'drum_tom_lo_hard.flac', 0.9, -5, dur=0.7, rel=0.4), clip(I + 'impactSoft_heavy_002.ogg', 0.8, -3), clip(TIMP, 0.7, -5, dur=0.8, rel=0.5)]),
    'enemyShot': (0.07, *[[clip(P + n, 1, s, dur=0.16)] for n, s in (('Plop_-_Airy_4.wav', 3), ('Plop_-_Viscous_2.wav', 5))]),
    'scooty': (0.1, [play('trumpet', 988, 1, 0, 0.09, 0.03), play('trumpet', 988, 1, 0.14, 0.16, 0.05)]),
    'boom': (0.3, [clip(T + 'drum_heavy_kick.flac', 1, -4), clip(W + 'splash_04.ogg', 0.8, -4, dur=0.9, rel=0.4), clip(TIMP, 0.6, -8, dur=0.7, rel=0.4)]),
    'train': (0.18, [play('oboe', f, 0.7, t, d, 0.1) for t, d in ((0, 0.32), (0.45, 0.6)) for f in (311, 370, 466)]),
    'bubble': (0.12, [clip(W + 'bubble_01.ogg', 0.8, 4, 0, 0.3), clip(W + 'bubble_02.ogg', 1, 7, 0.09, 0.3), clip(W + 'bubble_01.ogg', 0.7, 10, 0.18, 0.25)]),
    'horn': (0.16, [play('trumpet', f, 0.8, t, 0.15, 0.05) for t in (0, 0.2) for f in (349, 440)]),
    'chappal': (0.12, [clip(V + 'Twirl_Smol_1.wav', 1, 2, dur=0.7, rel=0.2), clip(V + 'Classic_Swish_1.wav', 0.7, -2)]),
    'block': (0.09, *[[clip(I + f'impactTin_medium_00{n}.ogg', 1, 3, dur=0.15)] for n in (1, 3)]),
    'boss': (0.26, [clip(TIMP, 1, s, t, 0.9, 0.5) for t, s in ((0, 0), (0.2, 0), (0.4, 5))] + [play('tuba', f, 0.8, t, d) for t, f, d in ((0, 98, 0.16), (0.2, 98, 0.16), (0.4, 131, 0.5))]
             + [play('trumpet', f, 0.4, 0.4, 0.5) for f in (262, 392)] + [clip(CRASH, 0.4, 0, 0.4, 1.4, 1.2)]),
    'win': (0.24, run('trumpet', (523, 659, 784, 1047, 784, 1047, 1319), 0.11, 0.6, 0.14, 0.5) + run('glock', (1047, 1319, 1568, 2093, 1568, 2093, 2637), 0.11, 0.35, 0.3, 0.9)
            + [clip(CRASH, 0.35, 0, 0.66, 1.4, 1.2), clip(T + 'tabla_ghe2.flac', 0.7, 0, 0.66, 0.8, 0.5)]),
    'lose': (0.17, [play('clar', f, 0.8, i * 0.2, 0.17) for i, f in enumerate((440, 392, 349, 262))] + [play('bassoon', f / 2, 0.6, i * 0.2, 0.18) for i, f in enumerate((440, 392, 349, 262))]
             + [clip(S + 'Fast_Drop_2.wav', 0.45, -2, 0.8, 0.7, 0.2)]),
    'chest': (0.15, run('glock', (1319, 1661, 1976, 2637), 0.07, 0.8, 0.3, 0.8) + [clip(L + 'Sleighbells_Hit_v1_rr1_Mid.wav', 0.3, 0, 0.21, 0.5, 0.3)]),
    'click': (0.1, [clip(I + 'impactWood_light_000.ogg', 0.7, 3, dur=0.1), play('marimba', 784, 0.7, 0, 0.1)]),
    'jingle': (0.12, run('glock', (1568, 1976, 2349, 1976, 2637), 0.1, 0.9, 0.3, 0.7)),
    'helper': (0.16, run('trumpet', (392, 523, 659, 784), 0.06, 0.7, 0.1, 0.3) + [clip(L + 'Tamb1-Hit_v2_rr1_Sum.wav', 0.4, 0, 0.18, 0.4, 0.2)]),
}


def mix(layers):
    n = max(int(at * SR) + len(x) for at, x in layers)
    out = np.zeros(n)
    for at, x in layers:
        i = int(at * SR)
        out[i:i + len(x)] += x
    return out


def level(x, target):
    """Brings the loudest 50 ms to `target` and keeps peaks below full scale without hard clipping."""
    power = np.convolve(x ** 2, np.ones(2205) / 2205)
    x = x * target / np.sqrt(power.max())
    return np.where(np.abs(x) > 0.7, np.sign(x) * (0.7 + 0.28 * np.tanh((np.abs(x) - 0.7) / 0.28)), x)


# ---- music ----

_ = None
SONGS = [  # The game's original tunes, in scale steps on a line of eighth notes.
    dict(bpm=100, root=293.66, scale=[0, 2, 4, 5, 7, 9, 10], bass=[0, 0, 3, 4], lead='oboe', second='clar', keys='marimba',
         tune=[0, _, 2, 4, _, 4, 3, 2, 4, _, 5, 4, 2, _, 0, _, 0, _, 2, 4, _, 5, 7, 5, 4, 3, 2, 1, 0, _, _, _]),
    dict(bpm=106, root=261.63, scale=[0, 1, 4, 5, 7, 8, 11], bass=[0, 1, 0, 1], lead='clar', second='oboe', keys='pizz',
         tune=[4, 4, _, 3, 4, _, 5, 4, 3, _, 2, 3, _, 1, 0, _, 2, 2, _, 1, 2, _, 3, 4, 5, 4, 3, 2, 1, _, 0, _]),
    dict(bpm=112, root=329.63, scale=[0, 2, 4, 7, 9, 12, 14], bass=[0, 0, 2, 1], lead='xylo', second='clar', keys='marimba',
         tune=[0, 0, 2, _, 3, _, 2, 0, 1, 1, 3, _, 4, _, 3, _, 5, _, 4, 3, 2, _, 3, _, 2, 1, 0, _, 0, _, _, _]),
    dict(bpm=118, root=246.94, scale=[0, 2, 3, 5, 7, 9, 10], bass=[0, 0, 5, 6], lead='trumpet', second='oboe', keys='pizz',
         tune=[0, _, 0, 2, 3, _, 3, _, 4, _, 4, 3, 2, _, 2, _, 3, _, 3, 4, 6, _, 4, _, 3, 2, 1, 2, 0, _, 0, _]),
    dict(bpm=124, root=277.18, scale=[0, 2, 3, 6, 7, 8, 11], bass=[0, 5, 3, 4], lead='glock', second='oboe', keys='marimba',
         tune=[0, 2, 4, 2, 5, _, 4, _, 3, _, 4, 2, 0, _, 6, _, 0, 2, 4, 2, 7, _, 6, _, 5, 4, 3, 2, 1, _, 0, _]),
]
# Sixteen steps: D = deep left hand, t = right hand, k = closed slap, B = both.
DRUMS = dict(wave='B.t.tkDt.tB.tktk', drive='BttDtkDtBttDtDtt', soft='D...t...D..t..k.')
LOUD = dict(oboe=0.3, clar=0.5, xylo=0.5, trumpet=0.42, glock=0.4, marimba=0.55, pizz=0.6, tuba=0.5, bassoon=0.45)


class Loop:
    """A stereo loop. Whatever rings past the end wraps round to the start."""

    def __init__(self, bpm, bars):
        self.step = 60 / bpm / 4
        self.n = int(round(bars * 16 * self.step * SR))
        self.dry = np.zeros((self.n, 2))
        self.wet = np.zeros((self.n, 2))

    def add(self, x, step, gain, pan=0.0, room=0.2, swing=0.0):
        i = int(round((step * self.step + swing) * SR))
        idx = np.arange(i, i + len(x)) % self.n
        sides = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])
        np.add.at(self.dry, idx, gain * x[:, None] * sides)
        np.add.at(self.wet, idx, gain * room * x[:, None] * sides)

    def render(self):
        t = np.arange(int(0.9 * SR)) / SR
        room = rng.normal(size=(len(t), 2)) * np.exp(-t / 0.16)[:, None]
        room[:int(0.012 * SR)] = 0
        room = signal.sosfilt(signal.butter(2, [250, 5200], 'bandpass', fs=SR, output='sos'), room, axis=0)
        room /= np.sqrt((room ** 2).sum(0))
        ir = np.zeros_like(self.dry)
        ir[:len(room)] = room
        wet = np.fft.irfft(np.fft.rfft(self.wet, axis=0) * np.fft.rfft(ir, axis=0), n=self.n, axis=0)
        return self.dry + wet


def song(s, mood):
    boss, menu, win = mood == 'boss', mood == 'menu', mood == 'win'
    bpm = 92 if menu else 118 if win else s['bpm']
    bars = 16 if mood == 'wave' else 8
    loop = Loop(bpm, bars)
    scale, size = s['scale'], len(s['scale'])

    def hz(degree, octave=0):
        semis = scale[degree % size] + 12 * (degree // size + octave)
        return s['root'] * 2 ** (semis / 12)

    def human():
        return rng.uniform(0.86, 1.08)

    drum = {k: load(T + v) for k, v in dict(D='tabla_ghe4.flac', D2='tabla_ghe2.flac', t='tabla_na.flac', t2='tabla_na_s.flac', k='tabla_te2.flac').items()}
    bell = load(L + 'Sleighbells_Hit_v1_rr1_Mid.wav')[:int(0.25 * SR)]
    tamb = load(L + 'Tamb1-Hit_v2_rr1_Sum.wav')[:int(0.22 * SR)]
    hat = load(T + 'drum_cymbal_closed.flac')
    tune = s['tune']
    lead, second = ('trumpet', 'oboe') if boss else (s['lead'], s['second'])
    low = 'tuba' if boss else 'pizz'

    for step in range(bars * 16):
        bar, s16 = divmod(step, 16)
        busy = boss or win or bar % 4 == 3
        hit = DRUMS['soft' if menu else 'drive' if busy else 'wave'][s16]
        if hit in 'DB':
            loop.add(drum['D2' if s16 == 0 else 'D'], step, (0.34 if menu else 0.62) * human(), -0.1, 0.12)
            if boss and s16 % 8 == 0:
                loop.add(load(T + 'drum_heavy_kick.flac'), step, 0.4, 0, 0.05)
        if hit in 'tB':
            loop.add(drum['t' if s16 % 4 == 0 else 't2'], step, (0.2 if menu else 0.3) * human(), 0.22, 0.2)
        if hit == 'k':
            loop.add(drum['k'], step, 0.2 * human(), 0.3, 0.2)
        if not menu and s16 % 4 == 2:
            loop.add(hat if boss else bell, step, (0.1 if boss else 0.09) * human(), 0.45, 0.2)
        if not menu and s16 in (4, 12):
            loop.add(tamb, step, 0.13 * human(), -0.45, 0.25)
        if step == 0 and not menu:
            loop.add(fade(load(CRASH)[:int(1.8 * SR)], 1.5), 0, 0.16, 0.3, 0.2)

        root = s['bass'][bar % 4]
        if s16 % (2 if boss else 4) == 0:
            degree = root + (4 if s16 == 12 and not boss else 0)
            up = 1 if boss and s16 % 4 == 2 else 0
            loop.add(note(low, hz(degree, -2 + up), loop.step * (1.5 if boss else 3.4)), step, LOUD[low] * (0.75 if menu else 1) * human(), 0, 0.08)
        # Off-beat chords keep it dancing.
        if s16 % 4 == 2 and not (mood == 'wave' and bar < 2):
            for k in (0, 2, 4):
                loop.add(note(s['keys'], hz(root + k), loop.step * 2), step, LOUD[s['keys']] * (0.2 if menu else 0.27) * human(), -0.35, 0.3)

        if step % 2 or (mood == 'wave' and bar % 8 >= 6):
            continue
        degree = tune[(step // 2) % 32]
        if degree is None:
            continue
        held = 1
        while held < 3 and tune[(step // 2 + held) % 32] is None:
            held += 1
        length = loop.step * 2 * held * 0.92
        half = bar >= 8
        voice = second if half else lead
        octave = (1 if bar % 4 >= 2 else 0) if boss else 1 if mood == 'wave' and bar % 8 >= 4 else 0
        if voice in ('xylo', 'glock'):
            octave += 1
        if boss and bar % 2:
            degree += 2
        loop.add(note(voice, hz(degree, octave), length), step, LOUD[voice] * (0.7 if menu else 0.9) * human(), 0.08, 0.4)
        if boss or win or half:  # A second voice a third above.
            other = second if boss or win else s['keys']
            loop.add(note(other, hz(degree + 2, octave), length), step, LOUD[other] * 0.42 * human(), 0.4, 0.4)
    return loop.render()


# ---- files ----

def encode(name, x, rate):
    path = os.path.join(OUT, name + '.mp3')
    channels = 1 if x.ndim == 1 else 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(channels), '-i', '-',
                    '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', path], input=x.astype('<f4').tobytes(), check=True)


def music(name, s, mood):
    x = song(s, mood)
    rms = np.sqrt((x ** 2).mean())
    x = x * (0.11 if mood == 'menu' else 0.14) / rms
    x = np.where(np.abs(x) > 0.6, np.sign(x) * (0.6 + 0.35 * np.tanh((np.abs(x) - 0.6) / 0.35)), x)
    pad = int(PAD * SR)
    encode(name, np.concatenate([x[-pad:], x, x[:pad]]), '112k')
    return f'{name}: {len(x) / SR:.2f} s, peak {np.abs(x).max():.2f}'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for folder in ('oboe', 'clar', 'trumpet', 'tuba', 'bassoon', 'glock', 'xylo', 'marimba', 'pizz'):
        print(folder, 'octave shift', bank(folder)[0])
    jobs = [('music-menu', SONGS[0], 'menu'), ('music-win', SONGS[0], 'win')]
    for i, s in enumerate(SONGS):
        jobs += [(f'music-{i + 1}', s, 'wave'), (f'music-{i + 1}-boss', s, 'boss')]
    for id_, (loud, *variants) in EFFECTS.items():
        for i, layers in enumerate(variants):
            encode(f'{id_}-{i + 1}', level(mix(layers), loud * 1.6), '80k')
    with cf.ThreadPoolExecutor(4) as pool:
        print('\n'.join(pool.map(lambda j: music(*j), jobs)))
