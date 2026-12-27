'use client';

import React, {
  forwardRef,
  useImperativeHandle,
  useEffect,
  useRef,
  memo,
} from 'react';
import {
  Layout,
  Fit,
  Alignment,
  EventType,
  useRive,
  useStateMachineInput,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceBoolean,
  useViewModelInstanceEnum,
  useViewModelInstanceNumber,
  useViewModelInstanceTrigger,
  type RiveFile,
} from '@rive-app/react-canvas-lite';
import { useReducedMotion } from 'framer-motion';
import { FROG_ARTBOARD, StarterFrogFrame } from './StarterFrogFrame';
import { useRiveAsset } from '@/hooks/useRiveAsset';
import { useFrogArt } from '@/hooks/useFrogArt';
import { useSharedFrogFile } from '@/hooks/useSharedFrogFile';
import { useSheetEntered } from '@/lib/sheetEntered';
import { useRiveVisibility } from '@/hooks/useRiveVisibility';
import { FROG_FULL_RIVE_URL } from '@/lib/frogRiveUrl';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { useRiveIdlePause } from '@/lib/riveIdlePause';
import { hapticTick } from '@/lib/haptics';
import { playFrogVoice } from '@/lib/catchSounds';
import {
  EMOTE_MS,
  cutsIn,
  onFrogReact,
  outranks,
  pickEmote,
  pokeEmote,
  registerPokeable,
  TAP_STREAK_MS,
  takeGreeting,
  type FrogEmote,
  type FrogEmoteLoop,
} from '@/lib/frogEmotes';

export type { FrogEmote, FrogEmoteLoop } from '@/lib/frogEmotes';

// Stable layout constant — defined once at module level to prevent useRive from seeing
// a new object reference on every render, which can cause unnecessary reinitialization.
const FROG_LAYOUT = new Layout({
  fit: Fit.Contain,
  alignment: Alignment.Center,
});

/* === Artboard & geometry (adjust to your .riv) =========================== */
const ARTBOARD_NAME = 'main';
const STATE_MACHINE = 'State Machine 1';
const MOUTH_TRIGGER = 'open_mouth';
const OPEN_MOUTH_BINDING = 'openMouth';
const OPEN_MOUTH_BINDING_SNAKE = 'open_mouth';
const CLOSE_MOUTH_BINDING = 'close_mouth';
const SLEEPING_BINDING = 'sleeping';
const BREATHING_BINDING = 'breathing';
// How long emote_sleep_entry needs before the instance can freeze on the
// sleeping pose. Tune to the entry timeline's real length.
const SLEEP_ENTRY_PAUSE_MS = 1600;
// Trigger-to-trigger period. Breathing reads as alive when it's periodic:
// ~20 breaths/min (relaxed-character range) with just enough jitter to not
// feel metronomic. Must stay longer than the breath timeline itself or
// triggers land mid-breath and get swallowed, which reads as erratic.
const nextBreathDelayMs = () => 2700 + Math.random() * 500;

// Legacy Rive numeric inputs (all are integers in the older state machine)
const INPUTS = {
  skin: 'skin',
  mood: 'mood',
  hat: 'hat',
  body: 'body',
  hand_item: 'hand_item',
} as const;

export type WardrobeSlot = keyof typeof INPUTS;

const DATA_BINDINGS: Record<WardrobeSlot, string> = {
  skin: 'skin',
  mood: 'mood',
  hat: 'hat',
  body: 'body',
  hand_item: 'handItem',
};

const EMOTE_BINDING = 'emote';
const EMOTE_LOOP_BINDING = 'emoteLoop';
const PLAY_EMOTE_BINDING = 'playEmote';

const EMOTE_BINDINGS = {
  loveOnce: 'emoteLove',
  questionOnce: 'emoteQuestion',
  loveRepeat: 'emoteLoveRepeat',
  questionRepeat: 'emoteQuestionRepeat',
} as const;

const UNNAMED_EMOTE_STATE = '';
const EMOTE_YIELD_AT = 0.7;
const PENDING_EMOTE_TTL_MS = 6000;
const PENDING_EMOTE_DELAY_MS = 320;
const QUEUED_EMOTE_GAP_MS = 120;
const QUEUED_EMOTE_RETRY_MS = 250;
const GREET_DELAY_MS = 450;
const WAKE_SURPRISE_MS = 2500;
const SLEEP_EXIT_MS = 1350;
const FIDGET_MIN_MS = 22000;
const FIDGET_SPAN_MS = 26000;
const FIDGET_QUIET_MS = 15000;

type EmoteMode = 'queue' | 'force' | 'ambient';

/** Artboard pixel dimensions + anchor (artboard coords) */
const { width: ARTBOARD_WIDTH, height: ARTBOARD_HEIGHT } = FROG_ARTBOARD;
const LIVE_WIDTH = 175;
const LIVE_HEIGHT = 121;
const DEFAULT_FROG_WIDTH = 240;
const DEFAULT_FROG_HEIGHT = Math.round(
  (DEFAULT_FROG_WIDTH * ARTBOARD_HEIGHT) / ARTBOARD_WIDTH,
);
const MOUTH_TARGET_X = 75;
const MOUTH_TARGET_Y = 75;
const HUNGRY_MOOD_INDEX = 1;
const MOUTH_HUNGRY_Y_ADJ = 3;
const MOUTH_OPEN_MS = 230;
const MOUTH_HOLD_END_MS = 1200;
const MOUTH_SHUT_MS = 1330;
const MOUTH_CLIP_MS = 1470;
const MOUTH_SYNC_MAX_DT_MS = 50;
const MOUTH_FRAME_MS = 16;
const MOUTH_PENDING_MAX_MS = 100;
const MOUTH_OPEN_STATE = 'open_mouth';
const MOUTH_CLOSED_STATE = 'close_mouth';
const HIT_TEST_TOLERANCE_PX = 10;
const HIT_TEST_MIN_ALPHA = 8;
export { FROG_ARTBOARD };
export const FROG_TONGUE_MOUTH_OFFSET = { x: -18, y: 12 } as const;
export const FROG_TONGUE_MOUTH_OFFSET_TABLET = { x: -19, y: 18 } as const;
export const FROG_TONGUE_MOUTH_OFFSET_SPLIT = { x: -20, y: 13 } as const;
const FEET_Y = 114;
/* ========================================================================= */

export type FrogArrival = 'hop' | 'drop' | 'rise' | 'pop';

const ARRIVAL_MS: Record<FrogArrival, number> = {
  hop: 760,
  drop: 720,
  rise: 800,
  pop: 520,
};
const ENTRANCE_FALLBACK_MS = 1200;

export interface FrogHandle {
  getMouthPoint: () => { x: number; y: number };
  getBoxRect: () => DOMRect;
  /** True when the viewport point lands on painted frog pixels, not the
   *  transparent rest of the canvas. */
  hitTest: (clientX: number, clientY: number) => boolean;
  /** Viewport y of the highest painted pixel in the column at `clientX`. */
  topAt: (clientX: number) => number | null;
  /** Imperatively set a slot to a numeric index (Rive input value) */
  setSlotIndex: (slot: WardrobeSlot, index: number) => void;
  /** Play a one-shot emote; a smaller one never cuts off a bigger one.
   *  `soft` plays only when nothing else is playing. */
  fireEmote: (emote: FrogEmote, options?: { soft?: boolean }) => boolean;
  poke: () => void;
  openMouth?: () => void;
  openMouthIn?: (ms: number) => void;
  closeMouthIn?: (ms: number) => void;
  shutMouthIn?: (ms: number) => void;
}

type MouthMachine = {
  advanceAndApply?: (seconds: number) => void;
  statesChanged?: string[];
};

interface FrogProps {
  className?: string;
  mouthOpen?: boolean;
  /** 'auto' projects the open mouth from the Rive artboard, including CSS scale. */
  mouthOffset?: { x?: number; y?: number } | 'auto';
  width?: number | string;
  height?: number | string;
  visualOffsetY?: number;
  paused?: boolean;

  /** Controlled numeric indices per slot (optional) */
  indices?: Partial<Record<WardrobeSlot, number>>;
  /** Looping emote held on while mounted (emoteLoop) */
  emote?: FrogEmoteLoop | null;
  /** One-shot played once the frog has arrived (or is dressed) */
  greet?: FrogEmote | null;
  /** React to taps on the painted frog. Paused frogs never react. */
  pokeable?: boolean;
  /** Occasional small idle emotes while nobody is interacting with it */
  fidget?: boolean;
  ambientBreathing?: boolean;
  /** The page's main frog: greets the user and plays frogReact() moments */
  stage?: boolean;
  /** Keep animating through the global idle pause — for focus-session frogs
   *  that must stay alive while the user is AFK watching the timer. */
  ignoreIdlePause?: boolean;
  /** Fires once when the canvas becomes visible (rive loaded + indices
   *  applied) — lets a static placeholder crossfade out instead of
   *  unmounting while the live canvas is still transparent. */
  onDressed?: () => void;
  /** A matching first frame, or true for the default green starter. */
  placeholder?: boolean | React.ReactElement;
  arrive?: FrogArrival;
  arriveDelay?: number;
  holdArrival?: boolean;
  onArrived?: () => void;
  riveFile?: RiveFile | null;
  oversample?: number;
}

const Frog = memo(
  forwardRef<FrogHandle, FrogProps>(function Frog(
    {
      className = '',
      mouthOpen,
      mouthOffset,
      width = DEFAULT_FROG_WIDTH,
      height = DEFAULT_FROG_HEIGHT,
      visualOffsetY,
      paused = false,
      indices: requestedIndices,
      emote = null,
      greet = null,
      pokeable = true,
      fidget = false,
      ambientBreathing = true,
      stage = false,
      ignoreIdlePause = false,
      onDressed,
      placeholder = false,
      arrive,
      arriveDelay = 0,
      holdArrival = false,
      onArrived,
      riveFile,
      oversample = 1,
    },
    ref,
  ) {
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const sheetEntered = useSheetEntered();
    const [live, setLive] = React.useState(sheetEntered);
    useEffect(() => {
      if (live) return;
      const goLive = () => setLive(true);
      if (!sheetEntered) {
        const fallback = window.setTimeout(goLive, ENTRANCE_FALLBACK_MS);
        return () => window.clearTimeout(fallback);
      }
      let second = 0;
      const first = requestAnimationFrame(() => {
        second = requestAnimationFrame(goLive);
      });
      return () => {
        cancelAnimationFrame(first);
        cancelAnimationFrame(second);
      };
    }, [live, sheetEntered]);
    const sharedFrog = useSharedFrogFile(!riveFile && live);
    const frogFile = riveFile ?? sharedFrog.file;
    const useFullFile = !frogFile && sharedFrog.ready;
    const fallbackSrc = useRiveAsset(useFullFile ? FROG_FULL_RIVE_URL : null);
    const { indices, pending: artPending } = useFrogArt(requestedIndices, !useFullFile);
    const [dressed, setDressed] = React.useState(false);
    const dressedRef = useRef(false);
    const onDressedRef = useRef(onDressed);
    onDressedRef.current = onDressed;
    const markDressed = React.useCallback(() => {
      if (dressedRef.current) return;
      dressedRef.current = true;
      setDressed(true);
      onDressedRef.current?.();
    }, []);

    const { RiveComponent, rive, canvas: liveCanvas } = useRive(
      {
        ...(frogFile ? { riveFile: frogFile } : { src: fallbackSrc || undefined }),
        artboard: ARTBOARD_NAME,
        stateMachines: STATE_MACHINE,
        autoplay: true,
        autoBind: true,
        layout: FROG_LAYOUT,
      },
      { shouldUseIntersectionObserver: false, shouldResizeCanvasToContainer: false },
    );

    const resolvedVisualOffsetY =
      visualOffsetY ??
      (typeof height === 'number' ? Math.round(height * 0.17) : 0);

    useEffect(() => {
      const canvas = liveCanvas;
      if (!rive || !canvas) return;
      const el = wrapperRef.current;
      if (!el) return;
      let applied = '';
      const resize = () => {
        const dpr = riveDevicePixelRatio() * Math.max(1, oversample);
        const width = Math.round(el.clientWidth * dpr);
        const height = Math.round(el.clientHeight * dpr);
        if (!width || !height) return;
        const size = `${width}x${height}`;
        if (canvas.width === width && canvas.height === height && applied === size) return;
        applied = size;
        canvas.width = width;
        canvas.height = height;
        canvas.style.width = `${el.clientWidth}px`;
        canvas.style.height = `${el.clientHeight}px`;
        rive.resizeToCanvas();
        rive.drawFrame();
      };
      resize();
      const raf = requestAnimationFrame(resize);
      const observer = new ResizeObserver(() => resize());
      observer.observe(el);
      return () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
      };
    }, [rive, liveCanvas, oversample]);

    const viewModel = useViewModel(rive, { useDefault: true });
    const viewModelInstance = useViewModelInstance(viewModel, {
      useDefault: true,
      rive,
    });

    const skinBinding = useViewModelInstanceNumber(
      DATA_BINDINGS.skin,
      viewModelInstance,
    );
    const moodBinding = useViewModelInstanceNumber(
      DATA_BINDINGS.mood,
      viewModelInstance,
    );
    const hatBinding = useViewModelInstanceNumber(
      DATA_BINDINGS.hat,
      viewModelInstance,
    );
    const bodyBinding = useViewModelInstanceNumber(
      DATA_BINDINGS.body,
      viewModelInstance,
    );
    const handItemBinding = useViewModelInstanceNumber(
      DATA_BINDINGS.hand_item,
      viewModelInstance,
    );
    const { trigger: triggerOpenMouth } = useViewModelInstanceTrigger(
      OPEN_MOUTH_BINDING,
      viewModelInstance,
    );
    const { trigger: triggerOpenMouthSnake } = useViewModelInstanceTrigger(
      OPEN_MOUTH_BINDING_SNAKE,
      viewModelInstance,
    );
    const { trigger: triggerCloseMouth } = useViewModelInstanceTrigger(
      CLOSE_MOUTH_BINDING,
      viewModelInstance,
    );
    const { trigger: triggerEmoteLove } = useViewModelInstanceTrigger(
      EMOTE_BINDINGS.loveOnce,
      viewModelInstance,
    );
    const { trigger: triggerEmoteQuestion } = useViewModelInstanceTrigger(
      EMOTE_BINDINGS.questionOnce,
      viewModelInstance,
    );
    const loveRepeatBinding = useViewModelInstanceBoolean(
      EMOTE_BINDINGS.loveRepeat,
      viewModelInstance,
    );
    const questionRepeatBinding = useViewModelInstanceBoolean(
      EMOTE_BINDINGS.questionRepeat,
      viewModelInstance,
    );
    const sleepingBinding = useViewModelInstanceNumber(
      SLEEPING_BINDING,
      viewModelInstance,
    );
    const { trigger: triggerBreathing } = useViewModelInstanceTrigger(
      BREATHING_BINDING,
      viewModelInstance,
    );
    const emoteBinding = useViewModelInstanceEnum(
      EMOTE_BINDING,
      viewModelInstance,
    );
    const emoteLoopBinding = useViewModelInstanceEnum(
      EMOTE_LOOP_BINDING,
      viewModelInstance,
    );
    const { trigger: triggerPlayEmote } = useViewModelInstanceTrigger(
      PLAY_EMOTE_BINDING,
      viewModelInstance,
    );

    const loopSupported = emoteLoopBinding.value !== null;
    const setEmoteLoop = emoteLoopBinding.setValue;
    const loveRepeatReady = loveRepeatBinding.value !== null;
    const setLoveRepeat = loveRepeatBinding.setValue;
    const questionRepeatReady = questionRepeatBinding.value !== null;
    const setQuestionRepeat = questionRepeatBinding.setValue;
    useEffect(() => {
      if (loopSupported) {
        setEmoteLoop(emote ?? 'none');
        return;
      }
      if (loveRepeatReady) {
        setLoveRepeat(emote === 'love' || emote === 'loveOrbit');
      }
      if (questionRepeatReady) {
        setQuestionRepeat(emote === 'question');
      }
    }, [
      emote,
      loopSupported,
      setEmoteLoop,
      loveRepeatReady,
      setLoveRepeat,
      questionRepeatReady,
      setQuestionRepeat,
    ]);

    // A .riv with the sleeping binding choreographs its own idle (sleep pose,
    // then freeze); older exports fall back to the hook's immediate pause.
    const sleepSupported = sleepingBinding.value !== null;
    useRiveVisibility(
      rive,
      wrapperRef,
      !paused,
      'frog',
      !!mouthOpen,
      ignoreIdlePause || sleepSupported,
    );

    const idle = useRiveIdlePause((s) => s.idle);

    /* ---- idle sleep: play emote_sleep_entry, freeze on the sleeping pose;
       waking resumes playback and lets emote_sleep_exit run ---- */
    const sleepPausedRef = useRef(false);
    const wokeAtRef = useRef(0);
    useEffect(() => {
      if (!rive || !sleepSupported || ignoreIdlePause) return;
      if (idle && !paused) {
        sleepingBinding.setValue(1);
        const t = window.setTimeout(() => {
          rive.pause();
          sleepPausedRef.current = true;
        }, SLEEP_ENTRY_PAUSE_MS);
        return () => window.clearTimeout(t);
      }
      sleepingBinding.setValue(0);
      if (sleepPausedRef.current) {
        sleepPausedRef.current = false;
        wokeAtRef.current = performance.now();
        rive.play();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rive, idle, paused, ignoreIdlePause, sleepSupported, sleepingBinding]);

    /* ---- ambient breathing: a short one-shot every few seconds; between
       breaths the state machine settles and the runtime sleeps ---- */
    useEffect(() => {
      if (paused || !ambientBreathing || mouthOpen) return;
      let t = 0;
      const schedule = () => {
        t = window.setTimeout(() => {
          if (rive?.isPlaying && !useRiveIdlePause.getState().idle) {
            triggerBreathing();
          }
          schedule();
        }, nextBreathDelayMs());
      };
      schedule();
      return () => window.clearTimeout(t);
    }, [rive, paused, ambientBreathing, mouthOpen, triggerBreathing]);

    // Legacy state machine inputs, kept so older .riv backups still work.
    const mouthTrigger = useStateMachineInput(
      rive,
      STATE_MACHINE,
      MOUTH_TRIGGER,
    );
    const skinInput = useStateMachineInput(rive, STATE_MACHINE, INPUTS.skin);
    const moodInput = useStateMachineInput(rive, STATE_MACHINE, INPUTS.mood);
    const hatInput = useStateMachineInput(rive, STATE_MACHINE, INPUTS.hat);
    const bodyInput = useStateMachineInput(rive, STATE_MACHINE, INPUTS.body);
    const handItemInput = useStateMachineInput(
      rive,
      STATE_MACHINE,
      INPUTS.hand_item,
    );

    /* ---- mouth trigger: open on grab, explicit close when it ends ---- */
    const wasMouthOpenRef = useRef(false);
    const mouthClipRef = useRef({
      active: false,
      ran: 0,
      skipFrame: false,
      syncedAt: 0,
      pendingSince: 0,
    });
    const stateChangeRef = useRef<(event: { data?: unknown }) => void>(() => {});

    const markMouthStates = React.useCallback(
      (states: unknown, manual: boolean) => {
        if (!Array.isArray(states)) return;
        const clip = mouthClipRef.current;
        if (states.indexOf(MOUTH_OPEN_STATE) >= 0) {
          clip.active = true;
          clip.ran = 0;
          clip.skipFrame = !manual;
          clip.pendingSince = 0;
        } else if (states.indexOf(MOUTH_CLOSED_STATE) >= 0) {
          clip.active = false;
        }
      },
      [],
    );

    useEffect(() => {
      if (!rive) return;
      const onMouthState = (event: { data?: unknown }) =>
        markMouthStates(event.data, false);
      const onAdvance = (event: { data?: unknown }) => {
        const clip = mouthClipRef.current;
        if (!clip.active) return;
        if (clip.skipFrame) {
          clip.skipFrame = false;
          return;
        }
        if (typeof event.data === 'number') clip.ran += event.data * 1000;
      };
      rive.on(EventType.StateChange, onMouthState);
      rive.on(EventType.Advance, onAdvance);
      return () => {
        rive.off(EventType.StateChange, onMouthState);
        rive.off(EventType.Advance, onAdvance);
      };
    }, [rive, markMouthStates]);

    const mouthClipAt = React.useCallback((now: number) => {
      const clip = mouthClipRef.current;
      if (clip.pendingSince) {
        if (now - clip.pendingSince < MOUTH_PENDING_MAX_MS) return -1;
        clip.pendingSince = 0;
      }
      return clip.active ? clip.ran : Infinity;
    }, []);

    const skipMouthClip = React.useCallback(
      (ms: number) => {
        if (ms < 0 || !rive?.isPlaying) return;
        const machine = (
          rive as unknown as { animator?: { stateMachines?: MouthMachine[] } }
        ).animator?.stateMachines?.[0];
        if (!machine?.advanceAndApply) return;
        try {
          const clip = mouthClipRef.current;
          machine.advanceAndApply(ms / 1000);
          if (clip.active) clip.ran += ms;
          const changed = machine.statesChanged;
          if (changed && changed.length) {
            stateChangeRef.current({ data: changed });
            markMouthStates(changed, true);
          }
        } catch {
          // ignore
        }
      },
      [rive, markMouthStates],
    );

    const fireOpenMouth = React.useCallback(() => {
      const now = performance.now();
      const at = mouthClipAt(now);
      if (at < MOUTH_HOLD_END_MS) return;
      if (at < MOUTH_CLIP_MS) skipMouthClip(MOUTH_CLIP_MS - at);
      mouthClipRef.current.pendingSince = now;
      triggerOpenMouth();
      triggerOpenMouthSnake();
      mouthTrigger?.fire();
      skipMouthClip(0);
    }, [
      mouthClipAt,
      mouthTrigger,
      skipMouthClip,
      triggerOpenMouth,
      triggerOpenMouthSnake,
    ]);

    const paceMouthClip = React.useCallback(
      (to: number, ms: number) => {
        const clip = mouthClipRef.current;
        const now = performance.now();
        const gap = now - clip.syncedAt;
        const dt = gap > MOUTH_SYNC_MAX_DT_MS ? MOUTH_FRAME_MS : gap;
        clip.syncedAt = now;
        const at = mouthClipAt(now);
        if (at < 0 || at >= to) return;
        const surplus = to - at - Math.max(0, ms);
        if (surplus <= 0) return;
        skipMouthClip(ms <= dt ? surplus : (surplus * dt) / ms);
      },
      [mouthClipAt, skipMouthClip],
    );

    const openMouthIn = React.useCallback(
      (ms: number) => paceMouthClip(MOUTH_OPEN_MS, ms),
      [paceMouthClip],
    );

    const closeMouthIn = React.useCallback(
      (ms: number) => {
        const at = mouthClipAt(performance.now());
        if (at >= 0 && at < MOUTH_OPEN_MS) skipMouthClip(MOUTH_OPEN_MS - at);
        paceMouthClip(MOUTH_HOLD_END_MS, ms);
      },
      [mouthClipAt, paceMouthClip, skipMouthClip],
    );

    const shutMouthIn = React.useCallback(
      (ms: number) => paceMouthClip(MOUTH_SHUT_MS, ms),
      [paceMouthClip],
    );

    useEffect(() => {
      if (mouthOpen) {
        wasMouthOpenRef.current = true;
        fireOpenMouth();
      } else if (wasMouthOpenRef.current) {
        wasMouthOpenRef.current = false;
        triggerCloseMouth();
      }
    }, [mouthOpen, fireOpenMouth, triggerCloseMouth]);

    const moodIndexRef = useRef(0);

    const setBoundSlotIndex = React.useCallback(
      (slot: WardrobeSlot, index: number) => {
        try {
          if (slot === 'skin') {
            if (skinBinding.value !== null) skinBinding.setValue(index);
            if (skinInput) skinInput.value = index;
          }
          if (slot === 'mood') {
            moodIndexRef.current = index;
            if (moodBinding.value !== null) moodBinding.setValue(index);
            if (moodInput) moodInput.value = index;
          }
          if (slot === 'hat') {
            if (hatBinding.value !== null) hatBinding.setValue(index);
            if (hatInput) hatInput.value = index;
          }
          if (slot === 'body') {
            if (bodyBinding.value !== null) bodyBinding.setValue(index);
            if (bodyInput) bodyInput.value = index;
          }
          if (slot === 'hand_item') {
            if (handItemBinding.value !== null) handItemBinding.setValue(index);
            if (handItemInput) handItemInput.value = index;
          }
        } catch {
          // Rive WASM not ready yet — indices will be applied once it initialises
        }
      },
      [
        bodyBinding,
        bodyInput,
        handItemBinding,
        handItemInput,
        hatBinding,
        hatInput,
        moodBinding,
        moodInput,
        skinBinding,
        skinInput,
      ],
    );

    const slotReady: Record<WardrobeSlot, boolean> = {
      skin: skinBinding.value !== null || !!skinInput,
      mood: moodBinding.value !== null || !!moodInput,
      hat: hatBinding.value !== null || !!hatInput,
      body: bodyBinding.value !== null || !!bodyInput,
      hand_item: handItemBinding.value !== null || !!handItemInput,
    };
    const providedSlots = (
      Object.keys(INPUTS) as WardrobeSlot[]
    ).filter((slot) => typeof indices?.[slot] === 'number');
    const allProvidedReady =
      providedSlots.length > 0 &&
      providedSlots.every((slot) => slotReady[slot]);

    /* ---- controlled per-slot indices -> data bindings + legacy inputs ---- */
    const bodyIndex = indices?.body ?? 0;
    useEffect(() => {
      setBoundSlotIndex('body', bodyIndex);
    }, [bodyIndex, setBoundSlotIndex]);

    useEffect(() => {
      if (!indices) return;
      if (typeof indices.skin === 'number')
        setBoundSlotIndex('skin', indices.skin);
      if (typeof indices.mood === 'number')
        setBoundSlotIndex('mood', indices.mood);
      if (typeof indices.hat === 'number')
        setBoundSlotIndex('hat', indices.hat);
      if (typeof indices.hand_item === 'number')
        setBoundSlotIndex('hand_item', indices.hand_item);
    }, [indices, setBoundSlotIndex]);

    /* ---- keep the canvas hidden until the wardrobe indices are applied ---- */
    useEffect(() => {
      if (!rive || dressedRef.current || artPending) return;
      if (providedSlots.length === 0 || allProvidedReady) {
        let raf2 = 0;
        const raf = requestAnimationFrame(() => {
          raf2 = requestAnimationFrame(markDressed);
        });
        const timer = setTimeout(markDressed, 150);
        return () => {
          cancelAnimationFrame(raf);
          cancelAnimationFrame(raf2);
          clearTimeout(timer);
        };
      }
      const timer = setTimeout(markDressed, 500);
      return () => clearTimeout(timer);
    }, [rive, artPending, providedSlots.length, allProvidedReady, markDressed]);

    /* ---- pause: play one RAF tick so the state machine applies indices, then freeze ---- */
    useEffect(() => {
      if (!rive || !paused) return;
      rive.play();
      const raf = requestAnimationFrame(() => rive.pause());
      return () => cancelAnimationFrame(raf);
    // setBoundSlotIndex is recreated when bindings become ready, so including it
    // here ensures we re-run after indices are actually applied, not before.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rive, paused, artPending, setBoundSlotIndex]);

    /* ---- one-shot emotes: enum + playEmote, ranked so small ones never
       cut off big ones, queued behind whatever the emote layer is playing ---- */
    const reduceMotion = useReducedMotion();
    const activeEmoteRef = useRef<{ name: FrogEmote; at: number } | null>(
      null,
    );
    const pendingEmoteRef = useRef<{ name: FrogEmote; at: number } | null>(
      null,
    );
    const queuedEmoteRef = useRef<{
      name: FrogEmote;
      at: number;
      timer: number;
    } | null>(null);
    const emoteIdleRef = useRef(true);
    const mouthOpenRef = useRef(!!mouthOpen);
    mouthOpenRef.current = !!mouthOpen;
    const loopHeldRef = useRef(emote);
    loopHeldRef.current = emote;

    const canAnimate = () =>
      !!rive &&
      dressedRef.current &&
      rive.isPlaying &&
      !(
        sleepSupported &&
        !ignoreIdlePause &&
        useRiveIdlePause.getState().idle
      );

    const playNow = (name: FrogEmote) => {
      if (emoteBinding.value !== null) {
        emoteBinding.setValue(name);
        triggerPlayEmote();
      } else if (name === 'question') {
        triggerEmoteQuestion();
      } else {
        triggerEmoteLove();
      }
      activeEmoteRef.current = { name, at: performance.now() };
    };

    const playQueued = () => {
      const queued = queuedEmoteRef.current;
      if (!queued) return;
      window.clearTimeout(queued.timer);
      if (
        loopHeldRef.current ||
        performance.now() - queued.at > PENDING_EMOTE_TTL_MS
      ) {
        queuedEmoteRef.current = null;
        return;
      }
      if (!emoteIdleRef.current || !canAnimate()) {
        queued.timer = window.setTimeout(
          () => playQueuedRef.current(),
          QUEUED_EMOTE_RETRY_MS,
        );
        return;
      }
      queuedEmoteRef.current = null;
      playNow(queued.name);
    };
    const playQueuedRef = useRef(playQueued);
    playQueuedRef.current = playQueued;

    useEffect(
      () => () => {
        if (queuedEmoteRef.current) {
          window.clearTimeout(queuedEmoteRef.current.timer);
        }
      },
      [],
    );

    useEffect(() => {
      if (!rive) return;
      emoteIdleRef.current = true;
      let bodyBusy = false;
      const onStateChange = (event: { data?: unknown }) => {
        const states = Array.isArray(event.data) ? (event.data as string[]) : [];
        let emoteState: string | null = null;
        for (const state of states) {
          if (state === 'body_anim') {
            bodyBusy = true;
          } else if (state === 'emote_idle' && bodyBusy) {
            bodyBusy = false;
          } else if (
            state === UNNAMED_EMOTE_STATE ||
            state.indexOf('emote_') === 0
          ) {
            emoteState = state;
          }
        }
        if (!emoteState) return;
        emoteIdleRef.current = emoteState === 'emote_idle';
        const queued = queuedEmoteRef.current;
        if (!emoteIdleRef.current || !queued) return;
        window.clearTimeout(queued.timer);
        queued.timer = window.setTimeout(
          () => playQueuedRef.current(),
          QUEUED_EMOTE_GAP_MS,
        );
      };
      stateChangeRef.current = onStateChange;
      rive.on(EventType.StateChange, onStateChange);
      return () => rive.off(EventType.StateChange, onStateChange);
    }, [rive]);

    const requestEmote = (wanted: FrogEmote, mode: EmoteMode = 'queue') => {
      const name = reduceMotion && wanted === 'flip' ? 'tada' : wanted;
      const now = performance.now();
      if (!canAnimate()) {
        if (mode !== 'queue') return false;
        const pending = pendingEmoteRef.current;
        if (!pending || outranks(name, pending.name)) {
          pendingEmoteRef.current = { name, at: now };
        }
        return false;
      }
      const ordered = emoteBinding.value !== null && !cutsIn(name);
      if (ordered && loopHeldRef.current) return false;
      const active = activeEmoteRef.current;
      const activeLeft = active
        ? active.at + EMOTE_MS[active.name] - now
        : 0;
      const busy = activeLeft > 0 || !emoteIdleRef.current;
      if (mode === 'ambient' && (busy || mouthOpenRef.current)) return false;
      if (
        mode === 'queue' &&
        active &&
        activeLeft > EMOTE_MS[active.name] * (1 - EMOTE_YIELD_AT) &&
        !outranks(name, active.name)
      ) {
        return false;
      }
      if (ordered && busy) {
        const queued = queuedEmoteRef.current;
        if (queued && mode !== 'force' && !outranks(name, queued.name)) {
          return false;
        }
        if (queued) window.clearTimeout(queued.timer);
        queuedEmoteRef.current = {
          name,
          at: now,
          timer: window.setTimeout(
            () => playQueuedRef.current(),
            Math.max(0, activeLeft) + QUEUED_EMOTE_GAP_MS,
          ),
        };
        return true;
      }
      playNow(name);
      return true;
    };
    const requestEmoteRef = useRef(requestEmote);
    requestEmoteRef.current = requestEmote;

    const flushPendingEmote = React.useCallback(() => {
      const pending = pendingEmoteRef.current;
      if (!pending) return;
      window.setTimeout(() => {
        if (pendingEmoteRef.current !== pending) return;
        if (performance.now() - pending.at > PENDING_EMOTE_TTL_MS) {
          pendingEmoteRef.current = null;
          return;
        }
        if (!requestEmoteRef.current(pending.name, 'force')) return;
        pendingEmoteRef.current = null;
      }, PENDING_EMOTE_DELAY_MS);
    }, []);

    useEffect(() => {
      if (!rive) return;
      rive.on(EventType.Play, flushPendingEmote);
      return () => rive.off(EventType.Play, flushPendingEmote);
    }, [rive, flushPendingEmote]);

    useEffect(() => {
      if (dressed && !paused && !idle) flushPendingEmote();
    }, [dressed, paused, idle, flushPendingEmote]);

    const greetRef = useRef(greet);
    greetRef.current = greet;
    const playGreet = React.useCallback(() => {
      const name = greetRef.current;
      if (!name) return;
      window.setTimeout(
        () => requestEmoteRef.current(name),
        GREET_DELAY_MS,
      );
    }, []);

    useEffect(() => {
      if (!stage) return;
      return onFrogReact((name) => requestEmoteRef.current(name));
    }, [stage]);

    useEffect(() => {
      if (!stage || !dressed) return;
      const greetUser = () => {
        if (document.visibilityState !== 'visible') return;
        const name = takeGreeting();
        if (!name) return;
        window.setTimeout(
          () => requestEmoteRef.current(name),
          GREET_DELAY_MS,
        );
      };
      greetUser();
      document.addEventListener('visibilitychange', greetUser);
      return () => document.removeEventListener('visibilitychange', greetUser);
    }, [stage, dressed]);

    useEffect(() => {
      if (!fidget || reduceMotion || paused) return;
      let t = 0;
      const schedule = () => {
        t = window.setTimeout(() => {
          const active = activeEmoteRef.current;
          const quietFor = active
            ? performance.now() - active.at
            : Number.POSITIVE_INFINITY;
          if (
            quietFor > FIDGET_QUIET_MS &&
            document.visibilityState === 'visible'
          ) {
            requestEmoteRef.current(
              pickEmote(
                moodIndexRef.current === HUNGRY_MOOD_INDEX
                  ? 'fidgetHungry'
                  : 'fidget',
              ),
              'ambient',
            );
          }
          schedule();
        }, FIDGET_MIN_MS + Math.random() * FIDGET_SPAN_MS);
      };
      schedule();
      return () => window.clearTimeout(t);
    }, [fidget, reduceMotion, paused]);

    const pokeStateRef = useRef({ count: 0, last: 0 });
    const poke = () => {
      const now = performance.now();
      const state = pokeStateRef.current;
      state.count = now - state.last < TAP_STREAK_MS ? state.count + 1 : 1;
      state.last = now;
      hapticTick();
      playFrogVoice(state.count - 1);
      const sinceWake = now - wokeAtRef.current;
      if (sinceWake < WAKE_SURPRISE_MS) {
        wokeAtRef.current = 0;
        window.setTimeout(
          () => requestEmoteRef.current('surprised', 'force'),
          Math.max(0, SLEEP_EXIT_MS - sinceWake),
        );
        return;
      }
      requestEmote(pokeEmote(state.count), 'force');
    };
    const pokeRef = useRef(poke);
    pokeRef.current = poke;

    const hitTestCanvas = React.useCallback(
      (clientX: number, clientY: number) => {
        const canvas = wrapperRef.current?.querySelector('canvas');
        if (!canvas) return false;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return false;
        const sx = canvas.width / rect.width;
        const sy = canvas.height / rect.height;
        const cx = Math.round((clientX - rect.left) * sx);
        const cy = Math.round((clientY - rect.top) * sy);
        const rx = Math.max(1, Math.round(HIT_TEST_TOLERANCE_PX * sx));
        const ry = Math.max(1, Math.round(HIT_TEST_TOLERANCE_PX * sy));
        const x0 = Math.max(0, cx - rx);
        const y0 = Math.max(0, cy - ry);
        const x1 = Math.min(canvas.width, cx + rx + 1);
        const y1 = Math.min(canvas.height, cy + ry + 1);
        if (x1 <= x0 || y1 <= y0) return false;
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) return true;
          const { data } = ctx.getImageData(x0, y0, x1 - x0, y1 - y0);
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] > HIT_TEST_MIN_ALPHA) return true;
          }
          return false;
        } catch {
          return true;
        }
      },
      [],
    );

    const topAt = React.useCallback((clientX: number) => {
      const canvas = dressedRef.current ? wrapperRef.current?.querySelector('canvas') : null;
      const rect = canvas?.getBoundingClientRect();
      if (!canvas || !rect?.width || !rect.height) return null;
      const column = Math.round(((clientX - rect.left) * canvas.width) / rect.width);
      if (column < 0 || column >= canvas.width) return null;
      try {
        const data = canvas.getContext('2d')?.getImageData(column, 0, 1, canvas.height).data;
        if (!data) return null;
        for (let y = 0; y < canvas.height; y += 1) {
          if (data[y * 4 + 3] > HIT_TEST_MIN_ALPHA) return rect.top + (y * rect.height) / canvas.height;
        }
      } catch {}
      return null;
    }, []);

    const pokeEnabled = pokeable && !paused;
    useEffect(() => {
      if (!pokeEnabled) return;
      return registerPokeable({
        element: () => wrapperRef.current,
        hitTest: hitTestCanvas,
        poke: () => pokeRef.current(),
      });
    }, [pokeEnabled, hitTestCanvas]);

    /* ---- expose helpers to parent ---- */
    useImperativeHandle(ref, () => ({
      getMouthPoint() {
        const el = wrapperRef.current;
        if (!el) return { x: 0, y: 0 };
        const rect = el.getBoundingClientRect();
        const sx = rect.width / ARTBOARD_WIDTH;
        const sy = rect.height / ARTBOARD_HEIGHT;
        const scale = Math.min(sx, sy);
        const drawW = ARTBOARD_WIDTH * scale;
        const drawH = ARTBOARD_HEIGHT * scale;
        const drawLft = rect.left + (rect.width - drawW) / 2;
        const drawTop = rect.top + (rect.height - drawH) / 2;

        if (mouthOffset === 'auto') {
          // The open mouth sits at (64.5, 80) in the 128 × 144 artboard.
          // Its canvas translation is in local pixels, before any parent transforms.
          const visualScale = rect.height / (typeof height === 'number' ? height : el.offsetHeight || 1);
          return {
            x: drawLft + 64.5 * scale,
            y: drawTop + 80 * scale + resolvedVisualOffsetY * visualScale,
          };
        }
        const cx = drawLft + MOUTH_TARGET_X * scale;
        const cy = drawTop + MOUTH_TARGET_Y * scale + resolvedVisualOffsetY;
        const ox = mouthOffset?.x ?? 0;
        const oy = mouthOffset?.y ?? 0;
        const moodAdj =
          moodIndexRef.current === HUNGRY_MOOD_INDEX ? MOUTH_HUNGRY_Y_ADJ : 0;
        return { x: Math.round(cx + ox), y: Math.round(cy + oy + moodAdj) };
      },
      getBoxRect() {
        return (
          wrapperRef.current?.getBoundingClientRect() ?? new DOMRect(0, 0, 0, 0)
        );
      },
      hitTest: hitTestCanvas,
      topAt,
      setSlotIndex(slot, index) {
        setBoundSlotIndex(slot, index);
      },
      fireEmote(name, options) {
        return requestEmote(name, options?.soft ? 'ambient' : 'queue');
      },
      poke() {
        poke();
      },
      openMouth() {
        wasMouthOpenRef.current = true;
        fireOpenMouth();
      },
      openMouthIn,
      closeMouthIn,
      shutMouthIn,
    }));

    const arrivedRef = useRef(false);
    const onArrivedRef = useRef(onArrived);
    onArrivedRef.current = onArrived;
    const finishArrival = React.useCallback(() => {
      if (arrivedRef.current) return;
      arrivedRef.current = true;
      onArrivedRef.current?.();
      playGreet();
    }, [playGreet]);

    useEffect(() => {
      if (!arrive && dressed) playGreet();
    }, [arrive, dressed, playGreet]);
    const numericBox = typeof width === 'number' && typeof height === 'number';
    const boxScale = numericBox
      ? Math.min(width / ARTBOARD_WIDTH, height / ARTBOARD_HEIGHT)
      : 0;
    const feetOrigin = numericBox
      ? `${Math.round((height - ARTBOARD_HEIGHT * boxScale) / 2 + FEET_Y * boxScale + resolvedVisualOffsetY)}px`
      : '86%';

    const placeholderScale = placeholder === true && numericBox
      ? Math.min(width / LIVE_WIDTH, height / LIVE_HEIGHT) * LIVE_WIDTH / ARTBOARD_WIDTH : 0;
    const hasFrame = placeholderScale > 0 || React.isValidElement(placeholder);
    const arrivalReady = dressed || hasFrame;

    useEffect(() => {
      if (!arrivalReady || !arrive || holdArrival) return;
      if (reduceMotion) {
        finishArrival();
        return;
      }
      const timer = window.setTimeout(
        finishArrival,
        ARRIVAL_MS[arrive] + arriveDelay + 200,
      );
      return () => window.clearTimeout(timer);
    }, [arrivalReady, arrive, arriveDelay, holdArrival, reduceMotion, finishArrival]);
    const arriving = !!arrive && arrivalReady && !holdArrival && !reduceMotion;

    const content = (
      <>
        {!dressed && (placeholderScale > 0 ? (
          <div
            style={{
              position: 'absolute',
              left: ((width as number) - ARTBOARD_WIDTH * placeholderScale) / 2,
              top: ((height as number) - ARTBOARD_HEIGHT * placeholderScale) / 2 + resolvedVisualOffsetY,
              width: ARTBOARD_WIDTH * placeholderScale,
              height: ARTBOARD_HEIGHT * placeholderScale,
            }}
          >
            <StarterFrogFrame />
          </div>
        ) : placeholder)}
        {(frogFile || fallbackSrc) && live && (
          <RiveComponent
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              transform: `translateY(${resolvedVisualOffsetY}px)`,
              opacity: dressed ? 1 : 0,
              // Swap matching frames in one paint. Two opposing fades expose the background.
              transition: hasFrame ? 'none' : 'opacity 150ms ease-out',
            }}
          />
        )}
      </>
    );

    return (
      <div
        ref={wrapperRef}
        className={className}
        style={{ width, height, position: 'relative', overflow: 'visible' }}
      >
        {arrive ? (
          <div
            className={arriving ? `frog-arrive-${arrive}` : undefined}
            style={{
              width: '100%',
              height: '100%',
              transformOrigin: `50% ${feetOrigin}`,
              animationDelay: arriveDelay ? `${arriveDelay}ms` : undefined,
              opacity: holdArrival ? 0 : undefined,
            }}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) finishArrival();
            }}
          >
            {content}
          </div>
        ) : (
          content
        )}
      </div>
    );
  }),
);

export default Frog;
