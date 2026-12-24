import { create } from 'zustand';

const LADDER = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const CORE_SOUNDS = [
  'whoosh',
  'tongue',
  'flick',
  'catch',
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
  'press',
  'release',
  'toggle-on',
  'toggle-off',
  'grab',
  'drop',
  'delete',
  'heart',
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
  'pack-land',
  'pack-tear-1',
  'pack-tear-2',
  'pack-tear-3',
  'pack-tear-4',
  'pack-tear-5',
  'pack-tear-6',
  'pack-tear-7',
  'pack-tear-8',
  'pack-snap',
  'pack-rise',
  'pack-build-1',
  'pack-build-2',
  'pack-build-3',
  'pack-reveal-1',
  'pack-reveal-2',
  'pack-reveal-3',
  'pack-reveal-4',
  'pack-reveal-5',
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
  'rec-on',
  'rec-off',
] as const;

type SampleName = (typeof CORE_SOUNDS)[number] | (typeof MOMENT_SOUNDS)[number] | 'whistle';

interface Sample {
  buffer: AudioBuffer;
  lead: number;
}

const MASTER_GAIN = 1;
const LATE_START_LIMIT = 0.25;
const LATE_MOMENT_LIMIT = 0.7;
const LEAD_THRESHOLD = 0.01;
const MOMENT_PRIME_DELAY_MS = 2500;
const SCENE_REPEAT_MS = 450;
const RELEASE_SECONDS = 0.12;
const SCENE_RELEASE_SECONDS = 0.3;
const UNDER_MOMENT_GAIN = 0.45;
const REPLACE_WINDOW_SECONDS = 0.35;
const MAX_WAIT_SECONDS = 1.1;
const SETTLE_SECONDS = 0.05;
const REPEAT_MEMORY_SECONDS = 7;
const REPEAT_SOFTEN = 0.07;
const REPEAT_FLOOR = 0.68;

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
  scene?: boolean;
  onStart?: (when: number) => void;
}

interface Voice {
  name: SampleName;
  family: string;
  gain: GainNode;
  end: number;
}

type Reaction = 'saved' | 'quest' | 'depart' | 'return' | 'day';

const REACTIONS: Record<Reaction, { rank: number; body: number }> = {
  saved: { rank: 0, body: 0.4 },
  quest: { rank: 1, body: 0.7 },
  depart: { rank: 2, body: 1.5 },
  return: { rank: 2, body: 1.5 },
  day: { rank: 3, body: 1.6 },
};
const NOTE_BODY_SECONDS = 0.36;
const SINGLE_VOICE = new Set([
  'done',
  'fly',
  'add',
  'combo',
  'saved',
  'frog',
  'pop',
  'catch',
  'box',
]);

const YIELDS = new Set(['fly', 'combo']);

const ringing = new Set<Voice>();
const lastSceneAt: Partial<Record<SampleName, number>> = {};
let stage: { name: SampleName; rank: number; start: number; free: number; until: number } | null = null;
let noteFreeAt = 0;
let requested = 0;
let waiting: { name: Reaction; rank: number; asked: number; timer: number } | null = null;

const FAMILIES: Partial<Record<SampleName, string>> = {
  golden: 'done',
  'box-shake': 'box',
  'box-open': 'box',
};

const familyOf = (name: SampleName) =>
  FAMILIES[name] ?? name.replace(/-\d$/, '');

function release(when: number, seconds: number, match: (voice: Voice) => boolean) {
  ringing.forEach((voice) => {
    if (!match(voice)) return;
    ringing.delete(voice);
    if (voice.end <= when) return;
    const param = voice.gain.gain;
    param.cancelScheduledValues(when);
    param.setTargetAtTime(0, when, seconds / 3);
  });
}

function dropWaiting() {
  if (!waiting) return;
  window.clearTimeout(waiting.timer);
  waiting = null;
}

const heard: Record<string, { count: number; at: number }> = {};

function repeatGain(name: SampleName, when: number): number {
  const family = familyOf(name);
  const last = heard[family];
  const count = last
    ? last.count * Math.exp(-Math.max(0, when - last.at) / REPEAT_MEMORY_SECONDS)
    : 0;
  heard[family] = { count: count + 1, at: when };
  return Math.max(REPEAT_FLOOR, 1 - REPEAT_SOFTEN * count);
}

function startSample(
  ctx: AudioContext,
  name: SampleName,
  sample: Sample,
  options: PlayOptions,
  when: number,
) {
  const rate = options.rate ?? 1;
  const family = familyOf(name);
  const length = (sample.buffer.duration - sample.lead) / rate;
  let level = options.gain ?? 1;
  if (options.scene) {
    release(when, SCENE_RELEASE_SECONDS, () => true);
    stage = { name, rank: Infinity, start: when, free: when + length * 0.6, until: when + length * 0.75 };
  } else if (options.onStart) {
    options.onStart(when);
  } else {
    if (stage && when < stage.free && YIELDS.has(family)) return;
    level *= repeatGain(name, when);
    if (family === 'done') {
      noteFreeAt = when + NOTE_BODY_SECONDS;
      if (stage && stage.rank !== Infinity) {
        const { name: reaction } = stage;
        release(when, SCENE_RELEASE_SECONDS, (voice) => voice.name === reaction);
        stage = null;
      }
    }
    if (stage && when < stage.until) level *= UNDER_MOMENT_GAIN;
    if (SINGLE_VOICE.has(family)) {
      release(when, RELEASE_SECONDS, (voice) => voice.family === family);
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = sample.buffer;
  src.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, when);
  src.connect(gain).connect(masterRef ?? ctx.destination);
  src.start(when, sample.lead);
  const voice: Voice = { name, family, gain, end: when + length };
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
  requested += 1;
  if (!options.force && !catchSoundsEnabled()) return;
  if (options.scene) {
    const now = performance.now();
    if (now - (lastSceneAt[name] ?? -Infinity) < SCENE_REPEAT_MS) return;
    lastSceneAt[name] = now;
    dropWaiting();
  }
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const delay = options.delay ?? 0;
    const ready = samples[name];
    if (ready) {
      startSample(ctx, name, ready, options, ctx.currentTime + delay);
      return;
    }
    const asked = ctx.currentTime;
    void loadSample(ctx, name).then((sample) => {
      if (!sample) return;
      const limit = options.scene || options.onStart ? LATE_MOMENT_LIMIT : LATE_START_LIMIT;
      if (ctx.currentTime - asked > limit) return;
      try {
        startSample(
          ctx,
          name,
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

function react(name: Reaction) {
  requested += 1;
  if (!catchSoundsEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const { rank } = REACTIONS[name];
  if (waiting) {
    if (waiting.rank >= rank) return;
    dropWaiting();
  }
  settle(ctx, name, rank, ctx.currentTime);
}

function settle(ctx: AudioContext, name: Reaction, rank: number, asked: number) {
  const now = ctx.currentTime;
  const current = stage && now < stage.until ? stage : null;
  if (current && current.rank >= rank) return;
  const replace = current !== null && now - current.start < REPLACE_WINDOW_SECONDS;
  const free = Math.max(noteFreeAt, current && !replace ? current.free : 0);
  if (free > now) {
    if (free - asked > MAX_WAIT_SECONDS) return;
    const timer = window.setTimeout(() => {
      waiting = null;
      settle(ctx, name, rank, asked);
    }, (free - now + SETTLE_SECONDS) * 1000);
    waiting = { name, rank, asked, timer };
    return;
  }
  play(name, {
    onStart: (when) => {
      release(when, SCENE_RELEASE_SECONDS, () => true);
      const { body } = REACTIONS[name];
      stage = { name, rank, start: when, free: when + body, until: when + body };
    },
  });
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const semitone = (n: number) => Math.pow(2, n / 12);

const vary = (semitones: number) =>
  semitone((Math.random() * 2 - 1) * semitones);

const rung = (step: number) =>
  LADDER[clamp(Math.round(step), 0, LADDER.length - 1)];

const WHOOSH_SECONDS = 0.26;
const QUICK_TONGUE_SECONDS = 0.14;
const NOTCH_GAP_MS = 38;
const POP_STEPS = [0, 2, 4, 7, 9, 12, 14, 16];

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

export function playTongue(options?: { duration?: number; reach?: number }) {
  const reach = clamp(options?.reach ?? 0.5, 0, 1);
  const quick = (options?.duration ?? 0.25) < QUICK_TONGUE_SECONDS;
  play(quick ? 'flick' : 'tongue', {
    gain: 0.85 + 0.3 * reach,
    rate: vary(0.2),
  });
}

export function playCatch(combo = 0) {
  const step = POP_STEPS[clamp(Math.round(combo), 0, POP_STEPS.length - 1)];
  play('catch', { rate: semitone(step) });
}

export function playPop(combo = 0) {
  const step = POP_STEPS[clamp(Math.round(combo), 0, POP_STEPS.length - 1)];
  play('pop', { rate: semitone(step) * vary(0.15) });
}

export function playFlyLand(step = 0, last = false) {
  play(`fly-${rung(step)}`, { gain: last ? 1.25 : 1, rate: vary(0.05) });
}

export function playGulp() {
  play('gulp', { rate: vary(0.3) });
}

export function playGolden() {
  play('golden', { delay: 0.05 });
}

export function playTaskDone(progress?: DayProgress | null, combo = 0) {
  const step = progress ? dayProgressStep(progress) : combo;
  play(`done-${rung(step)}`, { delay: 0.05, rate: vary(0.05) });
}

export function playComboChime(combo: number) {
  if (combo < 1) return;
  const level = combo >= 5 ? 3 : combo >= 3 ? 2 : 1;
  play(`combo-${level}`, { delay: 0.12 });
}

export function playPurchaseFanfare(tier: number) {
  const level = clamp(Math.round(tier), 0, 4) + 1;
  play(`buy-${level as 1 | 2 | 3 | 4 | 5}`, { scene: true });
}

export function playBreakChime() {
  play('chime', { force: true, scene: true });
}

export function playSuccess() {
  play('saved');
}

export function playObjectiveDone() {
  react('saved');
}

export function playQuestReady() {
  react('quest');
}

export function playCelebrate() {
  play('reward', { scene: true });
}

export function playDayComplete() {
  react('day');
}

export function playStreak() {
  play('streak', { scene: true });
}

export function playMilestone() {
  play('milestone', { scene: true });
}

export function playLeapLand() {
  play('leap', { scene: true });
}

export function playPlusWelcome() {
  play('plus', { scene: true });
}

export function playTrainDepart() {
  react('depart');
}

export function playTrainReturn() {
  react('return');
}

export function playStoryOpen() {
  play('story');
}

export function playPuzzlePiece() {
  play('piece');
}

export function primeWhistle() {
  const ctx = getCtx();
  if (ctx) void loadSample(ctx, 'whistle');
}

export function playWhistle() {
  play('whistle', { scene: true });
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

export function playPackLand() {
  play('pack-land', { rate: vary(0.3) });
}

let lastTear = 0;

export function playPackTear(progress: number) {
  lastTear = (lastTear % LADDER.length) + 1;
  play(`pack-tear-${lastTear as (typeof LADDER)[number]}`, {
    gain: 0.75 + 0.35 * clamp(progress, 0, 1),
    rate: semitone(5 * clamp(progress, 0, 1)) * vary(0.5),
  });
}

export function playPackSnap() {
  play('pack-snap');
}

export function playPackRise() {
  play('pack-rise');
}

export function playPackBuild(tier: 'simple' | 'fancy' | 'amazing') {
  const level = { simple: 1, fancy: 2, amazing: 3 } as const;
  play(`pack-build-${level[tier]}`);
}

const REVEAL_LEVEL = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 } as const;

export function playPackReveal(rarity: keyof typeof REVEAL_LEVEL) {
  play(`pack-reveal-${REVEAL_LEVEL[rarity]}`, { scene: true });
}

export function playTaskAdd() {
  play('add', { rate: vary(0.4) });
}

export function playTick() {
  play('tick', { rate: vary(1.5) });
}

let lastNotch = 0;

export function playNotch() {
  const now = performance.now();
  if (now - lastNotch < NOTCH_GAP_MS) return;
  lastNotch = now;
  play('tick', { gain: 0.8, rate: vary(0.8) });
}

export function soundRequests() {
  return requested;
}

export function playPress() {
  play('press', { rate: vary(0.6) });
}

export function playRelease() {
  play('release', { rate: vary(0.6) });
}

export function playToggle(on: boolean) {
  play(on ? 'toggle-on' : 'toggle-off');
}

export function playGrab() {
  play('grab', { rate: vary(0.5) });
}

export function playDrop() {
  play('drop', { rate: vary(0.5) });
}

export function playDelete() {
  play('delete', { rate: vary(0.5) });
}

export function playHeart() {
  play('heart');
}

export function playRecording(on: boolean) {
  play(on ? 'rec-on' : 'rec-off');
}

export function playEquip() {
  play('equip', { rate: vary(0.4) });
}

export function playMiss() {
  play('miss');
}
