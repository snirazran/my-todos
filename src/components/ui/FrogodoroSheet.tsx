'use client';

import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useCallback,
} from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import {
  Play,
  Pause,
  SkipForward,
  X,
  Square,
  Check,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence, useDragControls, useReducedMotion, PresenceContext } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import {
  useFrogodoroStore,
  PomodoroPhase,
  DEFAULT_SETTINGS,
  FOCUS_PRESETS,
  announceSessionEnded,
  endedSessionDetail,
  isFocusWrapUp,
} from '@/lib/frogodoroStore';
import { DurationWheel } from '@/components/ui/DurationDial';
import { SwitchThumb } from '@/components/ui/switch';
import styles from './FrogodoroSheet.module.css';
import {
  isContainerTaskId,
  subjectHeadline,
  subjectKindOf,
  type FocusSubjectKind,
} from '@/lib/focusSubject';
import { useSheetOverscrollDrag } from '@/components/ui/useSheetOverscrollDrag';
import { useRegisterOpenSheet, useSheetStore } from '@/lib/sheetStore';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { useFrogodoroUiStore } from '@/lib/frogodoroUiStore';
import {
  playTimerSound,
  stopTimerSound,
  unlockAudio,
  normalizeTimerSound,
  TIMER_SOUNDS,
  type TimerSound,
} from '@/lib/timerSounds';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import { hapticImpact, hapticSelect, hapticTick } from '@/lib/haptics';
import { Bell, Volume2, VolumeX, Zap } from 'lucide-react';
import { useIntros } from '@/hooks/useIntros';
import { formatTime, CTA_BASE, CTA_FOCUS } from './FocusDisplay';
import { DiveScene, type Climb } from '@/components/ui/focus/DiveScene';
import { nextFocusBadge, useFocusTrack } from '@/components/ui/focus/useFocusTrack';
import { waterLevel } from '@/components/ui/focus/water';
import { FocusSubjectCard } from '@/components/ui/FocusSubjectPicker';
import {
  focusPhaseCatches,
  focusPhaseMarks,
  fliesCaughtFor,
  deepFocusPledgeLive,
  priorDayFocusSeconds,
  focusFliesEarnedForDay,
  FOCUS_FLY_RATE_SECONDS,
  FOCUS_FIRST_FLY_SECONDS,
  FOCUS_FLY_DAILY_CAP,
  DEEP_FOCUS_BONUS_FLIES,
  DEEP_FOCUS_MIN_SECONDS,
  DEEP_FOCUS_DAILY_CAP,
} from '@/lib/focusFlies';
import { FlyMark } from '@/components/ui/FlyAmount';
import { useInventory, mutateInventoryCaches } from '@/hooks/useInventory';
import { markFlyEarn } from '@/lib/flyEarn';
import type { FocusFlyDaily } from '@/lib/types/UserDoc';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { requestFrogStamp } from '@/lib/frogStampEngine';
import Fly from '@/components/ui/fly';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import useSWR from 'swr';


// Today's catches against the daily cap. A ring reads its remaining distance
// without a legend, which the old row of identical dots could not.
function CapRing({ caught, cap }: Readonly<{ caught: number; cap: number }>) {
  const size = 64;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = cap > 0 ? Math.min(1, caught / cap) : 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct)}
          className="stroke-primary transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[15px] font-black tabular-nums text-foreground">
        {caught}/{cap}
      </span>
    </div>
  );
}

interface Task {
  id: string;
  text: string;
  completed: boolean;
  tags?: string[];
  frogodoroSession?: {
    date: string;
    focusTime: number;
    breakTime: number;
  } | null;
  frogodoroSettings?: Record<string, unknown>;
  subjectKind?: FocusSubjectKind;
}

function getTaskDisplayName(task: Pick<Task, 'id' | 'text'>) {
  return isContainerTaskId(task.id)
    ? task.text.replace(/^Focus:\s*/i, '')
    : task.text;
}

// The store's timeLeft ticks every second; only the leaf components below
// subscribe to it, so the tick never re-renders the whole sheet. These helpers
// derive the per-second values from a state snapshot (render subscriptions and
// event-time getState() reads share the same formulas).
type TickState = {
  phase: PomodoroPhase;
  timeLeft: number;
  phaseElapsed: number;
  sessionStats: { focusTime: number; breakTime: number };
  settings: { focusDuration: number; breakDuration: number };
};

function phaseDurationSeconds(s: TickState) {
  return Math.max(
    1,
    Math.round(
      (s.phase === 'focus' ? s.settings.focusDuration : s.settings.breakDuration) * 60,
    ),
  );
}

function liveElapsedSeconds(s: TickState) {
  return phaseDurationSeconds(s) - s.timeLeft;
}

function sessionFocusLiveSeconds(s: TickState) {
  return (
    s.sessionStats.focusTime +
    (s.phase === 'focus'
      ? Math.max(0, liveElapsedSeconds(s) - s.phaseElapsed)
      : 0)
  );
}

function phaseCatchesOf(s: TickState, focusFlyDaily?: FocusFlyDaily) {
  const sessionFocus = sessionFocusLiveSeconds(s);
  return focusPhaseCatches({
    sessionFocusSeconds: sessionFocus,
    phaseElapsedSeconds: liveElapsedSeconds(s),
    phaseFullSeconds: phaseDurationSeconds(s),
    priorFocusSeconds: priorDayFocusSeconds(focusFlyDaily, sessionFocus),
    onFocusPhase: s.phase === 'focus',
  });
}

// What the session is worth priced at the time ACTUALLY focused — 20 minutes
// is still one fly. Ending a session early re-prices it to this, so a fly the
// price covers but the phase's marks never reached gets caught on the way out
// instead of turning up in the wallet unseen.
function settledCatchesOf(s: TickState, focusFlyDaily?: FocusFlyDaily) {
  const sessionFocus = sessionFocusLiveSeconds(s);
  return fliesCaughtFor(
    sessionFocus,
    priorDayFocusSeconds(focusFlyDaily, sessionFocus),
  );
}

const WRAP_UP_HANDOFF_MS = 1400;
const CARD_HEIGHT = 74;
const SPLIT_QUERY = '(min-width: 560px) and (max-height: 560px)';

const FIRST_SESSION_MINUTES = 5;
const CTA_BREAK =
  'bg-sky-500 text-white shadow-[0_5px_0_0_#0369a1] active:translate-y-[5px] active:shadow-none dark:bg-sky-300 dark:text-sky-950 dark:shadow-[0_5px_0_0_#075985]';
const SCENE_BUTTON =
  'bg-card text-foreground shadow-[0_2px_0_hsl(var(--border))] ring-1 ring-inset ring-border/60 motion-safe:transition-[transform,background-color] duration-150 ease-out hover:bg-card active:scale-95';

function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

function CountdownText({ frozen }: { frozen: number | null }) {
  const seconds = useFrogodoroStore((s) => frozen ?? s.timeLeft);
  return (
    <span role="timer" aria-label={formatTime(seconds)}>
      <span aria-hidden className={styles.digits}>{formatTime(seconds)}</span>
    </span>
  );
}

function DeepFocusSwitch({
  enabled,
  eligible,
  bonusEarned,
  onToggle,
}: {
  enabled: boolean;
  eligible: boolean;
  bonusEarned: boolean;
  onToggle: () => void;
}) {
  const detail = !eligible
    ? `Choose ${DEEP_FOCUS_MIN_SECONDS / 60} min or more`
    : bonusEarned
      ? 'Daily bonus already earned'
      : `Earn +${DEEP_FOCUS_BONUS_FLIES} fly without pausing`;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled && eligible}
      disabled={!eligible}
      onClick={onToggle}
      className={styles.deep}
    >
      <span className={styles.bonusFly} aria-hidden />
      <span className="flex-1">
        <span className="block text-[15px] font-black">Deep focus</span>
        <span className="block text-xs font-semibold text-muted-foreground">{detail}</span>
      </span>
      <SwitchThumb checked={enabled && eligible} />
    </button>
  );
}

type Props = Readonly<{
  open: boolean;
  onOpenChange: (v: boolean) => void;
  task: Task | null;
  tags?: { id: string; name: string; color: string }[];
  // Start the timer immediately on open (swipe-to-focus / join flows) instead
  // of waiting for the START tap. Ignored while a session is already active.
  autoStart?: boolean;
  presetMinutes?: number | null;
  onMutateToday?: () => void;
  onSubjectChange?: (task: Task) => void;
}>;

export default function FrogodoroSheet({
  open,
  onOpenChange,
  task,
  autoStart = false,
  presetMinutes = null,
  onMutateToday,
  onSubjectChange,
}: Props) {
  const [openSeen, setOpenSeen] = useState(false);
  const [backdropHandoff, setBackdropHandoff] = useState(false);
  if (open !== openSeen) {
    setOpenSeen(open);
    if (open) setBackdropHandoff(useSheetStore.getState().count > 0);
  }
  useRegisterOpenSheet(open);
  const taskDisplayName = task ? getTaskDisplayName(task) : '';
  const subjectChipLabel = task
    ? subjectHeadline(task.subjectKind ?? subjectKindOf(task.id), taskDisplayName)
    : 'Pick a subject';
  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const reduceMotion = useReducedMotion();
  const [customOpen, setCustomOpen] = useState(false);
  const toggleCustom = () => {
    hapticSelect();
    setCustomOpen(!customOpen);
  };
  const { entered, markEntered } = useEntrance(open);
  // Boot the stamp engine while the sheet is still closed, so the very first
  // open doesn't show a blank frog spot while the engine cold-starts.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const c = document.createElement('canvas');
      c.width = 4;
      c.height = 4;
      requestFrogStamp(c, {});
    }, 1200);
    return () => window.clearTimeout(t);
  }, []);
  const [climb, setClimb] = useState<Climb | null>(null);
  if (climb && !open) setClimb(null);
  const { track } = useFocusTrack(open);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ top: 180, bottom: 170, card: 600, split: false });
  const [showSounds, setShowSounds] = useState(false);
  const [showPond, setShowPond] = useState(false);
  const [subjectsOpen, setSubjectsOpen] = useState(false);
  if (subjectsOpen && !open) setSubjectsOpen(false);
  useEffect(() => {
    if (!subjectsOpen && !showSounds && !showPond) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (showSounds) setShowSounds(false);
      else if (subjectsOpen) setSubjectsOpen(false);
      else setShowPond(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [subjectsOpen, showSounds, showPond]);
  const [confirmStop, setConfirmStop] = useState(false);
  const [confirmPause, setConfirmPause] = useState(false);
  const [confirmTaskSwitch, setConfirmTaskSwitch] = useState(false);
  const { seenIntros, markIntroSeen } = useIntros(open);
  const isFirstEverOpen = !!seenIntros && !seenIntros.frogodoro;

  // First open ever (per account): 5 minutes, not the classic 25. Short
  // enough to finish, and long enough to pass FOCUS_FIRST_FLY_SECONDS, so a
  // first-timer who just presses Start sees a catch and a completed session.
  useEffect(() => {
    if (!open || !isFirstEverOpen) return;
    markIntroSeen('frogodoro');
    const store = useFrogodoroStore.getState();
    if (!task?.frogodoroSettings && !store.timerActive) {
      store.setSettings({
        ...store.settings,
        focusDuration: FIRST_SESSION_MINUTES,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isFirstEverOpen]);
  const dragControls = useDragControls();
  const overscroll = useSheetOverscrollDrag();

  // Deliberately excludes timeLeft: the per-second tick only re-renders the
  // small leaf components above (CountdownText, PhaseProgressFill,
  // SessionStatsRow), not this whole sheet. Handlers read timeLeft at event
  // time via useFrogodoroStore.getState().
  const {
    settings,
    selectedTaskId,
    phase,
    isRunning,
    timerActive,
    sessionStats,
    phaseElapsed: storeElapsed,
    setSettings,
    setTask,
    setSubject,
    startTimer,
    pauseTimer,
    stopTimer,
    completePhase,
    updateSessionStats,
    awaitingDone,
    setAwaitingDone,
    setSelectedTaskName,
    selectedTaskName,
    lastCompletedPhase,
    lastFocusElapsed,
    lastBreakElapsed,
    deepFocus,
    setDeepFocus,
    pausedThisPhase,
  } = useFrogodoroStore(
    useShallow((s) => ({
      settings: s.settings,
      selectedTaskId: s.selectedTaskId,
      phase: s.phase,
      isRunning: s.isRunning,
      timerActive: s.timerActive,
      sessionStats: s.sessionStats,
      phaseElapsed: s.phaseElapsed,
      setSettings: s.setSettings,
      setTask: s.setTask,
      setSubject: s.setSubject,
      startTimer: s.startTimer,
      pauseTimer: s.pauseTimer,
      stopTimer: s.stopTimer,
      completePhase: s.completePhase,
      updateSessionStats: s.updateSessionStats,
      awaitingDone: s.awaitingDone,
      setAwaitingDone: s.setAwaitingDone,
      setSelectedTaskName: s.setSelectedTaskName,
      selectedTaskName: s.selectedTaskName,
      lastCompletedPhase: s.lastCompletedPhase,
      lastFocusElapsed: s.lastFocusElapsed,
      lastBreakElapsed: s.lastBreakElapsed,
      deepFocus: s.deepFocus,
      setDeepFocus: s.setDeepFocus,
      pausedThisPhase: s.pausedThisPhase,
    })),
  );
  const { indices: frogIndices } = useWardrobeIndices(open);
  const { data: inventorySummary } = useInventory(open, true);
  const focusFlyDaily = inventorySummary?.wardrobe?.focusFlyDaily;
  const bonusEarned =
    (inventorySummary?.wardrobe?.deepFocusDaily?.earned ?? 0) >= DEEP_FOCUS_DAILY_CAP;

  const { data: pondData, error: pondError, mutate: refreshPond } = useSWR<{
    today: string;
    days: Array<{ date: string; focusTime: number; breakTime: number; tasks: number }>;
  }>(
    open && showPond
      ? `/api/frogodoro/history?days=7&tz=${encodeURIComponent(
          Intl.DateTimeFormat().resolvedOptions().timeZone,
        )}`
      : null,
    async (url: string) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Could not load fly catches');
      return response.json();
    },
    { revalidateOnFocus: false },
  );
  const locked = timerActive || awaitingDone;
  if (customOpen && (locked || !open || subjectsOpen || showPond)) setCustomOpen(false);

  const addOpenSheet = useFrogodoroUiStore((s) => s.addOpenSheet);
  const removeOpenSheet = useFrogodoroUiStore((s) => s.removeOpenSheet);
  const wrapUpOpen = useFrogodoroUiStore((s) => s.wrapUpOpen);
  const wrapUpHandoff = isFocusWrapUp({ awaitingDone, lastCompletedPhase });
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (!open || !wrapUpOpen) return;
    const t = window.setTimeout(
      () => onOpenChangeRef.current(false),
      WRAP_UP_HANDOFF_MS,
    );
    return () => window.clearTimeout(t);
  }, [open, wrapUpOpen]);

  const remoteEndId = useFrogodoroUiStore((s) => s.remoteEndId);
  const seenRemoteEndRef = useRef(remoteEndId);
  useEffect(() => {
    if (remoteEndId === seenRemoteEndRef.current) return;
    seenRemoteEndRef.current = remoteEndId;
    if (open) onOpenChangeRef.current(false);
  }, [remoteEndId, open]);

  const [previewingId, setPreviewingId] = useState<TimerSound | null>(null);
  const {
    canEnable: canEnableNotifs,
    enableOrConfigure,
    isNative: notifIsNative,
  } = useNotificationStatus();
  const [notifHint, setNotifHint] = useState<string | null>(null);
  const notifHintTimerRef = useRef(0);
  useEffect(() => () => window.clearTimeout(notifHintTimerRef.current), []);
  const handleEnableNotifs = async () => {
    const next = await enableOrConfigure();
    window.clearTimeout(notifHintTimerRef.current);
    if (next === 'granted') {
      setNotifHint(null);
      return;
    }
    setNotifHint(
      next === 'denied'
        ? notifIsNative
          ? 'Turn on notifications for Frogress in the settings screen'
          : 'Notifications are blocked — allow them for this site in your browser settings'
        : 'Notifications stay off until the permission prompt is accepted',
    );
    notifHintTimerRef.current = window.setTimeout(
      () => setNotifHint(null),
      5000,
    );
  };

  useEffect(() => {
    setMounted(true);
    const check = () =>
      setIsDesktop(window.matchMedia('(min-width: 640px)').matches);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    overscroll.setContext(dragControls, open && !isDesktop && !locked);
  }, [overscroll, dragControls, open, isDesktop, locked]);

  // Unlock AudioContext on first interaction
  useEffect(() => {
    const handler = () => unlockAudio();
    document.addEventListener('touchstart', handler, { once: true });
    document.addEventListener('click', handler, { once: true });
    return () => {
      document.removeEventListener('touchstart', handler);
      document.removeEventListener('click', handler);
    };
  }, []);

  // When opened with a task, select it in the store. Binding a different task
  // resets the store's session, so while another task's timer is mid-session
  // the bind waits behind a confirm instead of silently killing that session.
  const bindTaskToStore = () => {
    if (!task) return;
    setTask(
      task.id,
      task.frogodoroSettings
        ? { ...DEFAULT_SETTINGS, ...(task.frogodoroSettings as Record<string, unknown>) } as typeof DEFAULT_SETTINGS
        : undefined,
    );
    setSubject({
      id: task.id,
      label: getTaskDisplayName(task),
      kind: task.subjectKind ?? subjectKindOf(task.id),
    });
    if (task.frogodoroSession) {
      const db = task.frogodoroSession;
      updateSessionStats({
        focusTime: db.focusTime ?? 0,
        breakTime: db.breakTime ?? 0,
      });
    }
  };
  useEffect(() => {
    if (!(open && task && task.id !== selectedTaskId)) return;
    const store = useFrogodoroStore.getState();
    if (store.timerActive && store.selectedTaskId) {
      setConfirmTaskSwitch(true);
      return;
    }
    bindTaskToStore();
  }, [open, task]);

  // Confirmed: flush the old task's unsaved minutes, end its session, then
  // bind this task as usual.
  const performTaskSwitch = async () => {
    const live = useFrogodoroStore.getState();
    const oldTaskId = live.selectedTaskId;
    const unsavedElapsed = Math.max(
      0,
      liveElapsedSeconds(live) - live.phaseElapsed,
    );
    setConfirmTaskSwitch(false);
    if (oldTaskId) {
      await saveSessionToDb(oldTaskId, live.phase, unsavedElapsed);
      if (unsavedElapsed > 0) onMutateToday?.();
    }
    const settled = climbHome();
    stopTimer();
    if (settled) refreshWalletAfterSettle();
    bindTaskToStore();
  };

  useEffect(() => {
    if (!open || !presetMinutes || !task) return;
    const store = useFrogodoroStore.getState();
    if (store.timerActive || store.awaitingDone) return;
    if (store.selectedTaskId !== task.id) return;
    if (store.settings.focusDuration === presetMinutes) return;
    store.setSettings({ ...store.settings, focusDuration: presetMinutes });
  }, [open, presetMinutes, task, selectedTaskId]);

  // One-tap start: begin the session as soon as the sheet opens with a task
  // selected, once per open, only from a clean idle state.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!open) {
      autoStartedRef.current = false;
      return;
    }
    if (!autoStart || autoStartedRef.current || !task) return;
    const store = useFrogodoroStore.getState();
    if (store.timerActive || store.awaitingDone) return;
    if (store.selectedTaskId !== task.id) return;
    autoStartedRef.current = true;
    startTimer();
  }, [open, autoStart, task, selectedTaskId, startTimer]);

  // Keep the store's task name in sync so the global completion popup can show
  // it (it has no access to task data on its own). Only once this task is the
  // bound one — while the switch confirm is pending, the name must keep
  // describing the task whose session is still running.
  useEffect(() => {
    if (open && task?.text && task.id === selectedTaskId) {
      setSelectedTaskName(getTaskDisplayName(task));
    }
  }, [open, task, selectedTaskId, setSelectedTaskName]);

  // While this sheet is open, suppress the global completion popup — this sheet
  // shows its own Done.
  useEffect(() => {
    if (!open) return;
    addOpenSheet();
    return () => removeOpenSheet();
  }, [open, addOpenSheet, removeOpenSheet]);

  // Reset sub-views on a real open→closed transition (a user dismissal). This
  // must NOT fire merely because a completion sets awaitingDone while the popup
  // is still minimized — otherwise it would silence the alarm and drop the Done
  // state before the popup auto-opens.
  const prevOpenRef = useRef(open);
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (wasOpen && !open) {
      setShowSounds(false);
      setShowPond(false);
      setConfirmStop(false);
      setConfirmPause(false);
      setConfirmTaskSwitch(false);
      stopTimerSound();
      setPreviewingId(null);
      // Dismissing the popup also acknowledges a finished session: silence the
      // alarm (GlobalTimer stops playback when this flips false) and end the
      // session so the next phase is left fresh rather than active.
      if (awaitingDone && !wrapUpHandoff) {
        setAwaitingDone(false);
        stopTimer();
      }
    }
  }, [open, awaitingDone, wrapUpHandoff, setAwaitingDone, stopTimer]);

  // Stop any sound preview when the picker closes
  useEffect(() => {
    if (!showSounds) {
      stopTimerSound();
      setPreviewingId(null);
    }
  }, [showSounds]);

  // Picking a sound applies it immediately (no Save) and previews it, or stops
  // the preview if it's the one already playing.
  const handleSoundSelect = (id: TimerSound) => {
    setSettings({ ...useFrogodoroStore.getState().settings, timerSound: id });
    if (previewingId === id) {
      stopTimerSound();
      setPreviewingId(null);
      return;
    }
    if (id === 'none') {
      stopTimerSound();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(id);
    playTimerSound(id, () => setPreviewingId(null));
  };

  // Derived
  const phaseHasElapsed = useFrogodoroStore((s) => liveElapsedSeconds(s) > 0);
  const focusedMinutes = useFrogodoroStore((s) =>
    Math.max(1, Math.floor(liveElapsedSeconds(s) / 60)),
  );

  // Phase time ref for stats
  const phaseTimeRef = useRef(storeElapsed);
  const runStartTimeRef = useRef<number | null>(null);
  const runStartElapsedRef = useRef(0);

  useEffect(() => {
    if (!isRunning) {
      phaseTimeRef.current = storeElapsed;
    }
  }, [storeElapsed, isRunning]);

  useEffect(() => {
    if (!isRunning) return;
    runStartTimeRef.current = Date.now();
    runStartElapsedRef.current = phaseTimeRef.current;
    const interval = setInterval(() => {
      if (runStartTimeRef.current === null) return;
      const segmentElapsed = Math.floor(
        (Date.now() - runStartTimeRef.current) / 1000,
      );
      phaseTimeRef.current = runStartElapsedRef.current + segmentElapsed;
    }, 1000);
    return () => {
      clearInterval(interval);
      runStartTimeRef.current = null;
    };
  }, [isRunning]);

  const prevPhaseRef = useRef(phase);
  useEffect(() => {
    // Don't force phaseElapsed to 0 here — the store sets it correctly when a
    // phase is resumed (so its countdown picks up where it left off). The sync
    // effect above mirrors storeElapsed into phaseTimeRef while paused.
    prevPhaseRef.current = phase;
  }, [phase]);

  const saveSessionToDb = async (
    taskId: string,
    currentPhase: typeof phase,
    elapsed: number,
  ) => {
    // 0 is allowed and meaningful: a session ending between flushes still has
    // to tell the server to settle, or the fly its final price covers is never
    // credited. Sending no activePhaseFull is what marks this as the settle.
    if (elapsed < 0) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const session = {
      date: today,
      focusTime: currentPhase === 'focus' ? elapsed : 0,
      breakTime: currentPhase === 'break' ? elapsed : 0,
    };
    try {
      await fetch(`/api/tasks/${encodeURIComponent(taskId)}/frogodoro`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session, timezone }),
      });
    } catch {
      // silent fail
    }
  };

  const pledgeLive = deepFocusPledgeLive({
    deepFocus,
    pausedThisPhase,
    phase,
    focusDurationMinutes: settings.focusDuration,
  });

  const toggleTimer = () => {
    if (isRunning) {
      // Pausing breaks the deep-focus pledge — warn before losing the bonus.
      if (pledgeLive && timerActive) {
        setConfirmPause(true);
        return;
      }
      hapticTick();
      pauseTimer();
    } else {
      hapticImpact();
      startTimer();
    }
  };

  const actionBusyRef = useRef(false);
  const [actionBusy, setActionBusy] = useState(false);
  const runGuarded = async (fn: () => void | Promise<void>) => {
    if (actionBusyRef.current) return;
    actionBusyRef.current = true;
    setActionBusy(true);
    try {
      await fn();
    } finally {
      actionBusyRef.current = false;
      setActionBusy(false);
    }
  };

  // Acknowledge a finished session: silence the alarm and end the session. A
  // session ends when its timer ends, so the next phase is left fresh and
  // inactive (not a continuation) — the user starts it anew when ready. Doesn't
  // save progress; the completed phase was already saved when it finished.
  const handleDone = () => {
    const ended = endedSessionDetail();
    setAwaitingDone(false);
    stopTimer();
    announceSessionEnded(ended);
  };

  // Stop ends the current session and stays on the popup (now idle), so you can
  // pick a mode and start a new session if you like.
  const performStop = async () => {
    const live = useFrogodoroStore.getState();
    const taskId = selectedTaskId;
    const unsavedElapsed = Math.max(
      0,
      liveElapsedSeconds(live) - live.phaseElapsed,
    );
    const currentPhase = phase;

    setConfirmStop(false);
    if (taskId) {
      await saveSessionToDb(taskId, currentPhase, unsavedElapsed);
      if (unsavedElapsed > 0) onMutateToday?.();
    }
    const settled = climbHome();
    stopTimer();
    if (settled) refreshWalletAfterSettle();
    announceSessionEnded();
  };

  // Ending a focus session with meaningful time on the clock asks first — a
  // gentle nudge to keep going, never a punishment (the minutes still count).
  const handleStopTimer = () => {
    if (actionBusyRef.current) return;
    const live = useFrogodoroStore.getState();
    if (
      phase === 'focus' &&
      timerActive &&
      liveElapsedSeconds(live) >= 60 &&
      live.timeLeft > 60
    ) {
      setConfirmStop(true);
      return;
    }
    void runGuarded(performStop);
  };

  // Fast-forward means "I'm done now", not "skip to the break". It ends the
  // phase at the time actually focused and lands on the same wrap-up screen the
  // clock running out would — so the session is still reviewed, and the break
  // is offered there rather than started behind the user's back. Silent,
  // because they pressed the button.
  const handleManualSkip = async () => {
    const live = useFrogodoroStore.getState();
    const liveElapsed = liveElapsedSeconds(live);
    const unsavedElapsed = Math.max(0, liveElapsed - live.phaseElapsed);
    if (selectedTaskId && unsavedElapsed > 0) {
      await saveSessionToDb(selectedTaskId, phase, unsavedElapsed);
      onMutateToday?.();
    }
    hapticImpact();
    completePhase(false, liveElapsed, true, true);
  };
  const persistTaskSettings = async (settingsToSave: typeof DEFAULT_SETTINGS) => {
    if (selectedTaskId) {
      onMutateToday?.();
      try {
        const { focusDuration, breakDuration } = settingsToSave;
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        await fetch(`/api/tasks/${selectedTaskId}/frogodoro`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            settings: { focusDuration, breakDuration },
            timezone,
          }),
        });
      } catch {
        // silent
      }
    }
  };

  // The dial reports every detent it passes, so the write waits for the wheel
  // to settle rather than firing once per tick.
  const persistTimerRef = useRef(0);
  useEffect(() => () => window.clearTimeout(persistTimerRef.current), []);

  const changeFocusMinutes = (minutes: number) => {
    const nextSettings = { ...settings, focusDuration: minutes };
    setSettings(nextSettings);
    window.clearTimeout(persistTimerRef.current);
    persistTimerRef.current = window.setTimeout(() => {
      void persistTaskSettings(nextSettings);
    }, 600);
  };

  // While awaiting Done the phase has already advanced to the next one, but the
  // popup should still wear the just-finished phase's identity (its colour and
  // the time that elapsed), so use the completed phase for display.
  const displayPhase =
    awaitingDone && lastCompletedPhase ? lastCompletedPhase : phase;
  const phaseName = displayPhase === 'break' ? 'Break' : 'Focus';
  const activeLabel = awaitingDone
    ? `${phaseName} complete`
    : isRunning ? phaseName : `${phaseName} paused`;

  // The actual time spent in whichever phase just finished — shown frozen in
  // the Done state (so a fast-forwarded phase shows real elapsed, not the set
  // duration), instead of the next phase's countdown.
  const completedDuration =
    displayPhase === 'focus' ? lastFocusElapsed : lastBreakElapsed;

  // With auto-start breaks, focus → break ran as one continuous session, so the
  // Done screen summarises both halves: split green (focus) / blue (break),
  // each with its actual elapsed time.
  const splitDone = awaitingDone && settings.autoStartBreaks;
  const focusSeconds = lastFocusElapsed;
  const breakSeconds = lastBreakElapsed;

  const soundIsSilent = normalizeTimerSound(settings.timerSound) === 'none';
  const sceneMode = !locked ? 'setup' : displayPhase === 'focus' ? 'dive' : 'break';
  const elapsedMinutes = useCallback(() => {
    const live = useFrogodoroStore.getState();
    return live.phase === 'focus' && !live.awaitingDone ? liveElapsedSeconds(live) / 60 : live.settings.focusDuration;
  }, []);
  const nextBadge = useMemo(() => (track ? nextFocusBadge(track) : null), [track]);
  const focusedToday = Math.max(sessionStats.focusTime, task?.frogodoroSession?.focusTime ?? 0);
  const deepFocusFits = settings.focusDuration * 60 >= DEEP_FOCUS_MIN_SECONDS;

  // Focused seconds this session (same store-derived formula the home hero
  // uses, so every surface shows the same swarm/caught count). The phase pays
  // 1 fly per 15 focused minutes and spreads those catches evenly across its
  // own length — drives the live catch animation and the caught chip.
  // Number-returning selectors: the parent only re-renders when a count
  // actually changes, not on every tick.
  const fliesCaught = useFrogodoroStore(
    (s) => phaseCatchesOf(s, focusFlyDaily).caught,
  );
  // What this session can reach if it runs to the end — the visible goal.
  const fliesPotential = useFrogodoroStore(
    (s) => phaseCatchesOf(s, focusFlyDaily).potential,
  );
  const startGain = Math.max(0, fliesPotential - fliesCaught);

  const climbHome = () => {
    const live = useFrogodoroStore.getState();
    const settled = settledCatchesOf(live, focusFlyDaily);
    if (live.phase === 'focus') setClimb({ key: `${live.sessionId}-${Date.now()}`, flies: settled });
    return settled > phaseCatchesOf(live, focusFlyDaily).caught;
  };
  const landHome = useCallback(() => setClimb(null), []);

  // GlobalTimer's optimistic wallet bump only fires while a timer is active,
  // and this catch lands as the session ends — so re-read the balance the
  // settle already wrote instead.
  const refreshWalletAfterSettle = () => {
    markFlyEarn(120_000);
    mutateInventoryCaches();
    window.setTimeout(mutateInventoryCaches, 20_000);
  };

  const focusFlyCapReached = useFrogodoroStore((s) => {
    const sessionFocus = sessionFocusLiveSeconds(s);
    const dayTotal =
      priorDayFocusSeconds(focusFlyDaily, sessionFocus) +
      sessionFocus +
      (s.phase === 'focus' ? Math.max(0, s.timeLeft) : 0);
    return focusFliesEarnedForDay(dayTotal) >= FOCUS_FLY_DAILY_CAP;
  });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!open || !stage) return;
    const measure = () => {
      const box = stage.getBoundingClientRect();
      const card = cardRef.current;
      const controls = controlsRef.current;
      const split = window.matchMedia(SPLIT_QUERY).matches;
      setLayout((was) => {
        const top = card ? card.offsetTop + CARD_HEIGHT : was.top;
        const next = {
          top,
          bottom: controls ? box.height - controls.offsetTop : was.bottom,
          card: card ? box.height - card.offsetTop - 16 : was.card,
          split,
        };
        return (Object.keys(next) as Array<keyof typeof next>).every((key) => next[key] === was[key]) ? was : next;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    if (controlsRef.current) observer.observe(controlsRef.current);
    return () => observer.disconnect();
  }, [open, mounted, locked, climb, showPond]);

  if (!mounted) return null;

  const sheetPortal = createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
            onClick={() => {
              if (!locked) onOpenChange(false);
            }}
            style={{ zIndex: backdropHandoff ? 1060 : 999 }}
            className={`fixed inset-0 bg-black/80 ${
              backdropHandoff ? '' : 'sheet-backdrop-in'
            }`}
          />

          <div
            style={{ zIndex: backdropHandoff ? 1061 : 1000 }}
            className="fixed inset-0 flex justify-center pointer-events-none"
          >
            <motion.div
              variants={
                isDesktop
                  ? {
                      hidden: { opacity: 0, y: 12 },
                      visible: { opacity: 1, y: 0 },
                    }
                  : {
                      hidden: { y: '100%', opacity: 0 },
                      visible: { y: 0, opacity: 1 },
                    }
              }
              initial="hidden"
              animate="visible"
              exit="hidden"
              transition={
                isDesktop
                  ? { type: 'tween', ease: [0.25, 0.1, 0.25, 1], duration: 0.2 }
                  : { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.4 }
              }
              onAnimationComplete={(definition) => {
                if (definition === 'visible') markEntered();
              }}
              drag={!isDesktop && !locked ? 'y' : false}
              dragControls={dragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              dragMomentum={false}
              onDragEnd={(_e, { offset, velocity }) => {
                if (offset.y + velocity.y * 0.15 > 130 || velocity.y > 800) {
                  onOpenChange(false);
                }
              }}
              className="pointer-events-auto h-full w-full will-change-transform"
            >
              <div
                data-focus-card
                className="relative flex h-full flex-col overflow-hidden bg-popover"
              >
                {/* Drag handle – mobile only. Overlaid so the timer view's
                    scene reaches the rounded top edge (no white strip). */}
                {!isDesktop && !locked && (
                  <div
                    className="absolute inset-x-0 top-[env(safe-area-inset-top)] z-20 flex h-7 items-center justify-center touch-none cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => dragControls.start(e)}
                  >
                    <div
                      className={`h-1.5 w-12 rounded-full ${
                        showPond
                          ? 'bg-muted-foreground/30'
                          : 'bg-white/80 shadow-[0_1px_2px_rgba(15,23,42,0.25)]'
                      }`}
                    />
                  </div>
                )}

                {/* Help Sub-View */}
                <AnimatePresence mode="wait" initial={false}>
                  {showPond ? (
                    <motion.div
                      key="pond"
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 40 }}
                      transition={{ duration: 0.2 }}
                      className="mx-auto min-h-0 w-full max-w-[500px] flex-1 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-[calc(env(safe-area-inset-top)+2rem)]"
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <h3 className="text-lg font-black text-foreground">
                          Fly catches
                        </h3>
                        <button
                          onClick={() => setShowPond(false)}
                          aria-label="Close"
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-muted/60 text-muted-foreground transition-colors hover:bg-muted"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {(() => {
                        const days = pondData?.days ?? [];
                        const fliesOf = (focusTime: number) =>
                          focusFliesEarnedForDay(focusTime);
                        const todayRow = days.find((d) => d.date === pondData?.today);
                        const todayFlies = todayRow ? fliesOf(todayRow.focusTime) : 0;
                        const todayMinutes = todayRow
                          ? Math.round(todayRow.focusTime / 60)
                          : 0;
                        const weekFlies = days.reduce(
                          (sum, d) => sum + fliesOf(d.focusTime),
                          0,
                        );
                        const weekMinutes = Math.round(
                          days.reduce((sum, d) => sum + d.focusTime, 0) / 60,
                        );
                        const dayLetter = (date: string) =>
                          ['S', 'M', 'T', 'W', 'T', 'F', 'S'][
                            new Date(`${date}T00:00:00`).getDay()
                          ];

                        if (!pondData && pondError) {
                          return (
                            <div role="status" className="py-10 text-center text-sm font-semibold">
                              We couldn’t load this week’s catches.
                              <button type="button" onClick={() => void refreshPond()} className="mx-auto block min-h-11 px-4 font-bold text-primary">
                                Try again
                              </button>
                            </div>
                          );
                        }
                        if (days.length === 0) {
                          return (
                            <p className="py-10 text-center text-sm font-bold text-muted-foreground">
                              {pondData ? 'No focus sessions this week yet.' : 'Loading your week…'}
                            </p>
                          );
                        }

                        return (
                          <>
                            {/* Today is the number that can still change, so it
                                leads — a ring reads its distance to the cap at
                                a glance, which a row of dots never did. */}
                            <div className="flex items-center gap-4 rounded-2xl border border-border/50 bg-primary/5 p-4">
                              <CapRing
                                caught={todayFlies}
                                cap={FOCUS_FLY_DAILY_CAP}
                              />
                              <div className="min-w-0">
                                <p className="text-[15px] font-black text-foreground">
                                  {todayFlies >= FOCUS_FLY_DAILY_CAP
                                    ? 'Frog is full for today'
                                    : `${FOCUS_FLY_DAILY_CAP - todayFlies} more to catch today`}
                                </p>
                                <p className="text-[12px] font-semibold text-muted-foreground">
                                  {todayMinutes} min focused today
                                </p>
                              </div>
                            </div>

                            {/* The week as a chain of days: bar height is the
                                catch count, so a good run is a shape you see
                                rather than a number you have to read. */}
                            <p className="mb-2 mt-4 text-[12px] font-black uppercase tracking-wide text-muted-foreground">
                              This week
                            </p>
                            <div className="flex items-end justify-between gap-1.5">
                              {days.map((d) => {
                                const flies = fliesOf(d.focusTime);
                                const isToday = d.date === pondData?.today;
                                const pct = Math.round(
                                  (flies / FOCUS_FLY_DAILY_CAP) * 100,
                                );
                                return (
                                  <div
                                    key={d.date}
                                    className="flex flex-1 flex-col items-center gap-1.5"
                                    title={`${Math.round(d.focusTime / 60)} min focused`}
                                  >
                                    <span className="h-4 text-[11px] font-black tabular-nums text-muted-foreground">
                                      {flies || ''}
                                    </span>
                                    <div className="flex h-16 w-full items-end overflow-hidden rounded-lg bg-muted/60">
                                      <div
                                        className={`w-full rounded-lg transition-[height] duration-500 ${
                                          isToday ? 'bg-primary' : 'bg-primary/45'
                                        }`}
                                        style={{
                                          height: flies > 0 ? `${Math.max(12, pct)}%` : '0%',
                                        }}
                                      />
                                    </div>
                                    <span
                                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                                        isToday
                                          ? 'bg-primary text-primary-foreground'
                                          : 'text-muted-foreground/70'
                                      }`}
                                    >
                                      {dayLetter(d.date)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="mt-4 flex gap-2">
                              <div className="flex-1 rounded-2xl bg-primary/8 px-3 py-2.5 text-center dark:bg-primary/15">
                                <p className="text-lg font-black tabular-nums text-foreground">
                                  {weekFlies}
                                </p>
                                <p className="text-[12px] font-bold text-primary/70 dark:text-primary">
                                  Flies this week
                                </p>
                              </div>
                              <div className="flex-1 rounded-2xl bg-primary/8 px-3 py-2.5 text-center dark:bg-primary/15">
                                <p className="text-lg font-black tabular-nums text-foreground">
                                  {weekMinutes}m
                                </p>
                                <p className="text-[12px] font-bold text-primary/70 dark:text-primary">
                                  Focused
                                </p>
                              </div>
                            </div>

                            {/* The rules are reference, not the headline — they
                                never change, so they sit at the bottom. */}
                            <p className="mt-4 text-center text-[12px] leading-relaxed text-muted-foreground">
                              First fly after {FOCUS_FIRST_FLY_SECONDS / 60} focused
                              minutes, then 1 every {FOCUS_FLY_RATE_SECONDS / 60},
                              up to {FOCUS_FLY_DAILY_CAP} a day. Finish without
                              pausing in Deep focus for +{DEEP_FOCUS_BONUS_FLIES} fly a day.
                            </p>
                          </>
                        );
                      })()}

                      <button
                        onClick={() => setShowPond(false)}
                        className="mt-4 w-full rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-md shadow-primary/20 transition-[transform,box-shadow,background-color,color,opacity] active:scale-[0.98]"
                      >
                        Back to timer
                      </button>
                    </motion.div>
                  ) : (
                    /* Main Timer View */
                    <motion.div
                      key="timer"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="flex min-h-0 flex-1 flex-col"
                    >
                      <PresenceContext.Provider value={null}>
                      <div
                        ref={stageRef}
                        data-dive-stage
                        data-paused={(timerActive && !isRunning) || undefined}
                        className={`pond-panel relative isolate flex min-h-0 flex-1 flex-col ${styles.stage}`}
                      >
                        <div className="absolute inset-0 -z-10">
                          <SheetEnteredContext.Provider value={entered}>
                            <DiveScene
                              mode={sceneMode}
                              minutes={settings.focusDuration}
                              elapsed={elapsedMinutes}
                              indices={frogIndices}
                              water={waterLevel(track?.progress ?? 0)}
                              top={layout.top}
                              bottom={layout.bottom}
                              split={layout.split}
                              still={subjectsOpen || wrapUpOpen}
                              climb={climb}
                              nextBadge={nextBadge}
                              onMinutes={(minutes) => {
                                setCustomOpen(false);
                                changeFocusMinutes(minutes);
                              }}
                              onFineTune={toggleCustom}
                              onLanded={landHome}
                            />
                          </SheetEnteredContext.Provider>
                        </div>

                        {!locked && !climb && (
                          <button
                            type="button"
                            onClick={() => {
                              hapticTick();
                              setShowPond(true);
                            }}
                            aria-label="Fly catches this week"
                            className={`absolute left-[max(0.875rem,env(safe-area-inset-left))] top-[calc(env(safe-area-inset-top)+0.75rem)] z-30 flex h-11 items-center gap-1.5 rounded-full pl-2 pr-3.5 text-[15px] font-extrabold ${SCENE_BUTTON}`}
                          >
                            <FlyMark size={26} />
                            This week
                          </button>
                        )}

                        <div
                          className="absolute right-[max(0.875rem,env(safe-area-inset-right))] top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 flex items-center gap-2"
                        >
                          {canEnableNotifs && !timerActive && (
                            <button
                              type="button"
                              onClick={() => void handleEnableNotifs()}
                              aria-label="Enable timer alerts"
                              className={`relative flex size-11 items-center justify-center rounded-full ${SCENE_BUTTON}`}
                            >
                              <Bell size={20} strokeWidth={2.5} />
                              <span aria-hidden className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-amber-400 ring-2 ring-card" />
                            </button>
                          )}
                          <div className="relative">
                            <button
                              onClick={() => {
                                hapticTick();
                                setShowSounds((v) => !v);
                              }}
                              aria-label="Finish sound"
                              aria-expanded={showSounds}
                              className={`flex size-11 items-center justify-center rounded-full ${
                                showSounds
                                  ? 'bg-primary text-primary-foreground'
                                  : SCENE_BUTTON
                              }`}
                            >
                              {soundIsSilent ? (
                                <VolumeX size={20} strokeWidth={2.5} />
                              ) : (
                                <Volume2 size={20} strokeWidth={2.5} />
                              )}
                            </button>

                            {showSounds && (
                              <div
                                className="fixed inset-0 z-40"
                                onClick={() => setShowSounds(false)}
                              />
                            )}
                            <AnimatePresence>
                              {showSounds && (
                                  <motion.div
                                    key="sounds"
                                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -6, scale: 0.96 }}
                                    transition={{ duration: 0.16 }}
                                    className="absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-env(safe-area-inset-top)-5rem)] w-[224px] origin-top-right overflow-y-auto rounded-2xl bg-popover shadow-xl ring-1 ring-black/10"
                                  >
                                    <div className="flex items-baseline justify-between px-3.5 pb-1.5 pt-3">
                                      <p className="text-[13px] font-bold tracking-wide text-muted-foreground">
                                        Finish sound
                                      </p>
                                      <p className="text-[10px] text-muted-foreground/70">
                                        Tap to hear
                                      </p>
                                    </div>
                                    <div className="pb-2">
                                      {TIMER_SOUNDS.map(({ id, label }) => {
                                        const isSelected =
                                          normalizeTimerSound(settings.timerSound) === id;
                                        const isPreviewing = previewingId === id;
                                        return (
                                          <button
                                            key={id}
                                            type="button"
                                            onClick={() => handleSoundSelect(id)}
                                            aria-pressed={isSelected}
                                            className={`flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition-colors ${
                                              isSelected
                                                ? 'font-bold text-primary'
                                                : 'font-medium text-foreground hover:bg-muted/50'
                                            }`}
                                          >
                                            <span className="truncate">{label}</span>
                                            {isPreviewing ? (
                                              <Volume2 className="h-4 w-4 shrink-0 animate-pulse text-primary" />
                                            ) : isSelected ? (
                                              <Check className="h-4 w-4 shrink-0" />
                                            ) : null}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                          {!locked && (
                            <button
                              onClick={() => onOpenChange(false)}
                              aria-label="Close"
                              className={`flex size-11 items-center justify-center rounded-full ${SCENE_BUTTON}`}
                            >
                              <X size={20} strokeWidth={2.75} />
                            </button>
                          )}
                        </div>
                        {notifHint && (
                          <p role="status" className="absolute inset-x-6 top-[calc(env(safe-area-inset-top)+4rem)] z-[70] mx-auto max-w-[320px] rounded-2xl bg-card px-4 py-3 text-center text-[14px] font-bold text-foreground shadow-lg">
                            {notifHint}
                          </p>
                        )}

                        <AnimatePresence initial={false}>
                          {!locked && !climb && (
                            <motion.div
                              key="setup"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0, transition: { duration: 0.18 } }}
                              className="pointer-events-none absolute inset-0"
                              inert={showSounds}
                            >
                              <AnimatePresence>
                                {subjectsOpen && (
                                  <motion.div
                                    key="shade"
                                    aria-hidden
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    onClick={() => setSubjectsOpen(false)}
                                    className="pointer-events-auto absolute inset-0 z-[55] bg-[#0d2c22]/45"
                                  />
                                )}
                              </AnimatePresence>
                              <div ref={cardRef} className={`pointer-events-auto z-[60] ${styles.card}`}>
                                <FocusSubjectCard
                                  open={subjectsOpen}
                                  openHeight={layout.card}
                                  title={subjectChipLabel}
                                  note={focusedToday >= 60 ? `${Math.floor(focusedToday / 60)} min today` : undefined}
                                  minutes={settings.focusDuration}
                                  currentSubjectId={task?.id}
                                  onOpenChange={(next) => {
                                    if (next && !onSubjectChange) {
                                      onOpenChange(false);
                                      window.setTimeout(() => useFrogodoroUiStore.getState().openFocusLauncher(), 180);
                                      return;
                                    }
                                    setCustomOpen(false);
                                    setSubjectsOpen(next);
                                  }}
                                  onPick={(picked) => onSubjectChange?.(picked)}
                                />
                              </div>

                              <div ref={controlsRef} className={`pointer-events-auto ${styles.controls}`} inert={subjectsOpen}>
                                {customOpen && (
                                  <div className={styles.fine}>
                                    <DurationWheel
                                      minutes={settings.focusDuration}
                                      onChange={changeFocusMinutes}
                                      onDone={toggleCustom}
                                    />
                                  </div>
                                )}
                                <DeepFocusSwitch
                                  enabled={deepFocus}
                                  eligible={deepFocusFits}
                                  bonusEarned={bonusEarned}
                                  onToggle={() => {
                                    hapticTick();
                                    setDeepFocus(!deepFocus);
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => void runGuarded(toggleTimer)}
                                  disabled={actionBusy}
                                  data-hint="focus-start"
                                  aria-label={`Dive for ${Math.round(settings.focusDuration)} minutes${startGain > 0 ? `, ${startGain} ${startGain === 1 ? 'fly' : 'flies'} to catch` : ''}`}
                                  className={`${CTA_BASE} ${CTA_FOCUS} !h-[62px] !text-[21px]`}
                                >
                                  Dive
                                  {startGain > 0 && (
                                    <span aria-hidden className="ml-1 flex h-9 items-center rounded-full bg-white pl-1.5 pr-3 text-[16px] font-black text-[#14432f]">
                                      <FlyMark size={26} />+{startGain}
                                    </span>
                                  )}
                                </button>
                                {startGain === 0 && focusFlyCapReached && (
                                  <p className={styles.capNote}>All of today’s flies are caught. Your minutes still count.</p>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {locked && (
                          <div className={styles.hud}>
                            <div className={styles.readout}>
                              <p dir="auto" className="line-clamp-2 text-[18px] font-bold leading-snug [overflow-wrap:anywhere]">
                                {isRunning && phase === 'focus' && !awaitingDone ? subjectChipLabel : activeLabel}
                              </p>
                              {splitDone ? (
                                <div className="mt-2 flex justify-center gap-8 text-[17px] font-bold">
                                  <span>Focus<span className="block text-[34px] font-black leading-tight tabular-nums">{formatTime(focusSeconds)}</span></span>
                                  <span>Break<span className="block text-[34px] font-black leading-tight tabular-nums">{formatTime(breakSeconds)}</span></span>
                                </div>
                              ) : (
                                <CountdownText frozen={awaitingDone ? completedDuration : null} />
                              )}
                              {timerActive && !awaitingDone && pledgeLive && !bonusEarned && (
                                <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[15px] font-bold">
                                  <Zap className="size-4 fill-current" aria-hidden />
                                  Deep focus, +{DEEP_FOCUS_BONUS_FLIES} fly
                                </p>
                              )}
                            </div>
                            {awaitingDone ? (
                              <div className={styles.controls}>
                                <button
                                  type="button"
                                  onClick={() => void runGuarded(handleDone)}
                                  disabled={actionBusy || wrapUpHandoff}
                                  className={`${CTA_BASE} ${displayPhase === 'focus' ? CTA_FOCUS : CTA_BREAK} ${wrapUpHandoff ? 'invisible' : ''}`}
                                >
                                  <Check className="size-5" strokeWidth={3} />
                                  Done
                                </button>
                              </div>
                            ) : (
                              <div className={styles.keys}>
                                <button type="button" onClick={handleStopTimer} disabled={actionBusy} aria-label="End session" className={styles.key}>
                                  <span><Square size={16} fill="currentColor" strokeWidth={0} /></span>
                                  End
                                </button>
                                <button type="button" onClick={() => void runGuarded(toggleTimer)} disabled={actionBusy} aria-label={isRunning ? 'Pause' : 'Resume'} className={`${styles.key} ${styles.main}`}>
                                  <span>{isRunning ? <Pause size={26} fill="currentColor" strokeWidth={0} /> : <Play size={26} fill="currentColor" strokeWidth={0} className="ml-1" />}</span>
                                  {isRunning ? 'Pause' : 'Resume'}
                                </button>
                                <button type="button" onClick={() => void runGuarded(handleManualSkip)} disabled={actionBusy} aria-label={phase === 'focus' ? 'Finish now' : 'Skip break'} className={styles.key}>
                                  <span>{phase === 'focus' ? <Check size={20} strokeWidth={3.5} /> : <SkipForward size={17} fill="currentColor" />}</span>
                                  {phase === 'focus' ? 'Finish' : 'Skip'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      </PresenceContext.Provider>

                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Gentle early-stop confirm — the frog would rather you keep
                    going, but ending still keeps every earned minute. */}
                {createPortal(
                <AnimatePresence>
                  {confirmStop && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/65 p-6"
                    >
                      <motion.div
                        initial={{ scale: 0.94, y: 8 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.94, y: 8 }}
                        className="relative w-full max-w-[300px] rounded-3xl bg-popover p-5 text-center shadow-2xl"
                      >
                        <div className="mx-auto -mt-1 flex justify-center">
                          <FrogSnapshot
                            indices={{ ...frogIndices, mood: 1 }}
                            width={72}
                            height={76}
                            visualOffsetY={4}
                          />
                        </div>
                        <p className="mt-1 text-base font-black text-foreground">
                          End focus early?
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {`Your ${focusedMinutes} focused ${
                            focusedMinutes === 1 ? 'minute' : 'minutes'
                          } still count — but you're on a roll.`}
                          {pledgeLive && (
                            <span className="mt-1 flex items-center justify-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                              <Zap className="h-3.5 w-3.5 fill-current" />
                              {bonusEarned ? 'Deep focus will end' : `You’ll lose the +${DEEP_FOCUS_BONUS_FLIES} deep focus fly`}
                            </span>
                          )}
                        </p>
                        <button
                          onClick={() => setConfirmStop(false)}
                          className="mt-4 w-full rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-md shadow-primary/20 transition-[transform,box-shadow,background-color,color,opacity] active:scale-[0.98]"
                        >
                          Keep going
                        </button>
                        <button
                          onClick={() => void runGuarded(performStop)}
                          disabled={actionBusy}
                          className="mt-2 w-full rounded-2xl py-2.5 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted/40"
                        >
                          End session
                        </button>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>,
                  document.body,
                )}

                {/* Deep-focus pause warning — pausing forfeits the +1 fly */}
                {createPortal(
                <AnimatePresence>
                  {confirmPause && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/65 p-6"
                    >
                      <motion.div
                        initial={{ scale: 0.94, y: 8 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.94, y: 8 }}
                        className="relative w-full max-w-[300px] rounded-3xl bg-popover p-5 text-center shadow-2xl"
                      >
                        <div className="mx-auto -mt-1 flex justify-center">
                          <FrogSnapshot
                            indices={{ ...frogIndices, mood: 1 }}
                            width={72}
                            height={76}
                            visualOffsetY={4}
                          />
                        </div>
                        <p className="mt-1 text-base font-black text-foreground">
                          Break deep focus?
                        </p>
                        <p className="mt-1 flex items-center justify-center gap-1 text-sm font-bold text-amber-600 dark:text-amber-400">
                          <Zap className="h-3.5 w-3.5 fill-current" />
                          {bonusEarned ? 'Pausing ends deep focus' : `Pausing loses the +${DEEP_FOCUS_BONUS_FLIES} bonus fly`}
                        </p>
                        <button
                          onClick={() => setConfirmPause(false)}
                          className="mt-4 w-full rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-md shadow-primary/20 transition-[transform,box-shadow,background-color,color,opacity] active:scale-[0.98]"
                        >
                          Keep going
                        </button>
                        <button
                          onClick={() => {
                            setConfirmPause(false);
                            pauseTimer();
                          }}
                          className="mt-2 w-full rounded-2xl py-2.5 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted/40"
                        >
                          Pause anyway
                        </button>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>,
                  document.body,
                )}

                {/* Another task's timer is mid-session — starting here would
                    end it, so confirm before switching. */}
                {createPortal(
                <AnimatePresence>
                  {confirmTaskSwitch && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/65 p-6"
                    >
                      <motion.div
                        initial={{ scale: 0.94, y: 8 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.94, y: 8 }}
                        className="relative w-full max-w-[300px] rounded-3xl bg-popover p-5 text-center shadow-2xl"
                      >
                        <div className="mx-auto -mt-1 flex justify-center">
                          <FrogSnapshot
                            indices={{ ...frogIndices, mood: 1 }}
                            width={72}
                            height={76}
                            visualOffsetY={4}
                          />
                        </div>
                        <p className="mt-1 text-base font-black text-foreground">
                          Timer already running
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {selectedTaskName
                            ? `Your frog is mid-session on "${selectedTaskName}".`
                            : 'Your frog is mid-session on another task.'}{' '}
                          Switching starts fresh here — the focused minutes so
                          far stay saved.
                        </p>
                        <button
                          onClick={() => {
                            setConfirmTaskSwitch(false);
                            onOpenChange(false);
                          }}
                          className="mt-4 w-full rounded-2xl bg-primary py-3 text-sm font-black text-primary-foreground shadow-md shadow-primary/20 transition-[transform,box-shadow,background-color,color,opacity] active:scale-[0.98]"
                        >
                          Keep current timer
                        </button>
                        <button
                          onClick={() => void runGuarded(performTaskSwitch)}
                          disabled={actionBusy}
                          className="mt-2 w-full rounded-2xl py-2.5 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted/40"
                        >
                          Switch to this task
                        </button>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>,
                  document.body,
                )}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );

  return sheetPortal;
}
