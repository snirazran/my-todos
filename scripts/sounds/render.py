import argparse
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
BRIGHT = 0.7
KEY = 4
LADDER = ['G4', 'A4', 'B4', 'D5', 'E5', 'G5', 'A5', 'B5']


def hz(name):
    semis = NOTE[name[0]] + (1 if '#' in name else 0) + 12 * (int(name[-1]) + 1)
    return 440 * 2 ** ((semis - 69) / 12)


def pitch(name):
    return hz(name) * 2 ** (KEY / 12)


def db(value):
    return 10 ** (value / 20)


def filt(x, cut, kind, order=2):
    if kind == 'low':
        cut = min(cut, 0.42 * SR)
    return sosfilt(butter(order, cut, kind, fs=SR, output='sos'), x)


def fade(x, attack=0.001, release=0.02):
    x = x.copy()
    a, r = max(1, int(attack * SR)), max(1, int(release * SR))
    a, r = min(a, len(x)), min(r, len(x))
    x[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, a))
    x[-r:] *= np.linspace(1, 0, r) ** 2
    return x


class Bank:
    def __init__(self, root):
        self.root = Path(root)
        self.cache = {}
        self.pitches = {}
        struck = 'Idiophones/Struck Idiophones/'
        self.sets = {
            'marimba': self.octave_up(struck + 'Marimba/Marimba_hit_Outrigger_{}_med_01.wav', ['C2', 'G2', 'B2', 'F3', 'C4', 'G4', 'B4']),
            'vibes': self.octave_up(struck + 'Vibraphone/Soft Mallets/Vibes_soft_{}_v1_rr1_Main.wav', ['G3', 'B3', 'D4', 'F4', 'A4', 'C5']),
            'piano': self.octave_up('Chordophones/Zithers/Grand Piano, Kawai/Sustains/GPiano_sus_{}_v2_rr1_Player.wav', ['F#2', 'A#2', 'D3', 'F#3', 'G#3', 'A#3', 'D4', 'F#4', 'A#4', 'C5']),
            'ocarina': [(freq, f'Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus/StdOcarina_Sus_{name}.wav') for name, freq in {
                'A3': 440, 'C#4': 555, 'E4': 658, 'F#4': 743}.items()],
        }
        self.oneshots = {
            'log': struck + 'Slit Drum/LogDrumHi_MedM_v3_rr1_Sum.wav',
            'loglow': struck + 'Slit Drum/LogDrumLo_MedM_v3_rr1_Sum.wav',
            'shaker': struck + 'Shaker, Small/Mid_ShakerHighFaster_Down_rr2.wav',
        }

    def octave_up(self, pattern, names):
        return [(hz(name) * 2, pattern.format(name)) for name in names]

    def load(self, rel):
        if rel in self.cache:
            return self.cache[rel]
        x, sr = sf.read(self.root / rel, always_2d=True)
        x = x.mean(1)
        if sr != SR:
            x = resample_poly(x, SR, sr)
        peak = np.abs(x).max()
        on = np.argmax(np.abs(x) > peak * 0.06)
        x = x[max(0, on - int(0.002 * SR)):int(on + 5 * SR)]
        self.cache[rel] = x / np.abs(x).max()
        return self.cache[rel]

    def tuning(self, rel, near):
        if rel not in self.pitches:
            x = self.load(rel)[int(0.05 * SR):int(0.75 * SR)]
            power = np.abs(np.fft.rfft(x * np.hanning(len(x)), 2 ** 19))
            freqs = np.fft.rfftfreq(2 ** 19, 1 / SR)
            band = np.abs(freqs / near - 1) < 0.03
            self.pitches[rel] = freqs[band][np.argmax(power[band])]
        return self.pitches[rel]

    def note(self, kind, freq, dur, vel=1.0, bend=None, soft=4.0, attack=0.003):
        source, rel = min(self.sets[kind], key=lambda item: abs(np.log(freq / item[0])))
        x = self.load(rel)
        n = int(dur * SR)
        rate = np.full(n, freq / self.tuning(rel, source))
        if bend is not None:
            rate = rate * 2 ** (np.interp(np.arange(n) / SR, bend[0], bend[1]) / 12)
        pos = np.cumsum(rate) - rate[0]
        y = np.interp(pos, np.arange(len(x)), x, right=0)
        y = filt(y, max(60, freq * 0.72), 'high', 4)
        y = filt(y, max(1100, freq * soft) * (1 + 1.4 * BRIGHT), 'low')
        return fade(y, attack, dur * 0.6) * vel

    def hit(self, name, dur, vel=1.0, rate=1.0, soft=1500):
        x = self.load(self.oneshots[name])
        n = int(dur * SR)
        y = np.interp(np.arange(n) * rate, np.arange(len(x)), x, right=0)
        return fade(filt(y, soft * (1 + 1.2 * BRIGHT), 'low'), 0.002, dur * 0.6) * vel



def bubble(freq, dur=0.12, rise=0.6, vel=1.0):
    t = np.arange(int(dur * SR)) / SR
    curve = freq * (1 + rise * (t / dur) ** 1.4)
    phase = 2 * np.pi * np.cumsum(curve) / SR
    env = np.exp(-t * 5.2 / dur) * (1 - np.exp(-t * 600))
    return fade((np.sin(phase) + (0.06 + 0.16 * BRIGHT) * np.sin(2 * phase) + 0.07 * BRIGHT * np.sin(3 * phase)) * env, 0.002, dur * 0.35) * vel


def splash(dur=0.5, vel=1.0, seed=3):
    rng = np.random.default_rng(seed)
    out = np.zeros(int(dur * SR))
    for _ in range(18):
        at = rng.beta(1.1, 3.2) * dur * 0.7
        drop = bubble(rng.uniform(380, 1050), rng.uniform(0.04, 0.09), rng.uniform(0.2, 0.7), rng.uniform(0.08, 0.3))
        start = int(at * SR)
        out[start:start + len(drop)] += drop[:len(out) - start]
    return fade(out + air(dur, 300, 1300, 0.1, 0.1, seed), 0.004, 0.12) * vel


def air(dur, low, high, peak=0.4, vel=1.0, seed=5):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    x = filt(filt(rng.normal(0, 1, n), low, 'high'), high * (1 + 0.9 * BRIGHT), 'low')
    u = np.arange(n) / n
    env = np.where(u < peak, np.sin(np.pi / 2 * u / peak), np.cos(np.pi / 2 * (u - peak) / (1 - peak))) ** 2
    return x / np.abs(x).max() * env * vel


VOWELS = {
    'oo': (330, 700, 2100), 'o': (460, 860, 2200), 'i': (400, 1250, 2300), 'e': (520, 1150, 2300), 'm': (260, 700, 2000),
}


def voice(freqs, vowels, dur, croak=0.0, croak_until=1.0, vel=1.0, breath=0.004, size=1.15):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    rng = np.random.default_rng(int(freqs[0][1] * 10) % 9973)
    drift = np.interp(t, np.linspace(0, dur, 14), rng.normal(0, 0.06, 14))
    f0 = np.exp(np.interp(u, [p[0] for p in freqs], np.log([p[1] for p in freqs]))) * 2 ** (drift / 12)
    phase = 2 * np.pi * np.cumsum(f0) / SR
    keys = [p[0] for p in vowels]
    tracks = [np.interp(u, keys, [VOWELS[p[1]][i] * size for p in vowels]) for i in range(3)]
    out = np.zeros(n)
    for k in range(1, int(6000 / f0.min()) + 1):
        fk = f0 * k
        amp = np.zeros(n)
        for track, width, level in zip(tracks, (170, 230, 320), (1.0, 0.42 + 0.3 * BRIGHT, 0.05 + 0.16 * BRIGHT)):
            amp += level / (1 + ((fk - track) / width) ** 2)
        out += amp * k ** (0.4 * BRIGHT - 0.9) * (fk < 6000) * np.sin(phase * k + k * k * 0.31)
    out = filt(out, 1500 + 3800 * BRIGHT, 'low')
    out = out / np.abs(out).max() + filt(rng.normal(0, 1, n), [500, 1500], 'band') * breath
    if croak:
        gate = np.clip((croak_until - u) * 8, 0, 1) * croak
        pulses = 0.5 + 0.5 * np.cos(2 * np.pi * np.cumsum(np.interp(u, [0, 1], [21, 27])) / SR)
        out *= 1 - gate * (1 - pulses)
    env = np.interp(u, [0, 0.14, 0.6, 1], [0, 1, 0.7, 0])
    return fade(out * env, 0.012, 0.05) * vel


def ribbit(low, high, length=0.34, vel=1.0):
    first = voice([(0, low * 0.95), (0.4, low), (1, low * 1.02)], [(0, 'oo'), (0.5, 'o'), (1, 'm')], length * 0.42, 0.5, 0.95)
    second = voice([(0, high * 0.88), (0.18, high), (0.75, high), (1, high * 0.95)], [(0, 'oo'), (0.3, 'e'), (0.7, 'i'), (1, 'm')], length * 0.68, 0.12, 0.3)
    out = np.zeros(int(length * 1.12 * SR))
    out[:len(first)] += first * 0.7
    at = int(length * 0.42 * SR)
    out[at:at + len(second)] += second[:len(out) - at]
    return out * vel


SHOOT = ([0, 0.12, 0.55, 0.92, 1], [0.8, 1, 0.62, 0.38, 0])
PULL = ([0, 0.12, 0.6, 0.92, 1], [0, 0.6, 1, 0.75, 0])


def smack(vel=1.0, low=320, high=980):
    out = bubble(low, 0.034, high / low - 1, 1.0)
    tap = air(0.010, 700, 2600, 0.15) * 0.5
    out[:len(tap)] += tap
    return out * vel


def droplets(dur, count, low, high, vel, seed, late=1.0):
    rng = np.random.default_rng(seed)
    out = np.zeros(int((dur + 0.05) * SR))
    for i in range(count):
        u = ((i + rng.uniform(0.1, 0.9)) / count) ** late
        x = bubble(low * (high / low) ** u * rng.uniform(0.85, 1.18), rng.uniform(0.018, 0.034), rng.uniform(0.4, 1.0), rng.uniform(0.5, 1.0))
        start = int(u * (dur - 0.02) * SR)
        out[start:start + len(x)] += x[:len(out) - start]
    return out * vel


def stretch(dur, low, high, vel=1.0, wobble=0.18, bend=0.75, shape=SHOOT):
    t = np.arange(int(dur * SR)) / SR
    u = t / dur
    f = low * (high / low) ** (u ** bend) * 2 ** (wobble * np.sin(2 * np.pi * 27 * t) * (1 - u) / 3)
    phase = 2 * np.pi * np.cumsum(f) / SR
    centre = 480 * (1900 / 480) ** u
    out = np.zeros(len(t))
    for k in range(1, 9):
        out += np.sin(phase * k + 0.4 * k * k) / k ** 0.9 * (0.25 + 1 / (1 + ((f * k - centre) / 330) ** 2)) * (f * k < 4200)
    return fade(out / np.abs(out).max() * np.interp(u, *shape), 0.004, 0.012) * vel


def suck(dur, low, high, vel=1.0, seed=4, gurgle=0.7, shape=SHOOT):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    u = np.arange(n) / n
    noise = rng.normal(0, 1, n)
    f = low * (high / low) ** (u ** (0.8 if shape is SHOOT else 1.3))
    damp = np.exp(-np.pi * (110 + 0.10 * f) / SR)
    turn = 2 * damp * np.cos(2 * np.pi * f / SR)
    out = np.zeros(n)
    y1 = y2 = 0.0
    for i in range(n):
        out[i] = (1 - damp[i]) * 4 * noise[i] + turn[i] * y1 - damp[i] ** 2 * y2
        y2, y1 = y1, out[i]
    beats = int(dur * 62) + 2
    out *= 1 - gurgle + gurgle * np.interp(np.arange(n), np.linspace(0, n, beats), rng.uniform(0, 1, beats)) ** 1.6
    return fade(filt(out, 3800, 'low') / np.abs(out).max() * np.interp(u, *shape), 0.004, 0.012) * vel


def room(seconds, bright, seed):
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * SR)) / SR
    channels = []
    for _ in range(2):
        tail = rng.normal(0, 1, len(t)) * np.exp(-t * 6.9 / seconds) * np.minimum(1, t / 0.03)
        tail = filt(filt(tail, 260 + 300 * BRIGHT, 'high'), bright, 'low')
        channels.append(tail / np.sqrt(np.sum(tail ** 2)))
    return np.stack(channels, 1)


class Mix:
    def __init__(self, ir):
        self.ir = ir
        self.parts = []

    def add(self, x, at=0.0, gain=1.0, pan=0.0):
        self.parts.append((x * gain, int(at * SR), pan))
        return self

    def render(self, tail, wet):
        size = max(start + len(x) for x, start, _ in self.parts) + int(tail * SR)
        dry = np.zeros((size, 2))
        send = np.zeros(size)
        for x, start, pan in self.parts:
            angle = (pan + 1) * np.pi / 4
            dry[start:start + len(x), 0] += x * np.cos(angle) * 1.2
            dry[start:start + len(x), 1] += x * np.sin(angle) * 1.2
            send[start:start + len(x)] += x
        out = dry + np.stack([fftconvolve(send, self.ir[:, c])[:size] for c in range(2)], 1) * wet
        return [fade(filt(out[:, c], 5000 + 6000 * BRIGHT, 'low'), 0.001, max(0.03, tail * 0.8)) for c in range(2)]


class Pond:
    def __init__(self, bank, tone):
        self.bank = bank
        self.wood, self.felt = {'wood': (0.8, 0.4), 'felt': (0.22, 0.95)}[tone]
        self.ir = room(0.75, 2900 + 3600 * BRIGHT, 11)

    def tone(self, freq, dur):
        t = np.arange(int(dur * SR)) / SR
        env = 0.6 * np.exp(-t / 0.04) + 0.4 * np.exp(-t / (0.05 + 0.2 * dur))
        body = np.sin(2 * np.pi * freq * t) + 0.17 * np.sin(4 * np.pi * freq * t) * np.exp(-t * 14)
        return fade(body * env, 0.003, dur * 0.4)

    def drop(self, freq, dur=0.3, vel=1.0):
        out = self.tone(freq, dur)
        chirp = bubble(freq * 1.02, 0.05, 0.75, 0.55)
        knock = bubble(freq * 0.5, 0.045, -0.25, 0.4)
        tap = air(0.012, 700, 2800, 0.1) * 0.42
        for part in (chirp, knock, tap):
            out[:len(part)] += part[:len(out)]
        return out * vel

    def lead(self, freq, dur=0.7, vel=1.0):
        out = self.drop(freq, dur)
        t = np.arange(len(out)) / SR
        return (out + 0.42 * self.bank.note('marimba', freq, dur, self.wood, soft=2.6) * np.exp(-t / (0.1 + 0.15 * dur))) * vel

    def glow(self, freq, dur=1.0, vel=1.0):
        t = np.arange(int(dur * SR)) / SR
        return (self.tone(freq, dur) + 0.3 * self.bank.note('vibes', freq, dur, 0.5, soft=2.4, attack=0.006) * np.exp(-t / (0.3 * dur))) * vel

    def bloom(self, names, dur, vel=1.0):
        t = np.arange(int(dur * SR)) / SR
        out = np.zeros(len(t))
        for i, name in enumerate(names):
            for cents in (-4, 4):
                out += np.sin(2 * np.pi * pitch(name) * 2 ** (cents / 1200) * t + i) * np.exp(-t / (0.32 * dur)) / (1 + 0.25 * i)
        return fade(out * np.minimum(1, t / 0.02) * 0.2, 0.004, dur * 0.4) * vel

    def thump(self, vel=1.0):
        t = np.arange(int(0.22 * SR)) / SR
        out = np.sin(2 * np.pi * np.cumsum(78 + 90 * np.exp(-t / 0.018)) / SR) * np.exp(-t / 0.055)
        return fade(out + 0.5 * self.bank.hit('loglow', 0.22, 1, 0.9, 700), 0.002, 0.1) * vel

    def bass(self, freq, dur=0.6, vel=1.0):
        return self.bank.note('marimba', freq, dur, 0.6 * vel, soft=4) + self.bank.note('piano', freq, dur, 0.35 * vel, soft=4)

    def pad(self, names, dur, vel=1.0):
        n = int(dur * SR)
        out = np.zeros(n)
        for name in names:
            f = pitch(name)
            out += voice([(0, f * 0.99), (0.12, f), (1, f)], [(0, 'oo'), (0.4, 'o'), (1, 'oo')], dur, vel=0.24, breath=0)
        t = np.arange(n) / SR
        return filt(out, 1100 + 1700 * BRIGHT, 'low') * np.minimum(1, t / min(0.2, dur / 3)) * vel

    def call(self, low, high, length=0.34, vel=1.0):
        return ribbit(pitch(low) / 2, pitch(high) / 2, length, 0.6 * vel)

    def ripple(self, names, gap=0.07, vel=1.0):
        out = np.zeros(int((len(names) * gap + 0.7) * SR))
        for i, name in enumerate(names):
            f = pitch(name)
            start = int(i * gap * SR)
            for part in (bubble(f, 0.11, 0.05, 0.5), self.glow(f, 0.6, 0.45), BRIGHT * 0.3 * self.glow(f * 2, 0.6, 0.45)):
                out[start:start + len(part)] += part * (0.6 + 0.4 * i / len(names))
        return out * vel

    def mix(self):
        return Mix(self.ir)


def build(pond):
    b = pond.bank
    out = {}

    def put(name, mix, tail=0.3, wet=0.25, level=-24, stereo=False):
        out[name] = (mix.render(tail, wet), level, stereo)

    def run(mix, names, at, gap, vel=0.8, dur=0.8, grow=0.0, voice=pond.lead):
        for i, name in enumerate(names):
            mix.add(voice(pitch(name), dur, vel + grow * i), at + gap * i, 1, 0.5 * (i / max(1, len(names) - 1) - 0.5))
        return at + gap * (len(names) - 1)

    def shimmer(mix, at, names, gap, vel=0.42):
        for i, name in enumerate(names):
            mix.add(pond.drop(pitch(name), 0.7, vel * (1 - 0.07 * i)), at + gap * i, 1, 0.35 * (-1) ** i)

    put('whoosh', pond.mix().add(air(0.29, 260, 1100, 0.42)), 0, 0, -20)
    tongue = pond.mix().add(smack(0.8)).add(stretch(0.29, 190, 640, 0.62), 0.012)
    tongue.add(suck(0.28, 600, 1700, 0.3), 0.015).add(droplets(0.27, 6, 480, 1250, 0.26, 2), 0.02)
    put('tongue', tongue, 0.03, 0.05, -33.5)
    put('flick', pond.mix().add(smack(0.7)).add(stretch(0.085, 260, 760, 0.7, 0), 0.006).add(suck(0.08, 700, 1700, 0.25, 6, 0.2), 0.006), 0.03, 0.05, -33.5)
    slurp = pond.mix().add(suck(0.33, 380, 1500, 0.75, 8, 0.85, PULL)).add(stretch(0.33, 420, 200, 0.28, 0.1, 1, PULL))
    slurp.add(droplets(0.33, 9, 330, 900, 0.34, 5, 0.8)).add(smack(0.45, 420, 700), 0.325)
    put('slurp', slurp, 0.03, 0.05, -36.5)

    put('tick', pond.mix().add(bubble(640, 0.05, 0.25, 0.7)).add(b.hit('log', 0.05, 0.4, 1.5)), 0.03, 0.05, -34)
    put('add', pond.mix().add(bubble(380, 0.13, 0.9, 0.8)).add(pond.drop(pitch('D5'), 0.22, 0.6), 0.07), 0.08, 0.08, -31)
    put('pop', pond.mix().add(bubble(pitch('G4'), 0.09, 0.9, 1)), 0.05, 0.08, -28)
    put('gulp', pond.mix().add(bubble(260, 0.11, -0.3, 1)).add(bubble(210, 0.15, 0.9, 1), 0.085).add(b.hit('loglow', 0.16, 0.25, 1.3), 0.08), 0.06, 0.08, -25)

    for i, name in enumerate(LADDER):
        f = pitch(name)
        m = pond.mix().add(pond.drop(f * 0.75, 0.14, 0.45)).add(pond.drop(f, 0.32, 1.0), 0.062)
        if i == len(LADDER) - 1:
            m.add(pond.drop(f * 1.25, 0.36, 0.7), 0.124)
        put(f'done-{i + 1}', m, 0.12, 0.1, -28 + max(0, 3 - i) * 0.5)
        put(f'fly-{i + 1}', pond.mix().add(pond.drop(f, 0.18, 0.8)), 0.06, 0.06, -32 + max(0, 3 - i) * 0.5)

    golden = pond.mix().add(pond.ripple(['D5', 'G5', 'B5', 'D6'], 0.075, 1.0)).add(pond.lead(pitch('G4'), 1.0, 0.45), 0.02)
    put('golden', golden, 0.4, 0.4, -26, True)

    for i, (low, high) in enumerate([('D5', 'G5'), ('G5', 'B5'), ('B5', 'D6')]):
        put(f'combo-{i + 1}', pond.mix().add(pond.glow(pitch(low), 0.6, 0.8)).add(pond.glow(pitch(high), 0.6, 0.7), 0.07), 0.25, 0.3, -29)

    put('saved', pond.mix().add(pond.drop(pitch('G4'), 0.2, 0.7)).add(pond.drop(pitch('D5'), 0.4, 0.9), 0.07), 0.15, 0.14, -28)

    quest = pond.mix().add(pond.call('D4', 'G4', 0.32, 0.45)).add(pond.bass(pitch('G3'), 0.8, 0.6), 0.13)
    run(quest, ['G4', 'B4', 'D5', 'G5'], 0.13, 0.062, 0.7, 0.7, 0.05)
    put('quest', quest, 0.5, 0.35, -25, True)

    melody = [('D4', 0), ('G4', 1), ('B4', 2), ('A4', 3), ('D5', 4), ('G5', 6)]

    def phrase(m, at, gap, vel=0.85):
        for i, (name, beat) in enumerate(melody):
            m.add(pond.lead(pitch(name), 1.5 if beat == 6 else 0.75, vel), at + beat * gap, 1, -0.2 + 0.08 * i)
        return at + 6 * gap

    reward = pond.mix().add(pond.thump(0.7)).add(pond.bass(pitch('G3'), 1.0, 0.7))
    end = run(reward, ['G4', 'D5', 'B4', 'G5'], 0, 0.07, 0.8, 1.1)
    reward.add(pond.bloom(['G4', 'B4', 'D5'], 0.9, 0.9), end).add(pond.call('D4', 'G4', 0.34, 0.45), end + 0.12)
    shimmer(reward, end + 0.2, ['D5', 'B5', 'G5'], 0.16)
    put('reward', reward, 0.6, 0.4, -24.5, True)

    day = pond.mix().add(pond.bass(pitch('G3'), 0.8, 0.6), 0.1)
    end = phrase(day, 0, 0.1)
    day.add(pond.bass(pitch('C4'), 0.6, 0.45), 0.3).add(pond.bass(pitch('D4'), 0.6, 0.45), 0.4).add(pond.bass(pitch('G3'), 1.1, 0.5), end).add(pond.thump(0.7), end)
    day.add(pond.bloom(['D4', 'G4', 'B4'], 1.2, 0.9), end - 0.05)
    day.add(pond.lead(pitch('G4'), 1.5, 0.5), end).add(pond.lead(pitch('B5'), 1.4, 0.5), end + 0.04)
    day.add(pond.call('D4', 'G4', 0.36, 0.5), end + 0.45, 1, -0.3).add(pond.call('G4', 'B4', 0.32, 0.36), end + 0.72, 1, 0.3)
    shimmer(day, end + 0.22, ['D5', 'G5', 'B5', 'D6', 'G5'], 0.16)
    put('day', day, 0.8, 0.42, -24, True)

    streak = pond.mix()
    end = run(streak, ['G3', 'D4', 'G4', 'A4', 'B4', 'D5'], 0, 0.062, 0.5, 0.6, 0.05)
    end += 0.1
    streak.add(pond.thump(0.75), end).add(pond.bass(pitch('G3'), 0.9, 0.5), end).add(pond.lead(pitch('G5'), 1.4, 0.8), end).add(pond.lead(pitch('B4'), 1.3, 0.45), end)
    shimmer(streak, end + 0.2, ['D5', 'G5', 'B5', 'G5'], 0.16)
    streak.add(pond.bloom(['G4', 'D5'], 0.9, 0.9), end).add(pond.call('G4', 'B4', 0.32, 0.45), end + 0.28)
    put('streak', streak, 0.7, 0.4, -24.5, True)

    mile = pond.mix().add(pond.bass(pitch('G3'), 0.8, 0.65), 0.11).add(pond.bass(pitch('C4'), 0.6, 0.5), 0.33).add(pond.bass(pitch('D4'), 0.6, 0.5), 0.44)
    mid = phrase(mile, 0, 0.11)
    mile.add(pond.bass(pitch('E4'), 0.8, 0.5), mid)
    top = run(mile, ['D5', 'E5', 'D5'], mid + 0.24, 0.11, 0.7, 0.7) + 0.24
    mile.add(pond.thump(0.8), top)
    mile.add(pond.bass(pitch('C4'), 0.7, 0.5), mid + 0.24).add(pond.bass(pitch('D4'), 0.7, 0.55), mid + 0.46)
    mile.add(pond.bass(pitch('G3'), 1.3, 0.55), top).add(pond.lead(pitch('G5'), 1.9, 0.9), top).add(pond.lead(pitch('B4'), 1.9, 0.5), top)
    mile.add(pond.bloom(['D4', 'G4', 'B4'], 1.6, 0.9), top - 0.05).add(pond.lead(pitch('B5'), 1.6, 0.5), top + 0.04)
    for i, (low, high) in enumerate([('D4', 'G4'), ('G4', 'B4'), ('B4', 'D5')]):
        mile.add(pond.call(low, high, 0.34, 0.42), top + 0.5 + 0.24 * i, 1, [-0.4, 0.4, 0][i])
    shimmer(mile, top + 0.26, ['D5', 'G5', 'B5', 'D6', 'B5', 'G5', 'D6'], 0.18)
    put('milestone', mile, 0.9, 0.42, -23.5, True)

    leap = pond.mix().add(splash(0.5, 0.45)).add(bubble(230, 0.18, 0.9, 0.7)).add(pond.bass(pitch('G3'), 0.8, 0.55), 0.03)
    end = run(leap, ['G4', 'D5', 'G5'], 0.05, 0.1, 0.8, 1.1)
    leap.add(pond.call('D4', 'G4', 0.32, 0.4), 0.4)
    shimmer(leap, end + 0.2, ['D5', 'B5', 'G5'], 0.16)
    put('leap', leap, 0.6, 0.38, -24.5, True)

    shake = pond.mix()
    for i, (at, rate) in enumerate([(0, 1.1), (0.115, 1.26), (0.23, 1.1), (0.345, 1.38)]):
        shake.add(b.hit('log', 0.14, 0.6, rate, 1100), at).add(b.hit('shaker', 0.08, 0.1, 0.7, 1800), at + 0.02)
    put('box-shake', shake, 0.08, 0.12, -28)
    put('box-open', pond.mix().add(bubble(280, 0.14, 1.2, 1)).add(b.hit('log', 0.2, 0.35, 0.95, 1100)).add(pond.ripple(['G4', 'D5', 'G5'], 0.07, 0.7), 0.05), 0.3, 0.32, -25, True)

    def toot(names, dur, vel):
        return sum(b.note('ocarina', pitch(name), dur, 0.3, ([0, 0.07, dur * 0.8, dur], [-0.8, 0, 0, -0.7]), 2.2, 0.04) for name in names) * vel

    depart = pond.mix().add(toot(['G4', 'B4', 'D5'], 0.22, 0.7)).add(toot(['G4', 'B4', 'D5'], 0.6, 0.7), 0.29)
    for i in range(6):
        depart.add(b.hit('log', 0.12, 0.3 * (1 - i * 0.12), 1.1 if i % 2 else 0.9, 900), 0.6 + 0.17 * i, 1, -0.3 + 0.12 * i)
    run(depart, ['G4', 'A4', 'B4', 'D5'], 0.88, 0.14, 0.7, 0.8)
    put('depart', depart, 0.5, 0.32, -25.5, True)

    home = pond.mix().add(toot(['G4', 'D5'], 0.36, 0.6))
    end = run(home, ['D5', 'B4', 'A4', 'G4'], 0.34, 0.14, 0.75, 0.9)
    home.add(pond.call('D4', 'G4', 0.36, 0.5), end + 0.12).add(pond.bloom(['G4', 'B4'], 0.8, 0.9), end)
    shimmer(home, end + 0.18, ['D5', 'G5', 'B5'], 0.16, 0.38)
    put('return', home, 0.5, 0.36, -24.5, True)

    story = pond.mix().add(air(0.24, 500, 1700, 0.4, 0.12)).add(pond.glow(pitch('G5'), 1.1, 0.45), 0.36)
    run(story, ['B4', 'E5'], 0.12, 0.12, 0.6, 0.9)
    put('story', story, 0.4, 0.42, -26, True)

    put('equip', pond.mix().add(air(0.17, 350, 1300, 0.35, 0.22)).add(pond.lead(pitch('G5'), 0.4, 0.5), 0.09).add(bubble(420, 0.08, 0.6, 0.35), 0.08), 0.15, 0.18, -28)

    for tier in range(5):
        m = pond.mix().add(pond.bass(pitch('G3'), 0.8, 0.45 + 0.08 * tier))
        end = run(m, ['G4', 'B4', 'D5', 'G5'][:2 + min(tier, 2)], 0, 0.09, 0.75, 1.0)
        if tier >= 2:
            m.add(pond.call('D4', 'G4', 0.32, 0.42), end + 0.16)
        if tier >= 3:
            m.add(pond.bloom(['G4', 'B4', 'D5'], 0.9, 0.9), end)
            shimmer(m, end + 0.2, ['D5', 'G5', 'B5', 'G5'][:tier], 0.16)
        if tier >= 4:
            m.add(pond.call('G4', 'B4', 0.32, 0.34), end + 0.46, 1, 0.3)
        put(f'buy-{tier + 1}', m, 0.3 + 0.08 * tier, 0.32, -26.5 + 0.5 * tier, tier >= 2)

    put('piece', pond.mix().add(b.hit('log', 0.14, 0.55, 1.2, 1200)).add(pond.lead(pitch('D5'), 0.7, 0.7), 0.05).add(pond.lead(pitch('G5'), 0.8, 0.4), 0.14), 0.25, 0.25, -25.5)

    plus = pond.mix().add(pond.pad(['G3', 'D4', 'B4'], 1.2, 0.7)).add(pond.bass(pitch('G3'), 1.0, 0.55))
    end = phrase(plus, 0.1, 0.14, 0.8)
    plus.add(pond.thump(0.7), end).add(pond.pad(['C4', 'E4', 'G4'], 0.8, 0.6), 0.48).add(pond.bloom(['D4', 'G4', 'B4'], 1.6, 0.9), end - 0.05)
    plus.add(pond.bass(pitch('C4'), 0.8, 0.45), 0.52).add(pond.bass(pitch('G3'), 1.2, 0.5), end)
    plus.add(pond.lead(pitch('D5'), 1.4, 0.5), end + 0.02).add(pond.lead(pitch('B5'), 1.6, 0.55), end + 0.04)
    plus.add(pond.call('D4', 'G4', 0.38, 0.4), end + 0.62)
    plus.add(pond.lead(pitch('G4'), 1.9, 0.55), end)
    shimmer(plus, end + 0.26, ['D5', 'G5', 'B5', 'D6', 'B5', 'G5'], 0.18)
    put('plus', plus, 0.9, 0.46, -24, True)

    sad = voice([(0, pitch('D4') / 1), (0.3, pitch('D4')), (1, pitch('B3'))], [(0, 'o'), (1, 'oo')], 0.26, vel=0.45)
    put('miss', pond.mix().add(bubble(330, 0.13, -0.35, 0.8)).add(sad, 0.05), 0.12, 0.18, -28)
    put('chime', pond.mix().add(pond.lead(pitch('D5'), 0.9, 0.75)).add(pond.lead(pitch('G5'), 1.3, 0.75), 0.18).add(pond.glow(pitch('G4'), 0.9, 0.3), 0.18).add(pond.lead(pitch('B5'), 1.0, 0.34), 0.36), 0.5, 0.38, -24.5)

    for i, (low, high, length) in enumerate([('D4', 'G4', 0.32), ('G4', 'E4', 0.3), ('E4', 'A4', 0.36)]):
        put(f'frog-{i + 1}', pond.mix().add(pond.call(low, high, length)).add(bubble(pitch(high) / 2, 0.1, 0.3, 0.25), length * 0.42), 0.15, 0.18, -26)
    return out


def loudness(channels):
    x = np.mean(channels, 0)
    x = filt(x, 250, 'high') + 0.58 * filt(x, 1500, 'high')
    win = int(0.1 * SR)
    power = np.convolve(x ** 2, np.ones(win) / win, 'valid') if len(x) > win else np.array([np.sum(x ** 2) / win])
    return 10 * np.log10(power.max() + 1e-12)


def master(channels, level):
    env = np.maximum(np.abs(channels[0]), np.abs(channels[1]))
    last = len(env) - np.argmax(env[::-1] > env.max() * db(-50))
    channels = [fade(c[:last], 0.001, min(0.2, last / SR * 0.35)) for c in channels]
    gain = db(level + 1.6 - loudness(channels))
    return [c * min(gain, 0.8 / env.max()) for c in channels]


def write(path, channels, stereo):
    data = np.stack(channels, 1) if stereo else np.mean(channels, 0)
    rate = '96k' if stereo else '64k'
    command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2' if stereo else '1', '-i', '-', '-map_metadata', '-1', '-b:a', rate, str(path)]
    subprocess.run(command, input=data.astype('<f4').tobytes(), check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--samples', required=True)
    parser.add_argument('--tone', choices=['wood', 'felt'], default='wood')
    parser.add_argument('--bright', type=float, default=BRIGHT)
    parser.add_argument('--key', type=int, default=KEY)
    parser.add_argument('--out', default='public/sounds')
    args = parser.parse_args()
    globals().update(BRIGHT=args.bright, KEY=args.key)
    target = Path(args.out)
    target.mkdir(parents=True, exist_ok=True)
    for name, (channels, level, stereo) in build(Pond(Bank(args.samples), args.tone)).items():
        write(target / f'{name}.mp3', master(channels, level), stereo)


if __name__ == '__main__':
    main()
