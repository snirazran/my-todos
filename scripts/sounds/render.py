import argparse
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
RNG = np.random.default_rng(7)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
LADDER = ['D5', 'E5', 'F#5', 'A5', 'B5', 'D6', 'E6', 'F#6']


def hz(name):
    semis = NOTE[name[0]] + (1 if '#' in name else 0) + 12 * (int(name[-1]) + 1)
    return 440 * 2 ** ((semis - 69) / 12)


def db(value):
    return 10 ** (value / 20)


def filt(x, cut, kind, order=2):
    return sosfilt(butter(order, cut, kind, fs=SR, output='sos'), x)


def fade(x, attack=0.001, release=0.02):
    x = x.copy()
    a, r = max(1, int(attack * SR)), max(1, int(release * SR))
    a, r = min(a, len(x)), min(r, len(x))
    x[:a] *= np.linspace(0, 1, a)
    x[-r:] *= np.linspace(1, 0, r) ** 2
    return x


class Bank:
    def __init__(self, root):
        self.root = Path(root)
        self.cache = {}
        struck = 'Idiophones/Struck Idiophones/'
        self.sets = {
            'kalimba': self.pitched('Idiophones/Plucked Idiophones/Kalimba, Tanzania', {
                'G3_k6': 396, 'A#3_k18': 482, 'C#4_k5': 557, 'D#4_k4': 634, 'F4_k3': 709,
                'A#4_k2': 958, 'E5_k25': 1302, 'F#5_k1': 1461, 'C#6_k27': 2264, 'D#3_k7': 320}, 'MBira3_pluck_Main_{}_50_100_rr2.wav'),
            'chime': self.pitched(struck + 'Hand Chimes', {
                'D3': 295, 'F#3': 373, 'A#3': 467, 'D4': 587, 'F#4': 742, 'A4': 881,
                'D5': 1173, 'F#5': 1481, 'A#5': 1868, 'C6': 2090}, 'sus_{}_r01_main.wav'),
            'balafon': self.pitched(struck + 'Balafon/Soft Mallet', {
                'C#3_vl3_rr1': 279, 'F3_vl3_rr1': 352, 'C4_vl3_rr2': 521, 'F4_vl3_rr1': 700,
                'C5_vl3_rr1': 1046, 'F5_vl3_rr1': 1386}, 'EthnicXylo_softM_{}_Mid.wav'),
            'glock': self.pitched(struck + 'Glockenspiel', {
                'G4_01': 788, 'C5_01': 1054, 'G5_01': 1579, 'C6_01': 2112, 'G6_01': 3165, 'C7_01': 4244}, 'glock_medium_{}.wav'),
            'ocarina': self.pitched('Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/Sus', {
                'A3': 440, 'C#4': 555, 'E4': 658, 'F#4': 743, 'A4': 886, 'C#5': 1112}, 'StdOcarina_Sus_{}.wav'),
        }
        harp = 'Chordophones/Composite Chordophones/Folk Harp'
        names = {}
        for path in sorted((self.root / harp).glob('EWHarp_Normal_*_v2_RR1.wav')):
            note = path.name.split('_')[2]
            names[note] = hz(note) * 2
        self.sets['harp'] = self.pitched(harp, names, 'EWHarp_Normal_{}_v2_RR1.wav')
        self.sets['glass'] = self.pitched('Idiophones/Friction Idiophones/Wine Glasses/Sustains/Fast', {
            'glass1_D#4_Fast_1_main': 630, 'glass2_F#4_Fast_1_Main': 734, 'glass4_D5_Fast_1_Main': 1177}, '{}.wav')
        self.oneshots = {
            'log': struck + 'Slit Drum/LogDrumHi_MedM_v3_rr1_Sum.wav',
            'loglow': struck + 'Slit Drum/LogDrumLo_MedM_v3_rr1_Sum.wav',
            'wood': struck + 'Woodblock/wood_click_f_rr1.wav',
            'guiro': struck + 'Guiro/Legacy/guiro_short.wav',
            'guirolong': struck + 'Guiro/Legacy/guiro_long2.wav',
            'shaker': struck + 'Shaker, Small/Mid_ShakerHighFaster_Down_rr2.wav',
            'belltree': struck + 'Bell Tree/Stroke/BellTree_Stroke_3_Mid.wav',
            'marktree': struck + 'Mark Trees/Legacy/windchimes_fastAsc1.wav',
        }

    def pitched(self, folder, names, pattern):
        return [(freq, folder + '/' + pattern.format(name)) for name, freq in names.items()]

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

    def note(self, kind, freq, dur, vel=1.0, bend=None):
        source, rel = min(self.sets[kind], key=lambda item: abs(np.log(freq / item[0])))
        x = self.load(rel)
        n = int(dur * SR)
        rate = np.full(n, freq / source)
        if bend is not None:
            rate = rate * 2 ** (np.interp(np.arange(n) / SR, bend[0], bend[1]) / 12)
        pos = np.cumsum(rate) - rate[0]
        y = np.interp(pos, np.arange(len(x)), x, right=0)
        y = filt(y, max(60, freq * 0.72), 'high', 4)
        return fade(y, 0.001, min(0.35, dur * 0.45)) * vel

    def hit(self, name, dur, vel=1.0, rate=1.0):
        x = self.load(self.oneshots[name])
        n = int(dur * SR)
        y = np.interp(np.arange(n) * rate, np.arange(len(x)), x, right=0)
        return fade(y, 0.001, dur * 0.45) * vel


def bubble(freq, dur=0.12, rise=0.6, vel=1.0):
    t = np.arange(int(dur * SR)) / SR
    curve = freq * (1 + rise * (t / dur) ** 1.4)
    phase = 2 * np.pi * np.cumsum(curve) / SR
    env = np.exp(-t * 5.2 / dur) * (1 - np.exp(-t * 900))
    return fade((np.sin(phase) + 0.12 * np.sin(2 * phase)) * env, 0.0005, 0.01) * vel


def splash(dur=0.5, vel=1.0, seed=3):
    rng = np.random.default_rng(seed)
    out = np.zeros(int(dur * SR))
    for _ in range(26):
        at = rng.beta(1.1, 3.2) * dur * 0.75
        drop = bubble(rng.uniform(700, 2600), rng.uniform(0.02, 0.06), rng.uniform(0.2, 0.8), rng.uniform(0.08, 0.35))
        start = int(at * SR)
        out[start:start + len(drop)] += drop[:len(out) - start]
    t = np.arange(len(out)) / SR
    air = filt(filt(rng.normal(0, 1, len(out)), 900, 'high'), 5200, 'low') * np.exp(-t * 13) * 0.12
    return fade(out + air, 0.002, 0.08) * vel


VOWELS = {
    'oo': (340, 760, 2500), 'o': (520, 980, 2700), 'a': (900, 1550, 2900),
    'i': (430, 2350, 3300), 'e': (620, 2050, 3100), 'm': (260, 900, 2300),
}


def voice(freqs, vowels, dur, croak=0.0, croak_until=1.0, vel=1.0, breath=0.012, size=1.18):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    rng = np.random.default_rng(int(freqs[0][1] * 10) % 9973)
    drift = np.interp(t, np.linspace(0, dur, 14), rng.normal(0, 0.09, 14))
    f0 = np.exp(np.interp(u, [p[0] for p in freqs], np.log([p[1] for p in freqs]))) * 2 ** (drift / 12)
    phase = 2 * np.pi * np.cumsum(f0) / SR
    keys = [p[0] for p in vowels]
    tracks = [np.interp(u, keys, [VOWELS[p[1]][i] * size for p in vowels]) for i in range(3)]
    out = np.zeros(n)
    for k in range(1, int(7000 / f0.min()) + 1):
        fk = f0 * k
        amp = np.zeros(n)
        for track, width, level in zip(tracks, (130, 190, 320), (1.0, 0.6, 0.2)):
            amp += level / (1 + ((fk - track) / width) ** 2)
        amp = (amp + 0.05 / k) * k ** -0.55 * (fk < 7000)
        out += amp * np.sin(phase * k + k * k * 0.31)
    noise = filt(rng.normal(0, 1, n), [900, 4200], 'band')
    out = out / np.abs(out).max() + noise * breath
    if croak:
        gate = np.clip((croak_until - u) * 12, 0, 1) * croak
        pulses = 0.5 + 0.5 * np.cos(2 * np.pi * np.cumsum(np.interp(u, [0, 1], [31, 40])) / SR)
        out *= 1 - gate * (1 - pulses ** 2.2)
    env = np.minimum(1, t / 0.012) * np.interp(u, [0, 0.18, 0.62, 1], [0.8, 1, 0.72, 0])
    return fade(out * env, 0.004, 0.03) * vel


def ribbit(low, high, length=0.34, vel=1.0):
    first = voice([(0, low * 0.94), (0.4, low), (1, low * 1.02)], [(0, 'oo'), (0.45, 'i'), (1, 'm')], length * 0.4, 0.9, 0.95)
    second = voice([(0, high * 0.86), (0.16, high), (0.75, high), (1, high * 0.93)], [(0, 'oo'), (0.25, 'e'), (0.7, 'i'), (1, 'm')], length * 0.66, 0.25, 0.3)
    out = np.zeros(int(length * 1.1 * SR))
    out[:len(first)] += first * 0.75
    at = int(length * 0.42 * SR)
    out[at:at + len(second)] += second[:len(out) - at]
    return out * vel


def hop(low, high, dur=0.26, vel=1.0):
    return voice([(0, low), (0.35, low * 0.92), (1, high)], [(0, 'oo'), (0.6, 'o'), (1, 'i')], dur, 0.0, 1, vel)


def room(seconds, bright, seed):
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * SR)) / SR
    channels = []
    for _ in range(2):
        tail = rng.normal(0, 1, len(t)) * np.exp(-t * 6.9 / seconds) * np.minimum(1, t / 0.018)
        tail = filt(filt(tail, 320, 'high'), bright, 'low')
        for _ in range(7):
            tail[int(rng.uniform(0.006, 0.045) * SR)] += rng.choice([-1, 1]) * rng.uniform(1.5, 3)
        channels.append(tail / np.sqrt(np.sum(tail ** 2)))
    return np.stack(channels, 1)


class Mix:
    def __init__(self, theme):
        self.theme = theme
        self.parts = []

    def add(self, x, at=0.0, gain=1.0, pan=0.0, wet=1.0):
        self.parts.append((x * gain, int(at * SR), pan, wet))
        return self

    def render(self, tail, wet):
        size = max(start + len(x) for x, start, _, _ in self.parts) + int(tail * SR)
        dry = np.zeros((size, 2))
        send = np.zeros(size)
        for x, start, pan, amount in self.parts:
            angle = (pan + 1) * np.pi / 4
            dry[start:start + len(x), 0] += x * np.cos(angle) * 1.2
            dry[start:start + len(x), 1] += x * np.sin(angle) * 1.2
            send[start:start + len(x)] += x * amount
        wetted = np.stack([fftconvolve(send, self.theme.ir[:, c])[:size] for c in range(2)], 1)
        out = dry + wetted * wet * self.theme.wet
        return fade(out[:, 0], 0.0005, max(0.02, tail * 0.7)), fade(out[:, 1], 0.0005, max(0.02, tail * 0.7))


class Theme:
    def __init__(self, bank, name):
        self.bank = bank
        self.name = name
        self.wet = {'pond': 0.9, 'night': 1.5, 'play': 0.45}[name]
        self.ir = room(*{'pond': (0.9, 5200), 'night': (1.9, 6400), 'play': (0.45, 4600)}[name], 11)

    def lead(self, freq, dur=0.7, vel=1.0):
        note = self.bank.note
        if self.name == 'pond':
            x = note('kalimba', freq, dur, 0.8)
            x += note('chime', freq, dur, 0.34)
            drop = bubble(freq, 0.09, 0.05, 0.3)
            x[:len(drop)] += drop[:len(x)]
        elif self.name == 'night':
            x = note('chime', freq, dur * 1.35, 0.7)
            x += note('harp', freq, dur * 1.35, 0.55)
        else:
            x = note('balafon', freq, dur * 0.7, 0.95)
            x += note('kalimba', freq, dur * 0.7, 0.35)
        return x * vel

    def spark(self, freq, dur=1.0, vel=1.0):
        note = self.bank.note
        if self.name == 'play':
            return note('glock', freq, dur * 0.7, 0.5 * vel)
        return (note('glock', freq, dur, 0.26) + note('chime', freq, dur, 0.3)) * vel

    def bass(self, freq, dur=0.6, vel=1.0):
        if self.name == 'night':
            return self.bank.note('harp', freq, dur * 1.1, 0.42 * vel)
        x = self.bank.note('balafon', freq, dur, 0.7 * vel)
        thump = self.bank.hit('log', min(dur, 0.3), 0.3 * vel, freq / 155 if freq < 400 else 1.6)
        x[:len(thump)] += thump
        return x

    def pad(self, freqs, dur, vel=1.0):
        n = int(dur * SR)
        out = np.zeros(n)
        if self.name == 'play':
            for f in freqs:
                out += self.bank.note('ocarina', f, dur, 0.22)
        elif self.name == 'night':
            for f in freqs:
                out += self.bank.note('glass', f, dur, 0.4)
        else:
            for i, f in enumerate(freqs):
                out += voice([(0, f * 0.985), (0.1, f), (1, f)], [(0, 'oo'), (0.3, 'o'), (1, 'oo')], dur, 0, 1, 0.3, 0.004)
        t = np.arange(n) / SR
        return out * np.minimum(1, t / min(0.12, dur / 4)) * vel

    def call(self, low, high, length=0.34, vel=1.0):
        if self.name == 'pond':
            return ribbit(low / 2, high / 2, length, 0.62 * vel)
        kind = 'harp' if self.name == 'night' else 'ocarina'
        out = np.zeros(int((length + (0.5 if self.name == 'night' else 0.02)) * SR))
        a = self.bank.note(kind, low, length * 0.4, 0.55)
        b = self.bank.note(kind, high, len(out) / SR - length * 0.42, 0.6, ([0, 0.05], [-2.5, 0]) if kind == 'ocarina' else None)
        out[:len(a)] += a
        at = int(length * 0.42 * SR)
        out[at:at + len(b)] += b[:len(out) - at]
        return out * vel

    def sweep(self, dur=1.4, vel=1.0):
        return self.bank.hit('marktree', dur, 0.5 * vel, 1.0) * (0.5 if self.name == 'play' else 1)

    def mix(self):
        return Mix(self)


def build(theme):
    b = theme.bank
    out = {}

    def put(name, mix, tail=0.3, wet=0.25, level=-20, stereo=False):
        out[name] = (mix.render(tail, wet), level, stereo)

    put('tick', theme.mix().add(b.hit('wood', 0.05, 0.5, 1.5)).add(bubble(1500, 0.035, 0.3, 0.5)), 0.03, 0.05, -31)
    put('add', theme.mix().add(bubble(430, 0.13, 1.0, 0.9)).add(theme.lead(hz('A5'), 0.4, 0.4), 0.085), 0.2, 0.3, -25)
    put('pop', theme.mix().add(bubble(620, 0.07, 1.3, 1)).add(b.hit('wood', 0.03, 0.25, 0.9)), 0.05, 0.1, -25)
    put('gulp', theme.mix().add(bubble(300, 0.1, -0.35, 1)).add(bubble(230, 0.13, 1.1, 1), 0.085).add(b.hit('loglow', 0.16, 0.35, 1.4), 0.08), 0.06, 0.1, -23)

    for i, name in enumerate(LADDER):
        f = hz(name)
        m = theme.mix().add(theme.call(f * 0.75, f, 0.3, 0.85))
        m.add(theme.lead(f * 0.75, 0.3, 0.45), 0.0).add(theme.lead(f, 0.8, 0.95), 0.126)
        if i >= 3:
            m.add(theme.spark(f * 2 if f * 2 < 2600 else f, 0.8, 0.16 + 0.05 * i), 0.2, 1, 0.3)
        put(f'done-{i + 1}', m, 0.4, 0.3, -21)

    for i, name in enumerate(LADDER):
        f = hz(name)
        put(f'fly-{i + 1}', theme.mix().add(theme.lead(f, 0.35, 0.9)).add(bubble(f / 2, 0.06, 0.8, 0.45)), 0.15, 0.2, -26)

    golden = theme.mix()
    for i, name in enumerate(['A5', 'D6', 'F#6', 'A6']):
        golden.add(theme.spark(hz(name), 1.0, 0.8), 0.06 * i, 1, -0.3 + 0.2 * i)
    golden.add(theme.sweep(1.1, 0.35), 0.05)
    put('golden', golden, 0.5, 0.5, -21, True)

    for i, name in enumerate(['A5', 'D6', 'F#6']):
        f = hz(name)
        put(f'combo-{i + 1}', theme.mix().add(theme.spark(f, 0.6, 0.7)).add(theme.spark(f * 1.5, 0.6, 0.45), 0.06), 0.3, 0.4, -25)

    put('saved', theme.mix().add(theme.lead(hz('D5'), 0.4, 0.8)).add(theme.lead(hz('A5'), 0.8, 1), 0.1).add(theme.spark(hz('D6'), 0.7, 0.3), 0.1), 0.35, 0.3, -23)

    quest = theme.mix().add(theme.call(hz('A4'), hz('D5'), 0.3, 0.9)).add(theme.bass(hz('D4'), 0.5, 0.6), 0.126)
    for i, name in enumerate(['D5', 'F#5', 'A5', 'D6']):
        quest.add(theme.lead(hz(name), 0.8, 0.75 + 0.08 * i), 0.126 + 0.085 * i, 1, -0.3 + 0.2 * i)
    quest.add(theme.spark(hz('A6') / 1, 0.9, 0.35), 0.47, 1, 0.3)
    put('quest', quest, 0.6, 0.4, -23, True)

    def phrase(m, at=0.0, gap=0.15, vel=1.0, up=1.0):
        steps = [('A4', 0), ('D5', 1), ('F#5', 2), ('E5', 3), ('A5', 4), ('D6', 6)]
        for i, (name, beat) in enumerate(steps):
            m.add(theme.lead(hz(name) * up, 1.4 if beat == 6 else 0.7, vel * (0.8 + 0.05 * i)), at + beat * gap, 1, -0.25 + 0.1 * i)
        return at + 6 * gap

    reward = theme.mix().add(theme.bass(hz('D4'), 0.7, 0.8))
    for i, name in enumerate(['D5', 'A5', 'F#5', 'D6']):
        reward.add(theme.lead(hz(name), 1.0, 0.85), 0.075 * i, 1, -0.3 + 0.2 * i)
    reward.add(theme.call(hz('A4'), hz('D5'), 0.32, 1.0), 0.33)
    reward.add(theme.pad([hz('D5'), hz('F#5'), hz('A5')], 0.9, 0.5), 0.46)
    for i, name in enumerate(['A5', 'D6', 'F#6', 'A6']):
        reward.add(theme.spark(hz(name), 1.2, 0.55), 0.46 + 0.07 * i, 1, 0.4 - 0.25 * i)
    reward.add(theme.sweep(1.5, 0.4), 0.42)
    put('reward', reward, 0.7, 0.45, -22, True)

    day = theme.mix().add(theme.call(hz('A4'), hz('D5'), 0.32, 1.0)).add(theme.bass(hz('D4'), 0.6, 0.7), 0.134)
    end = phrase(day, 0.0, 0.145)
    day.add(theme.bass(hz('G4') / 1, 0.6, 0.55), 0.435).add(theme.bass(hz('A4'), 0.6, 0.55), 0.58)
    day.add(theme.bass(hz('D4'), 1.2, 0.9), end)
    day.add(theme.pad([hz('A4'), hz('D5'), hz('F#5')], 1.3, 0.75), end)
    day.add(theme.call(hz('A4'), hz('D5'), 0.34, 0.9), end + 0.42, 1, -0.35).add(theme.call(hz('D5'), hz('F#5'), 0.3, 0.7), end + 0.62, 1, 0.4)
    for i, name in enumerate(['F#5', 'A5', 'D6', 'F#6', 'A6']):
        day.add(theme.spark(hz(name), 1.5, 0.5), end + 0.06 * i, 1, -0.4 + 0.2 * i)
    day.add(theme.sweep(2.0, 0.5), end - 0.1)
    put('day', day, 0.9, 0.5, -21, True)

    streak = theme.mix()
    for i, name in enumerate(['D4', 'A4', 'D5', 'E5', 'F#5', 'A5']):
        streak.add(theme.lead(hz(name), 0.6, 0.55 + 0.07 * i), 0.07 * i, 1, -0.4 + 0.15 * i)
    streak.add(hop(hz('A3'), hz('D5') / 2, 0.36, 0.4) if theme.name == 'pond' else b.note('ocarina', hz('D5'), 0.36, 0.3, ([0, 0.36], [-7, 0])), 0.04)
    streak.add(theme.bass(hz('D4'), 1.0, 0.9), 0.46).add(theme.lead(hz('D6'), 1.4, 1), 0.46)
    streak.add(theme.pad([hz('D5'), hz('A5')], 1.0, 0.6), 0.46).add(theme.call(hz('D5'), hz('F#5'), 0.3, 0.9), 0.66)
    for i, name in enumerate(['A5', 'D6', 'F#6']):
        streak.add(theme.spark(hz(name), 1.3, 0.55), 0.46 + 0.075 * i, 1, 0.3 - 0.3 * i)
    put('streak', streak, 0.8, 0.45, -22, True)

    mile = theme.mix().add(theme.call(hz('A4'), hz('D5'), 0.32, 1.0)).add(theme.sweep(1.6, 0.4), 0.2)
    first = phrase(mile, 0.0, 0.14, 0.9)
    mile.add(theme.bass(hz('D4'), 0.6, 0.8), 0.134).add(theme.bass(hz('G4'), 0.6, 0.7), 0.42).add(theme.bass(hz('A4'), 0.6, 0.7), 0.56)
    for i, name in enumerate(['D6', 'E6', 'F#6', 'E6', 'A6']):
        mile.add(theme.spark(hz(name), 1.0, 0.6), first + 0.3 + 0.12 * i, 1, -0.4 + 0.2 * i)
        mile.add(theme.lead(hz(name) / 2, 0.7, 0.75), first + 0.3 + 0.12 * i)
    top = first + 0.3 + 0.12 * 5
    mile.add(theme.bass(hz('B4') / 2, 0.8, 0.7), first).add(theme.bass(hz('G4'), 0.8, 0.7), first + 0.3).add(theme.bass(hz('A4'), 0.8, 0.8), first + 0.54)
    mile.add(theme.bass(hz('D4'), 1.6, 1.0), top + 0.06).add(theme.lead(hz('D6'), 1.8, 1.0), top + 0.06)
    mile.add(theme.pad([hz('D4'), hz('A4'), hz('D5'), hz('F#5')], 2.0, 0.8), top + 0.06)
    for i, at in enumerate([0.42, 0.6, 0.78]):
        mile.add(theme.call(hz(['A4', 'D5', 'F#5'][i]), hz(['D5', 'F#5', 'A5'][i]), 0.3, 0.8), top + at, 1, [-0.5, 0.5, 0][i])
    for i, name in enumerate(['D6', 'F#6', 'A6', 'D7', 'A6', 'D7']):
        mile.add(theme.spark(hz(name), 1.6, 0.45), top + 0.06 + 0.08 * i, 1, 0.5 - 0.2 * i)
    mile.add(theme.sweep(2.4, 0.6), top)
    put('milestone', mile, 1.1, 0.5, -20.5, True)

    leap = theme.mix()
    leap.add(splash(0.5, 0.7), 0.0).add(bubble(260, 0.16, 1.2, 0.8), 0.0).add(theme.bass(hz('D4'), 0.9, 0.9), 0.02)
    for i, name in enumerate(['D5', 'A5', 'D6']):
        leap.add(theme.lead(hz(name), 1.1, 0.85), 0.02 + 0.09 * i, 1, -0.3 + 0.3 * i)
    leap.add(theme.call(hz('A4'), hz('D5'), 0.3, 1), 0.34)
    for i, name in enumerate(['F#6', 'A6']):
        leap.add(theme.spark(hz(name), 1.2, 0.55), 0.46 + 0.08 * i)
    put('leap', leap, 0.7, 0.45, -22, True)

    shake = theme.mix()
    for i, (at, rate) in enumerate([(0, 1.5), (0.11, 1.72), (0.22, 1.5), (0.33, 1.9)]):
        shake.add(b.hit('log', 0.12, 0.6, rate), at).add(b.hit('shaker', 0.09, 0.3, 1.1), at + 0.02, 1, -0.2 + 0.15 * i)
    put('box-shake', shake, 0.08, 0.15, -25)
    put('box-open', theme.mix().add(bubble(380, 0.11, 1.6, 1)).add(b.hit('log', 0.2, 0.5, 1.1)).add(theme.sweep(0.9, 0.35), 0.03), 0.4, 0.4, -21, True)

    def toot(freqs, dur, vel):
        x = sum(b.note('ocarina', f, dur, 0.3, ([0, 0.05, dur * 0.85, dur], [-1.2, 0, 0, -1.5])) for f in freqs)
        return x * vel
    depart = theme.mix().add(toot([hz('D5'), hz('F#5'), hz('A5')], 0.2, 1)).add(toot([hz('D5'), hz('F#5'), hz('A5')], 0.62, 1), 0.27)
    for i in range(8):
        depart.add(b.hit('shaker', 0.1, 0.42 * (1 - i * 0.075), 1.15 if i % 2 else 0.9), 0.55 + 0.16 * i * (1 - i * 0.022), 1, -0.4 + 0.12 * i)
        depart.add(b.hit('log', 0.1, 0.3 * (1 - i * 0.09), 1.3 if i % 2 else 1.05), 0.55 + 0.16 * i * (1 - i * 0.022), 1, -0.4 + 0.12 * i)
    for i, name in enumerate(['D5', 'E5', 'F#5', 'A5', 'D6']):
        depart.add(theme.lead(hz(name), 0.7, 0.7), 0.87 + 0.12 * i)
    put('depart', depart, 0.6, 0.35, -23, True)

    home = theme.mix().add(toot([hz('D5'), hz('A5')], 0.34, 0.8))
    for i, name in enumerate(['A5', 'F#5', 'E5', 'D5']):
        home.add(theme.lead(hz(name), 0.8, 0.75), 0.32 + 0.12 * i, 1, 0.3 - 0.15 * i)
    home.add(theme.call(hz('A4'), hz('D5'), 0.34, 1), 0.84).add(theme.pad([hz('D5'), hz('F#5')], 0.8, 0.45), 0.8)
    put('return', home, 0.6, 0.4, -21, True)

    page = filt(RNG.normal(0, 1, int(0.22 * SR)), [1800, 7000], 'band')
    page *= np.interp(np.arange(len(page)) / len(page), [0, 0.35, 0.6, 1], [0, 0.35, 0.18, 0])
    put('story', theme.mix().add(page, 0, 0.25).add(theme.lead(hz('F#5'), 0.7, 0.6), 0.12).add(theme.lead(hz('B5'), 0.9, 0.6), 0.22).add(theme.spark(hz('E6'), 1.0, 0.35), 0.32), 0.5, 0.5, -23, True)

    cloth = filt(RNG.normal(0, 1, int(0.16 * SR)), [900, 5200], 'band') * np.interp(np.arange(int(0.16 * SR)), [0, 1200, 3000, 4200, 7056], [0, 0.6, 0.15, 0.5, 0])
    put('equip', theme.mix().add(cloth, 0, 0.3).add(theme.lead(hz('D6'), 0.35, 0.5), 0.09).add(bubble(700, 0.06, 0.9, 0.4), 0.08), 0.15, 0.2, -25)

    scale = ['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6']
    for tier in range(5):
        m = theme.mix().add(theme.bass(hz('D4'), 0.6, 0.5 + 0.1 * tier))
        count = 2 + tier
        for i in range(count):
            f = hz(scale[i])
            m.add(theme.lead(f, 0.9, 0.8) if f < 1300 else theme.spark(f, 1.1, 0.75), 0.075 * i, 1, -0.3 + 0.12 * i)
        if tier >= 2:
            m.add(theme.call(hz('A4'), hz('D5'), 0.3, 0.9), 0.075 * count + 0.05)
        if tier >= 3:
            m.add(theme.pad([hz('D5'), hz('F#5'), hz('A5')], 1.0, 0.6), 0.075 * count).add(theme.sweep(1.5, 0.45), 0.075 * count)
        if tier >= 4:
            for i, name in enumerate(['D6', 'A6', 'F#6', 'D7']):
                m.add(theme.spark(hz(name), 1.4, 0.5), 0.075 * count + 0.35 + 0.09 * i, 1, -0.4 + 0.27 * i)
        put(f'buy-{tier + 1}', m, 0.35 + 0.1 * tier, 0.35, -23.5 + 0.7 * tier, tier >= 2)

    put('piece', theme.mix().add(b.hit('wood', 0.06, 0.5, 0.8)).add(b.hit('log', 0.12, 0.4, 1.7), 0.012).add(theme.lead(hz('A5'), 0.6, 0.8), 0.05).add(theme.spark(hz('E6'), 0.7, 0.3), 0.13), 0.3, 0.3, -22)

    plus = theme.mix().add(theme.pad([hz('D4'), hz('A4'), hz('F#5')], 1.0, 0.6)).add(theme.bass(hz('D4'), 0.9, 0.7))
    end = phrase(plus, 0.1, 0.19, 0.9)
    plus.add(theme.pad([hz('G4'), hz('B4'), hz('D5')], 0.7, 0.55), 0.6).add(theme.pad([hz('D4'), hz('A4'), hz('D5'), hz('F#5')], 1.9, 0.85), end)
    plus.add(theme.bass(hz('G4') / 2, 0.8, 0.6), 0.6).add(theme.bass(hz('D4'), 1.5, 0.9), end)
    plus.add(theme.call(hz('A4'), hz('D5'), 0.36, 0.9), end + 0.55)
    for i, name in enumerate(['A5', 'D6', 'F#6', 'A6', 'D7']):
        plus.add(theme.spark(hz(name), 1.7, 0.5), end + 0.09 * i, 1, -0.4 + 0.2 * i)
    plus.add(theme.sweep(2.2, 0.55), end - 0.05)
    put('plus', plus, 1.1, 0.55, -21, True)

    if theme.name == 'pond':
        sad = voice([(0, hz('A4') / 2), (0.3, hz('A4') / 2), (1, hz('E4') / 2)], [(0, 'o'), (1, 'oo')], 0.24, 0, 1, 0.5)
    else:
        sad = b.note('ocarina', hz('A4'), 0.22, 0.4, ([0, 0.05, 0.22], [0, 0, -4]))
    put('miss', theme.mix().add(bubble(420, 0.12, -0.4, 0.8)).add(sad, 0.05), 0.12, 0.2, -26)
    put('chime', theme.mix().add(theme.lead(hz('A5'), 0.8, 0.8)).add(theme.lead(hz('D6'), 1.2, 0.8), 0.16).add(theme.call(hz('A4'), hz('D5'), 0.32, 0.6), 0.03), 0.6, 0.45, -21)

    pairs = [('A4', 'D5', 0.3), ('D5', 'B4', 0.28), ('B4', 'E5', 0.34)]
    for i, (low, high, length) in enumerate(pairs):
        m = theme.mix().add(theme.call(hz(low), hz(high), length, 1))
        if theme.name == 'pond':
            m.add(b.hit('guiro', length * 0.4, 0.16, 1.5))
        put(f'frog-{i + 1}', m, 0.15, 0.2, -23)
    return out


def loudness(channels):
    x = np.mean(channels, 0)
    x = filt(filt(x, 250, 'high'), 1500, 'high', 1) * 1.4 + filt(x, 250, 'high') * 0.6
    win = int(0.1 * SR)
    power = np.convolve(x ** 2, np.ones(win) / win, 'valid') if len(x) > win else np.array([np.sum(x ** 2) / win])
    return 10 * np.log10(power.max() + 1e-12)


def trim(channels):
    env = np.maximum(np.abs(channels[0]), np.abs(channels[1]))
    last = len(env) - np.argmax(env[::-1] > env.max() * db(-52))
    return [fade(c[:last], 0.0005, min(0.12, last / SR * 0.25)) for c in channels]


def master(channels, level):
    channels = trim(channels)
    gain = db(level - loudness(channels))
    channels = [c * gain for c in channels]
    peak = max(np.abs(c).max() for c in channels)
    if peak > 0.5:
        channels = [np.where(np.abs(c) > 0.5, np.sign(c) * (0.5 + 0.4 * np.tanh((np.abs(c) - 0.5) / 0.4)), c) for c in channels]
    return channels


def write(path, channels, stereo):
    data = np.stack(channels, 1) if stereo else np.mean(channels, 0)
    rate = '96k' if stereo else '64k'
    command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2' if stereo else '1', '-i', '-', '-map_metadata', '-1', '-b:a', rate, str(path)]
    subprocess.run(command, input=data.astype('<f4').tobytes(), check=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--samples', required=True)
    parser.add_argument('--theme', choices=['pond', 'night', 'play'], default='pond')
    parser.add_argument('--out', default='public/sounds')
    args = parser.parse_args()
    target = Path(args.out)
    target.mkdir(parents=True, exist_ok=True)
    for name, (channels, level, stereo) in build(Theme(Bank(args.samples), args.theme)).items():
        write(target / f'{name}.mp3', master(channels, level), stereo)


if __name__ == '__main__':
    main()
