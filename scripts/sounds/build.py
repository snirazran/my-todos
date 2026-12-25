import argparse
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100
SEMITONES = {'B4': -1, 'C5': 0, 'D5': 2, 'E5': 4, 'G5': 7, 'A5': 9, 'B5': 11, 'D6': 14, 'E6': 16, 'G4': -5, 'D4': -10, 'A4': -3, 'G6': 19}


def db(value):
    return 10 ** (value / 20)


def sweep(x, freq, kind, order=2):
    return sosfiltfilt(butter(order, freq, kind, fs=SR, output='sos'), x, axis=0) if len(x) > 40 else x


class Masters:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.cache = {}

    def path(self, name):
        return next(p for p in (self.folder / f'{name}.wav', self.folder / f'{name}.mp3') if p.exists())

    def load(self, name, filters=''):
        key = (name, filters)
        if key not in self.cache:
            path = self.path(name)
            command = ['ffmpeg', '-v', 'error', '-i', str(path)] + (['-af', filters] if filters else [])
            raw = subprocess.run(command + ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
            self.cache[key] = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(np.float64)
        return self.cache[key]

    def take(self, name, start=0, end=None, speed=0, pitch=0, tempo=1, high=None, low=None, attack=0.001, release=0.03, level=0):
        x = self.load(name)
        x = x[int(start * SR):int(end * SR) if end else None]
        if pitch or tempo != 1:
            command = ['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af',
                       f'rubberband=tempo={tempo}:pitch={2 ** (pitch / 12)}:transients=crisp:pitchq=quality', '-f', 'f32le', '-']
            pad = np.concatenate([x, np.zeros((SR // 4, 2))])
            raw = subprocess.run(command, input=pad.astype('<f4').tobytes(), capture_output=True, check=True).stdout
            x = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(np.float64)[:int(len(x) / tempo)]
        if speed:
            up = 1000
            down = int(round(1000 * 2 ** (speed / 12)))
            x = resample_poly(x, up, down, axis=0)
        if high:
            x = sweep(x, high, 'high')
        if low:
            x = sweep(x, low, 'low')
        peak = np.abs(x).max() + 1e-9
        return fade(x / peak * db(level), attack, release)


def fade(x, attack, release):
    x = x.copy()
    a = min(len(x), max(1, int(attack * SR)))
    r = min(len(x), max(1, int(release * SR)))
    x[:a] *= np.linspace(0, 1, a)[:, None]
    x[-r:] *= (np.cos(np.linspace(0, np.pi, r)) * 0.5 + 0.5)[:, None]
    return x


def swell(x, floor=0.05, power=1.6):
    return x * (floor + (1 - floor) * np.linspace(0, 1, len(x)) ** power)[:, None]


class Mix:
    def __init__(self):
        self.x = np.zeros((SR // 100, 2))

    def add(self, x, at=0, level=0, pan=0):
        i = int(at * SR)
        if len(self.x) < i + len(x):
            self.x = np.concatenate([self.x, np.zeros((i + len(x) - len(self.x), 2))])
        self.x[i:i + len(x)] += x * db(level) * np.array([1 - max(0, pan), 1 + min(0, pan)])
        return self

    def cut(self, length, release):
        self.x = fade(self.x[:int(length * SR)], 0.0005, release)
        return self


def heard(x):
    mono = x.mean(1)
    mono = sosfiltfilt(butter(2, 250, 'high', fs=SR, output='sos'), mono) + 0.58 * sosfiltfilt(butter(2, 1500, 'high', fs=SR, output='sos'), mono)
    size = int(0.1 * SR)
    power = np.convolve(mono ** 2, np.ones(size) / size, 'valid') if len(mono) > size else np.array([(mono ** 2).sum() / size])
    return 10 * np.log10(power.max() + 1e-12)


def write(path, x, level, stereo):
    x = sweep(x, 45, 'high')
    x = x * db(level - heard(x))
    ceiling = 0.8
    peak = np.abs(x).max()
    if peak > ceiling:
        x = np.tanh(x / ceiling * 1.0) * ceiling if peak < ceiling * 1.6 else x * (ceiling / peak)
    lead = np.zeros((int(0.004 * SR), 2))
    x = np.concatenate([lead, x])
    data = x if stereo else x.mean(1, keepdims=True)
    command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2' if stereo else '1', '-i', '-',
               '-map_metadata', '-1', '-b:a', '128k' if stereo else '80k', str(path)]
    subprocess.run(command, input=data.astype('<f4').tobytes(), check=True)


def compose(m):
    out = {}

    def put(name, mix, level, stereo=False):
        out[name] = (mix.x, level, stereo)

    def mallet(note, length=0.5, level=0, release=None):
        semis = SEMITONES[note]
        low = 6000 if semis > 12 else 7500 if semis > 8 else None
        return shape(m.take('kit1', 0.02, 2.5, speed=semis - 0.05, low=low, attack=0.0005, release=0.05, level=level), length, release)

    def shape(x, length, release=None):
        return fade(x[:int(length * SR)], 0.0005, release or length * 0.7)

    def bubble(note, length=0.2, level=0):
        semis = SEMITONES[note]
        return shape(m.take('flyB_01', 0, 0.45, speed=semis + 0.06, attack=0.0005, release=0.05, level=level), length)

    def run(mix, notes, at, gap, voice=mallet, length=0.35, level=0, rise=0.8, last=0.7):
        for i, note in enumerate(notes):
            final = i == len(notes) - 1
            mix.add(voice(note, last if final else length), at + i * gap, level - (len(notes) - 1 - i) * rise, 0.18 * (-1) ** i)
        return at + gap * (len(notes) - 1)

    ladder = ['B4', 'D5', 'E5', 'G5', 'A5', 'B5', 'D6', 'E6']
    for i, note in enumerate(ladder):
        put(f'fly-{i + 1}', Mix().add(bubble(note, 0.2)).add(mallet(note, 0.16), 0, -11), -30.5 + max(0, 3 - i) * 0.4)

    put('tick', Mix().add(m.take('press_03', 0, 0.045, speed=0, low=4200, release=0.03)), -35)
    def drop():
        return m.take('dew_02', 0.488, 0.56, low=5000, attack=0.003, release=0.03)

    def pillow(speed=0, length=0.09):
        return fade(m.take('marsh_03', 0.002, 0.11, speed=speed, low=3500, attack=0.002, release=0.05)[:int(length * SR)], 0.002, 0.06)

    dings = [0.09, 0.084, 0.087, 0.077, 0.077, 0.081, 0.077, 0.073]

    def ding(note, length=0.3, level=0):
        x = m.take(f'chosen_done-{ladder.index(note) + 1}', dings[ladder.index(note)], attack=0.002, release=0.03, level=level)
        return fade(x[:int(length * SR)], 0.002, length * 0.6)

    put('step', Mix().add(drop()), -34)
    put('land', Mix().add(pillow(-4, 0.12)).add(m.take('puff_00', 0.04, 0.12, low=900, attack=0.003, release=0.05), 0, -9), -30.5)

    put('whoosh', Mix().add(m.take('whoosh_03', 0.13, 0.36, low=5000, attack=0.02, release=0.12)), -21)
    put('tongue', Mix().add(m.take('chosen_tongue', 0.004, 0.225, attack=0.004, release=0.06)), -27)
    put('flick', Mix().add(m.take('chosen_tongue', 0.02, 0.2, speed=6, attack=0.004, release=0.04)), -28)
    put('catch', Mix().add(m.take('catch_02', 0.004, 0.17, speed=3, release=0.1)).add(mallet('D5', 0.26), 0.004, -3).add(bubble('G5', 0.14), 0.05, -8), -27)
    put('pop', Mix().add(m.take('pop_03', 0, 0.12, speed=-1, high=260, release=0.07)), -28)
    def thump(speed=7, length=0.2, level=0):
        x = m.take('juice_01', 0.012, 0.4, speed=speed, low=900, attack=0.002, release=0.1)
        return shape(sweep(np.tanh(x * 3), 1400, 'low'), length) * db(level)

    def plump(semis=0, length=0.5, level=0):
        return shape(m.take('winH_00', 0.028, 1.2, pitch=semis, high=140, low=4500, attack=0.002, release=0.3, level=level), length)

    def glow(semis=0, length=0.9, level=0):
        return shape(m.take('winC_00', 0.208, 1.7, pitch=semis, high=180, low=9000, attack=0.006, release=0.5, level=level), length, length * 0.8)

    def bloom(length=1.1, level=0):
        return shape(m.take('goalA_00', 0.05, 1.8, high=180, low=2600, attack=0.05, release=0.6, level=level), length, length * 0.85)

    for i, note in enumerate(ladder):
        semis = SEMITONES[note] - SEMITONES['G5']
        body = min(10, 6 + i * 0.5)
        chosen = m.take(f'chosen_done-{i + 1}', 0.002, release=0.05)
        at = dings[i]
        bright = 1.5 if i < 3 else 0
        shine = glow(semis + 12, 0.5) if i < 6 else glow(semis + 7, 0.4)
        air = -9 - i * 1.2
        glowing = Mix().add(drop(), 0, -13).add(chosen, 0.004, -3).add(glow(semis, 0.85), at, -2 + bright).add(thump(body, 0.22), at, -4).add(shine, at + 0.004, air).add(bloom(1.0), at, -13)
        put(f'done-{i + 1}', glowing.cut(1.1, 0.5), -25.5, True)
        flourish = Mix().add(shape(m.take('winC_00', 0.026, 1.7, pitch=semis, high=180, low=9000, attack=0.002, release=0.5), 1.05, 0.75)).add(thump(body, 0.22), 0.182, -4).add(ding(note, 0.3), 0.184, -5).add(shine, 0.188, air - 1).add(bloom(0.9), 0.184, -14)
        put(f'alt-doneb-{i + 1}', flourish.cut(1.15, 0.5), -25.5, True)
        juicy = Mix().add(thump(body + 2, 0.2), 0.03, -2).add(drop(), 0, -5).add(plump(semis + 12 if semis < -4 else semis, 0.42), 0.034, -1).add(ding(note, 0.3), 0.036, -3).add(glow(semis, 0.45), 0.036, -7).add(shine, 0.04, air)
        put(f'alt-donec-{i + 1}', juicy.cut(0.6, 0.35), -25.5, True)

    rise = m.take('bloop_03', 0.338, 0.432, low=4500, attack=0.004, release=0.03)
    landing = Mix().add(rise, 0, -4).add(thump(5, 0.2), 0.088, -2).add(pillow(-3, 0.12), 0.086, -8).add(plump(0, 0.45), 0.09, -3).add(ding('D5', 0.34), 0.092, -4).add(glow(-5, 0.6), 0.094, -6).add(glow(7, 0.45), 0.098, -10)
    put('alt-addc', landing.cut(0.75, 0.4), -27, True)
    hop = Mix().add(rise, 0, -5).add(thump(6, 0.16), 0.088, -3).add(ding('G5', 0.3), 0.09, -2).add(glow(0, 0.4), 0.092, -6).add(glow(12, 0.3), 0.096, -13).add(thump(9, 0.1), 0.215, -12).add(ding('D5', 0.34), 0.215, -7).add(glow(-5, 0.55), 0.217, -10)
    put('alt-addb', hop.cut(0.8, 0.4), -27, True)
    plop = Mix().add(pillow(2, 0.09), 0, -4).add(thump(8, 0.16), 0.004, -2).add(plump(0, 0.4), 0.006, -2).add(bloom(0.7), 0.006, -9)
    put('add', plop.cut(0.7, 0.4), -27, True)

    def fizz(speed=0, level=0):
        return m.take('bipbop_02', 0.002, 0.062, speed=speed, high=220, low=5000, attack=0.003, release=0.025, level=level)

    sweet = Mix().add(thump(10, 0.12), 0, -9).add(bubble('D5', 0.12), 0, -5).add(fizz(-4), 0.004, -11).add(fizz(0), 0.078, -5).add(bubble('G5', 0.24), 0.082, 0).add(plump(0, 0.3), 0.082, -8).add(glow(12, 0.35), 0.086, -16)
    put('gulp', sweet.cut(0.45, 0.25), -31)
    drip = Mix().add(pillow(2, 0.08), 0, -6).add(thump(9, 0.14), 0.002, -3).add(plump(0, 0.26), 0.004, -2).add(bubble('G5', 0.16), 0.004, -7)
    put('alt-gulpb', drip.cut(0.32, 0.2), -31)
    hum = Mix().add(m.take('yum_00', 8.525, 8.79, speed=1.9, high=200, low=3000, attack=0.012, release=0.06)).add(bubble('G5', 0.2), 0.12, -13)
    put('alt-gulpc', hum.cut(0.34, 0.08), -31)

    put('saved', Mix().add(mallet('D5', 0.18), 0, -3).add(mallet('G5', 0.5), 0.075).add(bubble('G5', 0.2), 0.075, -8), -27)
    put('miss', Mix().add(m.take('miss_02', 0.004, 0.42, speed=-0.05 - 1, low=4000, release=0.25)), -27)
    put('equip', Mix().add(m.take('swish_03', 0.12, 0.31, low=6000, attack=0.02, release=0.08), 0, -7).add(m.take('catch_02', 0.004, 0.13, speed=5, release=0.08), 0.1, -4).add(mallet('G5', 0.45), 0.11, -1).add(mallet('D5', 0.4), 0.11, -7), -27)

    combo = [['D5', 'G5'], ['D5', 'G5', 'B5'], ['D5', 'G5', 'B5', 'D6']]
    for i, notes in enumerate(combo):
        mix = Mix()
        run(mix, notes, 0, 0.06, last=0.6)
        put(f'combo-{i + 1}', mix, -27.5)

    strum = m.take('return', 0.02, 1.5, release=0.8)
    golden = Mix().add(m.take('x_two', 0.005, 1.4, release=0.9)).add(m.take('n2', 0.02, 1.2, release=0.8), 0.36, -8).add(mallet('G6', 0.7), 0.43, -9)
    put('golden', golden, -23.5, True)

    quest = Mix().add(m.take('goalA_00', 0.03, 1.5, low=3500, attack=0.05, release=1.1), 0.2, -7)
    run(quest, ['D5', 'G5', 'B5', 'D6'], 0, 0.085, voice=ding, length=0.22, last=0.3, rise=0.5)
    put('quest', quest, -24, True)

    reward = Mix().add(m.take('s_reward', 0.02, 1.9, tempo=1.45, release=0.9))
    end = 0.75 / 1.45
    reward.add(m.take('return', 0.12, 1.5, release=1.0), end, -5)
    run(reward, ['G5', 'B5', 'D6'], end + 0.05, 0.06, last=0.8, level=-9)
    put('reward', reward, -21.5, True)

    day = Mix().add(m.take('s_day', 0.64, 3.0, tempo=1.35, release=0.9))
    end = (1.87 - 0.64) / 1.35
    day.add(m.take('return', 0.09, 1.9, release=1.2), end - 0.02, -1).add(m.take('v_rare', 0.28, 1.9, release=1.2), end, -7)
    run(day, ['G5', 'B5', 'D6'], end + 0.12, 0.09, last=0.9, level=-10)
    put('day', day, -21, True)

    streak = Mix().add(m.take('m_build', 0.77, 1.5, tempo=1.7, release=0.06), 0, -2)
    hit = (1.39 - 0.77) / 1.7
    streak.add(m.take('s_streak', 0.02, 1.9, low=5500, release=1.2), hit, 1).add(m.take('m_build', 1.385, 2.6, release=1.0), hit, -4)
    run(streak, ['G5', 'B5', 'D6'], hit + 0.14, 0.07, last=0.8, level=-11)
    put('streak', streak, -22, True)

    put('milestone', Mix().add(m.take('u_mile', 0.03, 4.0, release=1.5)).add(m.take('r_leg', 0.02, 2.2, release=1.4), 1.33, -3), -20.5, True)

    leap = Mix()
    end = run(leap, ['G4', 'D5', 'G5', 'D6'], 0, 0.085, last=0.5, level=-3)
    leap.add(m.take('s_leap', 0.02, 1.7, release=1.1), end + 0.1).add(m.take('return', 0.09, 1.4, release=0.9), end + 0.1, -6)
    put('leap', leap, -21.5, True)

    put('box-shake', Mix().add(m.take('bshake_01', 0.09, 0.4, low=6500, release=0.08)).add(m.take('pick_03', 0.024, 0.12, release=0.07), 0.03, -8).add(m.take('pick_01', 0.002, 0.1, release=0.07), 0.2, -9), -26)
    put('box-open', Mix().add(m.take('bopen_03', 0.03, 0.33, low=7500, release=0.1), 0, -3).add(m.take('catch_02', 0.004, 0.2, speed=4, release=0.12), 0, -1).add(shape(strum, 1.0), 0.06, -4), -22, True)

    put('pack-land', Mix().add(m.take('land_00', 0.352, 0.52, low=6000, release=0.08)).add(m.take('catch_01', 0, 0.22, low=900, release=0.14), 0.002, 0), -23.5)
    rips = [('rip_01', 0.395), ('tear_01', 2.03), ('tear_02', 1.72), ('rip_01', 0.428), ('tear_00', 1.452), ('tear_03', 1.165), ('tear_01', 2.07), ('rip_00', 0.585)]
    for i, (name, at) in enumerate(rips):
        put(f'pack-tear-{i + 1}', Mix().add(m.take(name, at, at + 0.062, speed=-9, high=300, low=3800, attack=0.002, release=0.045)).add(m.take('pick_01', 0.002, 0.05, speed=i * 0.6, release=0.04), 0, -9), -30)
    put('pack-snap', Mix().add(m.take('snap_00', 0.498, 0.62, speed=-6, low=5000, release=0.08)).add(m.take('catch_02', 0.004, 0.18, speed=3, release=0.1), 0.004, -1).add(m.take('rise_01', 0.4, 0.95, low=5000, release=0.4), 0.02, -13).add(mallet('G5', 0.4), 0.03, -5).add(mallet('D6', 0.45), 0.09, -8), -22, True)
    put('pack-rise', Mix().add(swell(m.take('whoosh_02', 0.02, 0.5, speed=-5, low=4500, attack=0.05, release=0.25)), 0, -5).add(m.take('u_mile', 0.12, 1.0, attack=0.02, release=0.35), 0.02, 0), -24.5, True)

    speed = 1.7
    for i, (first, length) in enumerate([(1.02, 0.30), (0.645, 0.55), (0.02, 0.90)]):
        size = length + 0.05
        climb = swell(m.take('m_build', first, min(first + size * speed * 1.02, 1.62), tempo=speed, release=0.05), 0.45, 1.2)
        air = swell(m.take('rise_01', 0.02, 0.72, speed=12 * np.log2(0.70 / size), low=4500, release=0.04), 0.02, 2.2)
        put(f'pack-build-{i + 1}', Mix().add(climb).add(air, 0, -9 + i), -24.5 + 0.6 * i, True)

    hit = 0.32
    reveals = [
        [('v_cute', 0.05, 1.3, 0)],
        [('r_small', 0.02, 1.4, 0), ('v_cute', 0.05, 1.2, -7)],
        [('v_rare', 0.30, 2.0, 0), ('r_small', 0.02, 1.5, -5)],
        [('r_epic', 0.02, 2.2, 0), ('v_epic', 0.02, 2.2, -2), ('v_rare', 0.30, 2.0, -5)],
        [('r_epic', 0.02, 2.2, 0), ('r_leg', 0.02, 3.2, 1), ('v_epic', 0.02, 3.0, -1), ('milestone', 0.02, 2.6, -1)],
    ]
    climbs = [['D5', 'G5'], ['B4', 'D5', 'G5'], ['G4', 'B4', 'D5', 'G5'], ['D4', 'G4', 'B4', 'D5', 'G5'], ['D4', 'G4', 'B4', 'D5', 'G5', 'B5']]
    answers = [['D6'], ['B5', 'D6'], ['G5', 'B5', 'D6'], ['G5', 'B5', 'D6', 'G6'], ['G5', 'B5', 'D6', 'G6', 'D6', 'B5', 'D6', 'G6']]
    for i, layers in enumerate(reveals):
        mix = Mix().add(swell(m.take('whoosh_02', 0.02, 0.40, speed=2, low=4500, attack=0.03, release=0.03)), 0, -9)
        gap = 0.3 / len(climbs[i])
        run(mix, climbs[i], hit - gap * len(climbs[i]), gap, last=0.3, level=-8, rise=1.4)
        for name, start, end, level in layers:
            mix.add(m.take(name, start, end, release=(end - start) * 0.6), hit, level)
        run(mix, answers[i], hit + 0.17, 0.075 if i < 4 else 0.1, length=0.4, last=0.9, level=-10 + i, rise=0.3)
        put(f'pack-reveal-{i + 1}', mix.cut([1.4, 1.6, 2.1, 2.5, 3.4][i], 0.6), -23 + 0.7 * i, True)

    put('depart', Mix().add(m.take('depart', 0.02, 3.0, tempo=1.2, release=0.9)), -21.5, True)
    arrive = Mix().add(m.take('u_leap', 0.02, 2.2, tempo=1.25, release=1.0))
    arrive.add(strum, 0.75 / 1.25, -3)
    put('return', arrive, -22.5, True)
    put('story', Mix().add(m.take('story', 0.045, 1.7, release=0.9)), -22.5, True)

    buys = [
        [('buy', 0.02, 0.7, -12)],
        [('t_buy', 0.02, 0.9, -3)],
        [('buy', 0.02, 1.1, -1), ('t_buy', 0.02, 1.0, -4)],
        [('buy', 0.02, 1.3, 0), ('t_buy', 0.02, 1.2, -3), ('v_rare', 0.28, 1.7, -7)],
        [('r_epic', 0.02, 1.7, -1), ('t_buy', 0.02, 1.4, -2), ('v_rare', 0.28, 1.9, -5)],
    ]
    skips = [['D5', 'G5'], ['B4', 'D5', 'G5'], ['G4', 'B4', 'D5', 'G5'], ['G4', 'B4', 'D5', 'G5', 'B5'], ['G4', 'B4', 'D5', 'G5', 'B5', 'D6']]
    for i, layers in enumerate(buys):
        mix = Mix()
        end = run(mix, skips[i], 0, 0.065, last=0.7, rise=0.7, level=-2)
        for name, start, stop, level in layers:
            mix.add(m.take(name, start, stop, release=(stop - start) * 0.6), end, level)
        put(f'buy-{i + 1}', mix, -25 + 0.8 * i, True)

    put('piece', Mix().add(m.take('piece_01', 0.012, 0.1, speed=-5, low=5000, release=0.07), 0, -6).add(m.take('pick_01', 0.002, 0.12, release=0.08)).add(mallet('G4', 0.3), 0.04, -5).add(mallet('D5', 0.6), 0.1, -2).add(mallet('G5', 0.7), 0.16, -4), -24.5)
    put('plus', Mix().add(m.take('plus', 0.2, 3.9, low=6000, release=1.6)).add(strum, 1.2, -10), -21, True)
    chime = Mix().add(m.take('chime', 0.02, 1.9, release=1.1))
    put('chime', chime, -22.5, True)
    whistle = Mix().add(m.take('whist_01', 0.28, 1.27, speed=-7, attack=0.03, release=0.06)).add(m.take('whoosh_03', 0.13, 0.42, speed=-3, low=2600, attack=0.03, release=0.2), 1.48, -8)
    put('whistle', whistle, -26)
    def frog(number, start, end, speed=0, level=0):
        return m.take(f'babyfrog_0{number}', start, end, speed=speed, high=200, low=3000, attack=0.006, release=0.06, level=level)

    put('frog-1', Mix().add(frog(6, 6.565, 6.70), 0, -2).add(frog(6, 0.90, 1.16), 0.145), -29)
    put('frog-2', Mix().add(frog(6, 2.655, 2.80, -1), 0, -2).add(frog(6, 4.75, 5.02, 1), 0.15), -29)
    put('frog-3', Mix().add(frog(6, 6.565, 6.70, 2), 0, -2).add(frog(6, 2.655, 2.92), 0.14), -29)

    put('rec-on', Mix().add(m.take('bup_00', 0.09, 0.21, low=4500, attack=0.006, release=0.04)), -31)
    put('rec-off', Mix().add(fade(m.take('bup_00', 0.09, 0.21, low=4500, attack=0.006, release=0.02)[::-1], 0.006, 0.05)), -31)
    put('delete', Mix().add(m.take('del_00', 0.225, 0.42, speed=-5, high=250, low=5500, release=0.1)).add(bubble('G4', 0.14), 0.02, -9), -28.5)
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--masters', required=True)
    parser.add_argument('--only', default='')
    parser.add_argument('--out', default='public/sounds')
    parser.add_argument('--alternatives', action='store_true')
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for name, sound in compose(Masters(args.masters)).items():
        if not name.startswith(tuple(args.only.split(','))):
            continue
        if name.startswith('alt-') and not args.alternatives:
            continue
        write(out / f'{name}.mp3', *sound)


if __name__ == '__main__':
    main()
