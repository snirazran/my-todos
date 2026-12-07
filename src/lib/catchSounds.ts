import { create } from 'zustand';

const SAMPLE_URLS = {
  gulp: '/gulp.wav',
  whoosh: '/sounds/whoosh.mp3',
  pop: '/sounds/pop.mp3',
  tick: '/sounds/tick.mp3',
  slurp: '/sounds/slurp.mp3',
  drop: '/sounds/drop.mp3',
  cloth: '/sounds/cloth.mp3',
  logdrum: '/sounds/logdrum.mp3',
  belltree: '/sounds/belltree.mp3',
  marimbaC5: '/sounds/marimba-c5.mp3',
  marimbaG5: '/sounds/marimba-g5.mp3',
  marimbaF6: '/sounds/marimba-f6.mp3',
  marimbaC7: '/sounds/marimba-c7.mp3',
  glockG6: '/sounds/glock-g6.mp3',
  glockC7: '/sounds/glock-c7.mp3',
};

type SampleName = keyof typeof SAMPLE_URLS;

interface Sample {
  buffer: AudioBuffer;
  lead: number;
}

type NoteBank = Array<[SampleName, number]>;

const MARIMBA: NoteBank = [
  ['marimbaC5', 523.25],
  ['marimbaG5', 783.99],
  ['marimbaF6', 1396.91],
  ['marimbaC7', 2093],
];

const GLOCK: NoteBank = [
  ['glockG6', 1567.98],
  ['glockC7', 2122],
];

const MASTER_GAIN = 1;
const LATE_START_LIMIT = 0.25;
const LEAD_THRESHOLD = 0.01;

let ctxRef: AudioContext | null = null;
let masterRef: GainNode | null = null;
const samples: Partial<Record<SampleName, Sample>> = {};
const pending: Partial<Record<SampleName, Promise<Sample | null>>> = {};

const STORAGE_KEY = 'frogress.catchSounds';

function readStoredEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

interface CatchSoundsStore {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

export const useCatchSoundsStore = create<CatchSoundsStore>((set) => ({
  enabled: readStoredEnabled(),
  setEnabled: (enabled) => {
    set({ enabled });
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  },
}));

export function useCatchSoundsEnabled() {
  return useCatchSoundsStore((s) => s.enabled);
}

export function setCatchSoundsEnabled(enabled: boolean) {
  useCatchSoundsStore.getState().setEnabled(enabled);
}

export function catchSoundsEnabled(): boolean {
  return useCatchSoundsStore.getState().enabled;
}

function getCtx(): AudioContext | null {
  try {
    type WindowWithWebkit = Window & {
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor =
      window.AudioContext ?? (window as WindowWithWebkit).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctxRef) {
      ctxRef = new Ctor();
      masterRef = ctxRef.createGain();
      masterRef.gain.value = MASTER_GAIN;
      masterRef.connect(ctxRef.destination);
    }
    if (ctxRef.state !== 'running') void ctxRef.resume().catch(() => {});
    return ctxRef;
  } catch {
    return null;
  }
}

function decode(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    const result = ctx.decodeAudioData(data, resolve, reject);
    if (result && typeof result.catch === 'function') result.catch(reject);
  });
}

function leadIn(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  let i = 0;
  while (i < data.length && Math.abs(data[i]) < LEAD_THRESHOLD) i++;
  if (i >= data.length) return 0;
  return Math.max(0, i / buffer.sampleRate - 0.001);
}

function loadSample(ctx: AudioContext, name: SampleName): Promise<Sample | null> {
  const ready = samples[name];
  if (ready) return Promise.resolve(ready);
  const inFlight = pending[name];
  if (inFlight) return inFlight;
  const url = SAMPLE_URLS[name];
  const request = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${url}`);
      return res.arrayBuffer();
    })
    .then((data) => decode(ctx, data))
    .then((buffer) => {
      const sample = { buffer, lead: leadIn(buffer) };
      samples[name] = sample;
      return sample;
    })
    .catch(() => {
      delete pending[name];
      return null;
    });
  pending[name] = request;
  return request;
}

export function primeCatchSounds() {
  const ctx = getCtx();
  if (!ctx) return;
  const names = Object.keys(SAMPLE_URLS) as SampleName[];
  for (let i = 0; i < names.length; i++) void loadSample(ctx, names[i]);
}

if (typeof window !== 'undefined') {
  const primeOnFirstTouch = () => {
    window.removeEventListener('pointerdown', primeOnFirstTouch, true);
    window.removeEventListener('keydown', primeOnFirstTouch, true);
    if (catchSoundsEnabled()) primeCatchSounds();
  };
  window.addEventListener('pointerdown', primeOnFirstTouch, true);
  window.addEventListener('keydown', primeOnFirstTouch, true);
}

interface PlayOptions {
  gain?: number;
  rate?: number;
  delay?: number;
  duration?: number;
  force?: boolean;
}

function startSample(
  ctx: AudioContext,
  sample: Sample,
  options: PlayOptions,
  when: number,
) {
  const rate = options.rate ?? 1;
  const level = options.gain ?? 1;
  const src = ctx.createBufferSource();
  src.buffer = sample.buffer;
  src.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, when);
  src.connect(gain).connect(masterRef ?? ctx.destination);
  src.start(when, sample.lead);
  if (options.duration) {
    const end = when + options.duration;
    const fade = Math.min(0.08, options.duration * 0.4);
    gain.gain.setValueAtTime(level, end - fade);
    gain.gain.linearRampToValueAtTime(0, end);
    src.stop(end + 0.02);
  }
}

function play(name: SampleName, options: PlayOptions = {}) {
  if (!options.force && !catchSoundsEnabled()) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const delay = options.delay ?? 0;
    const ready = samples[name];
    if (ready) {
      startSample(ctx, ready, options, ctx.currentTime + delay);
      return;
    }
    const asked = ctx.currentTime;
    void loadSample(ctx, name).then((sample) => {
      if (!sample) return;
      if (ctx.currentTime - asked > LATE_START_LIMIT) return;
      try {
        startSample(
          ctx,
          sample,
          options,
          Math.max(ctx.currentTime, asked + delay),
        );
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

function note(bank: NoteBank, freq: number, options: PlayOptions = {}) {
  let best = bank[0];
  let bestDistance = Infinity;
  for (let i = 0; i < bank.length; i++) {
    const distance = Math.abs(Math.log(freq / bank[i][1]));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = bank[i];
    }
  }
  play(best[0], { ...options, rate: freq / best[1] });
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const semitone = (n: number) => Math.pow(2, n / 12);

const COMBO_SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const comboStep = (combo: number) =>
  COMBO_SCALE[clamp(combo, 0, COMBO_SCALE.length - 1)];
const comboPitch = (combo: number) => semitone(comboStep(combo));

const vary = (semitones: number) =>
  semitone((Math.random() * 2 - 1) * semitones);

const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const G6 = 1567.98;
const B6 = 1975.53;
const C7 = 2093;
const E7 = 2637.02;
const G7 = 3135.96;

const WHOOSH_SECONDS = 0.26;
const SLURP_SECONDS = 0.36;

export function playThwip(options?: { duration?: number; reach?: number }) {
  const dur = clamp(options?.duration ?? 0.08, 0.07, 0.26);
  const reach = clamp(options?.reach ?? 0.5, 0, 1);
  play('whoosh', {
    gain: 0.14 + 0.05 * reach,
    rate: clamp(WHOOSH_SECONDS / dur, 1, 2) * vary(1.5),
    duration: dur + 0.06,
  });
}

export function playPop(combo = 0) {
  play('pop', {
    gain: 0.34,
    rate: semitone(comboStep(combo) * 0.5) * vary(0.6),
  });
}

export function playFlyLand(step = 0, last = false) {
  const freq = C6 * comboPitch(step);
  note(MARIMBA, freq, {
    gain: last ? 0.13 : 0.1,
    duration: last ? 0.7 : 0.28,
  });
  if (last) note(GLOCK, freq, { gain: 0.07 });
}

export function playSlurp(duration = 0.28) {
  const dur = clamp(duration, 0.12, 0.42);
  play('slurp', {
    gain: 0.2,
    rate: clamp(SLURP_SECONDS / dur, 0.85, 1.7) * vary(1),
  });
}

export function playGulp(combo = 0, golden = false) {
  play('gulp', {
    gain: 0.8,
    rate: comboPitch(Math.min(combo, 2)) * vary(0.5),
  });
  if (!golden) return;
  note(GLOCK, G6, { gain: 0.1, delay: 0.05 });
  note(GLOCK, B6, { gain: 0.1, delay: 0.13 });
  note(GLOCK, E7, { gain: 0.11, delay: 0.21 });
  play('belltree', { gain: 0.07, delay: 0.08 });
}

export function playComboChime(combo: number) {
  if (combo < 1) return;
  const base = D5 * comboPitch(combo);
  note(MARIMBA, base, { gain: 0.14, duration: 0.5 });
  note(MARIMBA, base * semitone(7), { gain: 0.14, delay: 0.07, duration: 0.6 });
}

const FANFARE_STEPS = [0, 4, 7, 12, 16, 19];
const FANFARE_GAP = 0.075;

export function playPurchaseFanfare(tier: number) {
  const count = 3 + clamp(tier, 0, FANFARE_STEPS.length - 3);
  for (let i = 0; i < count; i++) {
    const freq = D5 * semitone(FANFARE_STEPS[i]);
    const last = i === count - 1;
    note(MARIMBA, freq, { gain: last ? 0.16 : 0.12, delay: i * FANFARE_GAP });
    if (last) {
      note(GLOCK, freq < G6 ? freq * 2 : freq, {
        gain: 0.08,
        delay: i * FANFARE_GAP,
      });
    }
  }
  if (tier >= 3) play('belltree', { gain: 0.12, delay: count * FANFARE_GAP });
}

export function playBreakChime() {
  note(GLOCK, G6, { gain: 0.22, force: true });
  note(GLOCK, C7, { gain: 0.24, delay: 0.14, force: true });
}

export function playSuccess() {
  note(MARIMBA, G5, { gain: 0.14, duration: 0.5 });
  note(MARIMBA, C6, { gain: 0.15, delay: 0.09 });
  note(GLOCK, C7, { gain: 0.045, delay: 0.09 });
}

export function playCelebrate() {
  note(MARIMBA, C5, { gain: 0.1 });
  note(MARIMBA, E5, { gain: 0.1 });
  note(MARIMBA, G5, { gain: 0.1 });
  note(MARIMBA, C6, { gain: 0.13, delay: 0.1 });
  note(GLOCK, G6, { gain: 0.075, delay: 0.1 });
  note(GLOCK, C7, { gain: 0.075, delay: 0.17 });
  note(GLOCK, E7, { gain: 0.075, delay: 0.24 });
  note(GLOCK, G7, { gain: 0.09, delay: 0.31 });
  play('belltree', { gain: 0.12, delay: 0.12 });
}

export function playBoxShake() {
  play('logdrum', { gain: 0.14, rate: 1.5 * vary(0.5) });
  play('logdrum', { gain: 0.12, rate: 1.7 * vary(0.5), delay: 0.11 });
  play('logdrum', { gain: 0.14, rate: 1.5 * vary(0.5), delay: 0.22 });
}

export function playBoxPop() {
  play('pop', { gain: 0.4, rate: 0.8 });
  play('logdrum', { gain: 0.16 });
}

export function playTaskAdd() {
  play('drop', { gain: 0.5, rate: vary(1.2) });
}

export function playTick() {
  play('tick', { gain: 0.22, rate: vary(1.5) });
}

export function playEquip() {
  play('cloth', { gain: 0.24, rate: vary(1.5) });
}

export function playMiss() {
  play('logdrum', { gain: 0.2, rate: 0.8 });
  play('logdrum', { gain: 0.16, rate: 0.6, delay: 0.12 });
}
