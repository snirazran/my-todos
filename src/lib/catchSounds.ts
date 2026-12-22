import { create } from 'zustand';

const LADDER = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const CORE_SOUNDS = [
  'whoosh',
  'slurp',
  'tick',
  'add',
  'pop',
  'gulp',
  'saved',
  'equip',
  'miss',
  ...LADDER.map((n) => `done-${n}` as const),
  ...LADDER.map((n) => `fly-${n}` as const),
  'frog-1',
  'frog-2',
  'frog-3',
] as const;

const MOMENT_SOUNDS = [
  'golden',
  'combo-1',
  'combo-2',
  'combo-3',
  'quest',
  'reward',
  'day',
  'streak',
  'milestone',
  'leap',
  'box-shake',
  'box-open',
  'depart',
  'return',
  'story',
  'buy-1',
  'buy-2',
  'buy-3',
  'buy-4',
  'buy-5',
  'piece',
  'plus',
  'chime',
] as const;

type SampleName = (typeof CORE_SOUNDS)[number] | (typeof MOMENT_SOUNDS)[number];

interface Sample {
  buffer: AudioBuffer;
  lead: number;
}

const MASTER_GAIN = 1;
const LATE_START_LIMIT = 0.25;
const LATE_MOMENT_LIMIT = 0.7;
const LEAD_THRESHOLD = 0.01;
const MOMENT_PRIME_DELAY_MS = 2500;
const MOMENT_REPEAT_MS = 450;
const DUCK_SECONDS = 0.14;

let ctxRef: AudioContext | null = null;
let masterRef: GainNode | null = null;
const samples: Partial<Record<SampleName, Sample>> = {};
const pending: Partial<Record<SampleName, Promise<Sample | null>>> = {};
let momentsPrimed = false;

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
  const url = `/sounds/${name}.mp3`;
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
  for (const name of CORE_SOUNDS) void loadSample(ctx, name);
  if (momentsPrimed) return;
  momentsPrimed = true;
  window.setTimeout(() => {
    for (const name of MOMENT_SOUNDS) void loadSample(ctx, name);
  }, MOMENT_PRIME_DELAY_MS);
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
  moment?: boolean;
}

const ringing = new Set<{ gain: GainNode; end: number }>();
const lastMomentAt: Partial<Record<SampleName, number>> = {};

function duck(ctx: AudioContext, when: number) {
  ringing.forEach((voice) => {
    ringing.delete(voice);
    if (voice.end <= when) return;
    const param = voice.gain.gain;
    param.cancelScheduledValues(when);
    param.setTargetAtTime(0, when, DUCK_SECONDS / 3);
  });
}

function startSample(
  ctx: AudioContext,
  sample: Sample,
  options: PlayOptions,
  when: number,
) {
  const rate = options.rate ?? 1;
  const level = options.gain ?? 1;
  if (options.moment) duck(ctx, when);
  const src = ctx.createBufferSource();
  src.buffer = sample.buffer;
  src.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, when);
  src.connect(gain).connect(masterRef ?? ctx.destination);
  src.start(when, sample.lead);
  const voice = { gain, end: when + (sample.buffer.duration - sample.lead) / rate };
  ringing.add(voice);
  src.onended = () => ringing.delete(voice);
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
  if (options.moment) {
    const now = performance.now();
    if (now - (lastMomentAt[name] ?? -Infinity) < MOMENT_REPEAT_MS) return;
    lastMomentAt[name] = now;
  }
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
      const limit = options.moment ? LATE_MOMENT_LIMIT : LATE_START_LIMIT;
      if (ctx.currentTime - asked > limit) return;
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

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const semitone = (n: number) => Math.pow(2, n / 12);

const vary = (semitones: number) =>
  semitone((Math.random() * 2 - 1) * semitones);

const rung = (step: number) =>
  LADDER[clamp(Math.round(step), 0, LADDER.length - 1)];

const WHOOSH_SECONDS = 0.26;
const SLURP_SECONDS = 0.36;

export type DayProgress = { done: number; total: number };

export function dayProgressStep({ done, total }: DayProgress): number {
  if (total <= 1) return LADDER.length - 1;
  return ((clamp(done, 1, total) - 1) / (total - 1)) * (LADDER.length - 1);
}

export function playThwip(options?: { duration?: number; reach?: number }) {
  const dur = clamp(options?.duration ?? 0.08, 0.07, 0.26);
  const reach = clamp(options?.reach ?? 0.5, 0, 1);
  play('whoosh', {
    gain: 0.12 + 0.05 * reach,
    rate: clamp(WHOOSH_SECONDS / dur, 1, 2) * vary(1.5),
    duration: dur + 0.06,
  });
}

export function playPop(combo = 0) {
  play('pop', { rate: semitone(Math.min(combo, 7)) * vary(0.6) });
}

export function playFlyLand(step = 0, last = false) {
  play(`fly-${rung(step)}`, { gain: last ? 1.25 : 1 });
}

export function playSlurp(duration = 0.28) {
  const dur = clamp(duration, 0.12, 0.42);
  play('slurp', {
    gain: 0.16,
    rate: clamp(SLURP_SECONDS / dur, 0.85, 1.7) * vary(1),
  });
}

export function playGulp(golden = false) {
  play('gulp', { rate: vary(0.5) });
  if (golden) play('golden', { delay: 0.06 });
}

export function playTaskDone(progress?: DayProgress | null, combo = 0) {
  const step = progress ? dayProgressStep(progress) : combo;
  play(`done-${rung(step)}`, { delay: 0.05 });
}

export function playComboChime(combo: number) {
  if (combo < 1) return;
  const level = combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
  play(`combo-${level}`, { delay: 0.12 });
}

export function playPurchaseFanfare(tier: number) {
  const level = clamp(Math.round(tier), 0, 4) + 1;
  play(`buy-${level as 1 | 2 | 3 | 4 | 5}`, { moment: true });
}

export function playBreakChime() {
  play('chime', { force: true, moment: true });
}

export function playSuccess() {
  play('saved');
}

export function playQuestReady() {
  play('quest', { moment: true });
}

export function playCelebrate() {
  play('reward', { moment: true });
}

export function playDayComplete() {
  play('day', { moment: true });
}

export function playStreak() {
  play('streak', { moment: true });
}

export function playMilestone() {
  play('milestone', { moment: true });
}

export function playLeapLand() {
  play('leap', { moment: true });
}

export function playPlusWelcome() {
  play('plus', { moment: true });
}

export function playTrainDepart() {
  play('depart', { moment: true });
}

export function playTrainReturn() {
  play('return', { moment: true });
}

export function playStoryOpen() {
  play('story');
}

export function playPuzzlePiece() {
  play('piece');
}

export function playFrogVoice(turn = 0) {
  const index = ((turn % 3) + 1) as 1 | 2 | 3;
  play(`frog-${index}`, { rate: vary(0.8) });
}

export function playBoxShake() {
  play('box-shake', { rate: vary(0.5) });
}

export function playBoxPop() {
  play('box-open');
}

export function playTaskAdd() {
  play('add', { rate: vary(0.4) });
}

export function playTick() {
  play('tick', { rate: vary(1.5) });
}

export function playEquip() {
  play('equip', { rate: vary(0.4) });
}

export function playMiss() {
  play('miss');
}
