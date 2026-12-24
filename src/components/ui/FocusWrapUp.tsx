'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useSWR, { mutate as mutateCache } from 'swr';
import { format } from 'date-fns';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronsUpDown, Coffee, Plus, Waves, X, Zap } from 'lucide-react';
import { AchievementBadge, badgeGrade } from '@/components/quests/AchievementBadge';
import { DiveScene, type Climb } from '@/components/ui/focus/DiveScene';
import { badgeEarnedIn, focusTrackKey, nextFocusBadge, pickFocusTrack, useFocusTrack } from '@/components/ui/focus/useFocusTrack';
import { waterLevel } from '@/components/ui/focus/water';
import { FlyPad } from '@/components/ui/FlyPad';
import { FlyIcon } from '@/components/ui/FlyAmount';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { mutateInventoryCaches, useInventory } from '@/hooks/useInventory';
import { markFlyEarn } from '@/lib/flyEarn';
import { MILESTONE_METRICS } from '@/lib/quests/milestones';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { hapticSelect, hapticSuccess, hapticTick } from '@/lib/haptics';
import { playTaskDone } from '@/lib/catchSounds';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { BREAK_PRESETS, FOCUS_PRESETS, useFrogodoroStore } from '@/lib/frogodoroStore';
import { fliesCaughtFor, priorDayFocusSeconds } from '@/lib/focusFlies';
import { subjectHeadline, type FocusSubjectKind } from '@/lib/focusSubject';
import { cn } from '@/lib/utils';

export type PendingReview = {
  id: string;
  date: string;
  subjectKind: FocusSubjectKind;
  subjectId: string;
  subjectLabel: string;
  subjectTags: string[];
  focusSeconds: number;
  breakSeconds: number;
};

export type ReviewOutcome =
  | { kind: 'break'; seconds: number }
  | { kind: 'focus'; seconds: number }
  | { kind: 'done' };

export type WrapUpOrigin = { top: number; right: number; bottom: number; left: number };

export type WrapUpScene = {
  later: boolean;
  origin: WrapUpOrigin | null;
  sessionFocusSeconds: number | null;
  bonusFly: boolean;
  nextLocked: boolean;
};

type ReviewTask = { id: string; text: string; completed: boolean; tags?: string[] };

const Z_INDEX = 10060;
const SPLIT_QUERY = '(min-width: 560px) and (max-height: 560px)';
const SETTLE_WAIT_MS = 1500;
const CLOSE_SHIELD_MS = 450;
const OTHERS_SHOWN = 4;
const SOFT_EASE = [0.22, 1, 0.36, 1] as const;

function focusAmount(seconds: number) {
  if (seconds < 60) {
    const value = Math.max(1, Math.round(seconds));
    return { value, unit: 'sec', spoken: value === 1 ? 'second' : 'seconds' };
  }
  const value = Math.round(seconds / 60);
  return { value, unit: 'min', spoken: value === 1 ? 'minute' : 'minutes' };
}

function nextPreset(presets: number[], current: number) {
  return presets.find((preset) => preset > current) ?? presets[0];
}

const BURST_COLORS = ['bg-white', 'bg-amber-300', 'bg-white', 'bg-sky-200'];

function Burst({ count = 10, radius = 96, delay = 0.55, size = 8 }) {
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-[72%] h-0 w-0">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const reach = radius * (0.75 + ((i * 37) % 10) / 40);
        return (
          <motion.span
            key={i}
            className={cn('absolute rounded-full', BURST_COLORS[i % BURST_COLORS.length])}
            style={{ width: size, height: size, left: -size / 2, top: -size / 2 }}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
            animate={{
              x: Math.cos(angle) * reach,
              y: Math.sin(angle) * reach * 0.8,
              scale: [0.4, 1, 0.3],
              opacity: [0, 1, 0],
            }}
            transition={{ delay, duration: 0.85, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

function TaskCheckRow({
  task,
  done,
  big = false,
  onToggle,
}: {
  task: ReviewTask;
  done: boolean;
  big?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={done}
      className={cn(
        'relative flex w-full items-center gap-3 rounded-[20px] border-2 pl-4 pr-3 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 active:translate-y-[2px] active:shadow-none',
        big ? 'min-h-[64px] py-3' : 'min-h-[54px] py-2',
        done
          ? 'border-primary/45 bg-primary/10 shadow-[0_3px_0_0_hsl(var(--primary)/0.25)]'
          : 'border-border bg-card shadow-[0_3px_0_0_hsl(var(--border))] hover:bg-muted/40',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="relative inline-block max-w-full align-middle">
          <span
            className={cn(
              'block truncate transition-colors duration-200',
              big ? 'text-[17px] font-black' : 'text-[15px] font-bold',
              done ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            {task.text}
          </span>
          <motion.span
            aria-hidden
            className="absolute left-0 top-1/2 h-[2px] w-full rounded-full bg-muted-foreground/70"
            style={{ originX: 0 }}
            initial={false}
            animate={{ scaleX: done ? 1 : 0 }}
            transition={{ duration: 0.28, ease: SOFT_EASE }}
          />
        </span>
      </span>
      <span className="relative grid shrink-0 place-items-center">
        <FlyPad done={done} size={big ? 50 : 43} paused />
        {done && <Burst count={6} radius={big ? 26 : 22} delay={0} size={5} />}
      </span>
    </button>
  );
}

function NextButton({
  tone,
  primary,
  icon,
  label,
  minutes,
  onCycle,
  onStart,
}: {
  tone: 'break' | 'focus';
  primary: boolean;
  icon: React.ReactNode;
  label: string;
  minutes: number;
  onCycle: () => void;
  onStart: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  const surface =
    tone === 'break'
      ? primary
        ? 'bg-sky-500 text-white shadow-[0_5px_0_0_#0369a1] dark:bg-sky-300 dark:text-sky-950 dark:shadow-[0_5px_0_0_#075985]'
        : 'bg-sky-500/10 text-sky-700 shadow-[0_3px_0_0_rgba(2,132,199,0.22)] dark:bg-sky-400/15 dark:text-sky-300'
      : primary
        ? 'bg-primary text-primary-foreground shadow-[0_5px_0_0_#2c511a]'
        : 'bg-primary/10 text-primary shadow-[0_3px_0_0_hsl(var(--primary)/0.25)] dark:bg-primary/15';
  const release = () => setPressed(false);
  return (
    <div
      className={cn(
        'flex w-full items-center rounded-2xl transition-[transform,box-shadow] duration-100',
        primary ? 'h-[58px]' : 'h-[52px]',
        surface,
        pressed && (primary ? 'translate-y-[5px] !shadow-none' : 'translate-y-[3px] !shadow-none'),
      )}
    >
      <button
        type="button"
        onClick={onStart}
        onPointerDown={() => setPressed(true)}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-l-2xl pl-4 text-left text-[17px] font-black tracking-[-0.01em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-current"
      >
        {icon}
        <span className="truncate">{label}</span>
      </button>
      <button
        type="button"
        onClick={onCycle}
        aria-label={`${label} length: ${minutes} minutes. Tap to change.`}
        className={cn(
          'mr-2 flex h-10 shrink-0 items-center gap-1 rounded-xl pl-3 pr-2 text-[15px] font-black tabular-nums transition-[background-color,transform] active:scale-95',
          primary ? 'bg-white/20 hover:bg-white/30' : 'bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15',
        )}
      >
        <span className="relative inline-flex h-5 min-w-[1.3em] justify-end overflow-hidden leading-5">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={minutes}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 34 }}
            >
              {minutes}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="text-[13px] opacity-80 dark:opacity-100">min</span>
        <ChevronsUpDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
      </button>
    </div>
  );
}

export function FocusWrapUp({
  open,
  review,
  scene,
  onAcknowledge,
  onOutcome,
}: Readonly<{
  open: boolean;
  review: PendingReview | null;
  scene: WrapUpScene | null;
  onAcknowledge: () => void;
  onOutcome: (outcome: ReviewOutcome) => void;
}>) {
  const reduceMotion = !!useReducedMotion();
  const split = useMediaQuery(SPLIT_QUERY);
  const [mounted, setMounted] = useState(false);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [finishedIds, setFinishedIds] = useState<Set<string>>(new Set());
  const [othersOpen, setOthersOpen] = useState(false);
  const [showAllOthers, setShowAllOthers] = useState(false);
  const [cheer, setCheer] = useState(0);
  const [climb, setClimb] = useState<Climb | null>(null);
  const [landed, setLanded] = useState(false);
  const [cardHeight, setCardHeight] = useState(330);
  const [collecting, setCollecting] = useState(false);
  const [collected, setCollected] = useState<{ level: number; flies: number } | null>(null);
  const [shielded, setShielded] = useState(false);
  const finishedRef = useRef(false);
  const acknowledgedRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const shieldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visible = open && !!review && !!scene;

  useEffect(() => setMounted(true), []);
  useEffect(
    () => () => {
      if (shieldTimerRef.current) clearTimeout(shieldTimerRef.current);
    },
    [],
  );

  useRegisterOpenSheet(visible);
  const { indices: frogIndices } = useWardrobeIndices(visible);
  const { track } = useFocusTrack(visible);

  useEffect(() => {
    if (!visible || !review || !scene) return;
    finishedRef.current = false;
    acknowledgedRef.current = false;
    setFinishedIds(new Set());
    setOthersOpen(false);
    setShowAllOthers(false);
    setClimb(null);
    setLanded(false);
    setCollected(null);
    const settings = useFrogodoroStore.getState().settings;
    setBreakMinutes(Math.max(1, Math.round(settings.breakDuration)) || 5);
    setFocusMinutes(Math.max(1, Math.round(settings.focusDuration)) || 25);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, review?.id]);

  useEffect(() => {
    if (!visible) return;
    document.body.style.overflow = 'hidden';
    const t = window.setTimeout(() => dialogRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = '';
    };
  }, [visible]);

  const timezone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    [],
  );
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data: taskData } = useSWR<{ tasks?: ReviewTask[] }>(
    visible ? `/api/tasks?date=${today}&timezone=${encodeURIComponent(timezone)}` : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const sessionFocusSeconds = scene?.sessionFocusSeconds ?? null;
  const { data: inventory } = useInventory(visible && sessionFocusSeconds !== null, true);

  const fliesCaught = useMemo(() => {
    if (sessionFocusSeconds === null || !inventory) return 0;
    return fliesCaughtFor(
      sessionFocusSeconds,
      priorDayFocusSeconds(inventory.wardrobe?.focusFlyDaily, sessionFocusSeconds),
    );
  }, [inventory, sessionFocusSeconds]);

  const sessionMinutes = (review?.focusSeconds ?? 0) / 60;
  const play = !!scene && !scene.later && scene.origin !== null && !reduceMotion;
  const [fresh, setFresh] = useState<{ id: string; badge: number | null } | null>(null);
  useEffect(() => {
    if (!visible || !review) return;
    let stale = false;
    const load = async () => {
      try {
        const res = await fetch(focusTrackKey());
        const data = await res.json();
        if (stale || !res.ok) return null;
        const row = pickFocusTrack(data?.achievements);
        void mutateCache(focusTrackKey(), data, { revalidate: false });
        return row ? badgeEarnedIn(row, review.focusSeconds / 60)?.level ?? null : null;
      } catch {
        return null;
      }
    };
    void load().then((badge) => {
      if (!stale) setFresh({ id: review.id, badge });
    });
    return () => {
      stale = true;
    };
  }, [visible, review]);

  const settledRef = useRef({ flies: 0, badge: null as number | null });
  settledRef.current = { flies: fliesCaught, badge: fresh?.id === review?.id ? fresh?.badge ?? null : null };
  const settledReady = visible && (!play || (!!inventory && fresh?.id === review?.id));
  useEffect(() => {
    if (!visible || !review || climb) return;
    const go = () => setClimb({ key: review.id, ...settledRef.current, instant: !play });
    const t = window.setTimeout(go, settledReady ? (play ? 500 : 0) : SETTLE_WAIT_MS);
    return () => window.clearTimeout(t);
  }, [visible, review, climb, settledReady, play]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => setCardHeight(card.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, [visible, mounted]);

  const collect = async () => {
    if (!track || collecting) return;
    setCollecting(true);
    hapticSelect();
    try {
      const res = await fetch('/api/quests/milestones/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackId: track.trackId, timezone }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      hapticSuccess();
      setCollected({ level: track.claimedLevel + track.readyLevels, flies: payload.rewardSummary?.fliesGranted ?? 0 });
      setCheer((n) => n + 1);
      markFlyEarn();
      mutateInventoryCaches();
      void mutateCache((key) => typeof key === 'string' && key.startsWith('/api/quests'));
    } catch {
      void mutateCache(focusTrackKey());
    } finally {
      setCollecting(false);
    }
  };

  const { subjectTask, others } = useMemo(() => {
    if (!review) return { subjectTask: null, others: [] as ReviewTask[] };
    const pending = (taskData?.tasks ?? []).filter(
      (t) => !t.completed || finishedIds.has(t.id),
    );
    const subject =
      review.subjectKind === 'task'
        ? pending.find((t) => t.id === review.subjectId) ?? null
        : null;
    const tags = review.subjectTags.length > 0 ? review.subjectTags : subject?.tags ?? [];
    const related = (t: ReviewTask) => (tags.some((tag) => t.tags?.includes(tag)) ? 0 : 1);
    const rest = pending
      .filter((t) => t.id !== subject?.id)
      .sort((a, b) => related(a) - related(b));
    return { subjectTask: subject, others: rest };
  }, [taskData?.tasks, review, finishedIds]);

  const breakFirst = (review?.breakSeconds ?? 0) <= 0;
  const raiseShield = () => {
    if (shieldTimerRef.current) clearTimeout(shieldTimerRef.current);
    setShielded(true);
    shieldTimerRef.current = setTimeout(() => {
      shieldTimerRef.current = null;
      setShielded(false);
    }, CLOSE_SHIELD_MS);
  };

  const acknowledge = useCallback(() => {
    if (acknowledgedRef.current) return;
    acknowledgedRef.current = true;
    onAcknowledge();
  }, [onAcknowledge]);

  const toggleFinished = (task: ReviewTask, isSubject: boolean) => {
    const nowDone = !finishedIds.has(task.id);
    const next = new Set(finishedIds);
    if (nowDone) next.add(task.id);
    else next.delete(task.id);
    setFinishedIds(next);
    if (nowDone) {
      hapticSuccess();
      playTaskDone();
      setCheer((n) => n + 1);
    } else {
      hapticTick();
    }
  };

  const completeFinishedTasks = useCallback(
    async (taskIds: string[]) => {
      if (taskIds.length === 0) return;
      for (const taskId of taskIds) {
        try {
          await fetch('/api/tasks', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ taskId, date: today, completed: true, timezone }),
          });
        } catch {}
      }
      void mutateCache(
        (key) => typeof key === 'string' && key.startsWith('/api/tasks'),
      );
    },
    [today, timezone],
  );

  const settleReview = useCallback(
    async (taskIds: string[]) => {
      if (!review) return;
      try {
        await fetch('/api/frogodoro/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: review.id, taskIds }),
        });
      } catch {}
    },
    [review],
  );

  const finish = (outcome: ReviewOutcome) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    acknowledge();
    hapticSelect();
    raiseShield();
    const taskIds = Array.from(finishedIds);
    void completeFinishedTasks(taskIds);
    void settleReview(taskIds);
    onOutcome(outcome);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finishRef.current({ kind: 'done' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!mounted) return null;

  const content = (() => {
    if (!review || !scene) return null;
    const amount = focusAmount(review.focusSeconds);
    const headline = subjectHeadline(review.subjectKind, review.subjectLabel);
    const subtitle = review.subjectKind === 'open' ? 'Time well spent' : `on ${headline}`;
    const checkedOthers = others.filter((t) => finishedIds.has(t.id)).length;
    const visibleOthers = showAllOthers ? others : others.slice(0, OTHERS_SHOWN);
    const hiddenOthers = others.length - visibleOthers.length;
    const tasksLoading = !taskData;
    const showFly = fliesCaught > 0;
    const ready = collected?.level ?? (track && track.readyLevels > 0 ? track.claimedLevel + track.readyLevels : 0);
    const next = track ? nextFocusBadge(track) : null;
    const shownLevel = ready || next?.level || 0;
    const previous = next ? Math.max(0, next.target - next.minutes) : 0;
    const pill = 'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[14px] font-black';

    const breakButton = (
      <NextButton
        tone="break"
        primary={breakFirst}
        icon={<Coffee className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />}
        label="Take a break"
        minutes={breakMinutes}
        onCycle={() => {
          hapticTick();
          setBreakMinutes((m) => nextPreset(BREAK_PRESETS, m));
        }}
        onStart={() => finish({ kind: 'break', seconds: breakMinutes * 60 })}
      />
    );
    const focusButton = (
      <NextButton
        tone="focus"
        primary={!breakFirst}
        icon={<Waves className="h-5 w-5 shrink-0" strokeWidth={2.75} aria-hidden="true" />}
        label="Dive again"
        minutes={focusMinutes}
        onCycle={() => {
          hapticTick();
          setFocusMinutes((m) => nextPreset(FOCUS_PRESETS, m));
        }}
        onStart={() => finish({ kind: 'focus', seconds: focusMinutes * 60 })}
      />
    );

    const othersList = (
      <div className="flex flex-col gap-2 pb-1">
        {visibleOthers.map((task) => (
          <TaskCheckRow
            key={task.id}
            task={task}
            done={finishedIds.has(task.id)}
            onToggle={() => toggleFinished(task, false)}
          />
        ))}
        {hiddenOthers > 0 && (
          <button
            type="button"
            onClick={() => {
              hapticTick();
              setShowAllOthers(true);
            }}
            className="h-10 rounded-xl text-[13px] font-black text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            Show {hiddenOthers} more
          </button>
        )}
      </div>
    );

    const summary = (
      <div className="mb-4 flex items-center gap-4">
        {shownLevel > 0 && (
          <span className="relative shrink-0">
            <AchievementBadge metric="focus_minutes" level={shownLevel} className={cn('size-[84px]', !ready && 'opacity-55 grayscale-[.55]')} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 id="focus-wrapup-title" className="text-[23px] font-black leading-tight">
            {ready ? `${badgeGrade(ready).name} badge` : `${amount.value} ${amount.spoken}`}
          </h2>
          <p dir="auto" className="truncate text-start text-[15px] font-bold text-muted-foreground">
            {ready ? `${amount.value} ${amount.spoken} ${review.subjectKind === 'open' ? 'of focus' : subtitle}` : subtitle}
          </p>
          {ready ? (
            collected ? (
              <p role="status" className="mt-2 flex items-center gap-1.5 text-[15px] font-black text-primary">
                <Check className="size-4" strokeWidth={4} aria-hidden /> Collected{collected.flies > 0 ? `, +${collected.flies} ${collected.flies === 1 ? 'fly' : 'flies'}` : ''}
              </p>
            ) : (
              <button type="button" onClick={() => void collect()} disabled={collecting}
                className="mt-2 min-h-11 rounded-2xl bg-amber-300 px-4 text-[15px] font-black text-amber-950 shadow-[0_3px_0_#b97f16] transition-transform active:translate-y-[3px] active:shadow-none disabled:opacity-60">
                {track && track.readyLevels > 1 ? `Collect ${track.readyLevels} badges` : 'Collect badge'}
              </button>
            )
          ) : next && (
            <>
              <span aria-hidden className="mt-2 block h-2.5 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(4, (previous / next.target) * 100))}%` }} />
              </span>
              <p className="mt-1 text-[14px] font-extrabold text-primary">{MILESTONE_METRICS.focus_minutes.label(next.minutes).replace('Focus for ', '')} to the next badge</p>
            </>
          )}
          {(fliesCaught > 0 || scene.bonusFly) && (
            <p className="mt-2 flex flex-wrap gap-1.5">
              {fliesCaught > 0 && <span className={cn(pill, 'bg-primary/15')}><FlyIcon textPx={14} />+{fliesCaught} {fliesCaught === 1 ? 'fly' : 'flies'}</span>}
              {scene.bonusFly && <span className={cn(pill, 'bg-amber-300 text-amber-950')}><Zap className="size-3.5 fill-current" aria-hidden />+1 deep focus</span>}
            </p>
          )}
        </div>
      </div>
    );

    const panelBody = (
      <>
        {(tasksLoading || subjectTask || others.length > 0) && (
          <section aria-labelledby="focus-wrapup-tasks" className="mb-4">
            <h3
              id="focus-wrapup-tasks"
              className="mb-2 px-0.5 text-[16px] font-black text-foreground"
            >
              {subjectTask || (tasksLoading && review.subjectKind === 'task')
                ? 'Did you finish?'
                : 'Did you finish anything?'}
            </h3>

            {tasksLoading ? (
              <div className="h-16 animate-pulse rounded-[20px] bg-muted" />
            ) : subjectTask ? (
              <>
                <TaskCheckRow
                  task={subjectTask}
                  done={finishedIds.has(subjectTask.id)}
                  big
                  onToggle={() => toggleFinished(subjectTask, true)}
                />
                {others.length > 0 && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTick();
                        setOthersOpen((v) => !v);
                      }}
                      aria-expanded={othersOpen}
                      className="flex h-11 w-full items-center gap-2.5 rounded-2xl px-1 text-[14px] font-black text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <motion.span
                        animate={{ rotate: othersOpen ? 45 : 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                        className="grid h-7 w-7 place-items-center rounded-full bg-muted"
                      >
                        <Plus className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                      </motion.span>
                      {!othersOpen && checkedOthers > 0
                        ? `${checkedOthers} more done`
                        : 'Finished something else?'}
                    </button>
                    <AnimatePresence initial={false}>
                      {othersOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.26, ease: SOFT_EASE }}
                          className="overflow-hidden"
                        >
                          <div className="pt-1">{othersList}</div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </>
            ) : (
              othersList
            )}
          </section>
        )}

        <div className="flex flex-col gap-3">
          {scene.nextLocked ? (
            <button
              type="button"
              onClick={() => finish({ kind: 'done' })}
              className="flex h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[17px] font-black text-primary-foreground shadow-[0_5px_0_0_#2c511a] transition-[transform,box-shadow] duration-100 active:translate-y-[5px] active:shadow-none"
            >
              <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
              Done
            </button>
          ) : (
            <>
              {breakFirst ? (
                <>
                  {breakButton}
                  {focusButton}
                </>
              ) : (
                <>
                  {focusButton}
                  {breakButton}
                </>
              )}
              <button
                type="button"
                onClick={() => finish({ kind: 'done' })}
                className={cn(
                  'w-full rounded-2xl text-[15px] font-black text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground',
                  'h-11',
                )}
              >
                I&apos;m done for now
              </button>
            </>
          )}
        </div>
      </>
    );

    return (
      <>
        <div className="absolute inset-0" onPointerDown={() => climb && !landed && setClimb({ ...climb, instant: true })}>
          <DiveScene
            mode={climb ? 'break' : 'dive'}
            minutes={Math.max(0.1, sessionMinutes)}
            elapsed={() => sessionMinutes}
            indices={frogIndices}
            water={waterLevel(track?.progress ?? 0)}
            top={0}
            bottom={split ? 24 : cardHeight + 24}
            split={split}
            climb={climb}
            cheer={cheer}
            onLanded={() => setLanded(true)}
          />
        </div>
        <motion.div
          ref={cardRef}
          initial={false}
          animate={landed ? { y: 0, opacity: 1 } : { y: reduceMotion ? 0 : cardHeight + 60, opacity: reduceMotion ? 0 : 1 }}
          transition={reduceMotion ? { duration: 0.2 } : { type: 'spring', stiffness: 300, damping: 30 }}
          inert={!landed}
          className={cn(
            'absolute flex flex-col overflow-y-auto overscroll-contain rounded-[28px] bg-popover p-5 text-foreground shadow-[0_5px_0_hsl(var(--border))]',
            split
              ? 'bottom-3 left-[max(12px,env(safe-area-inset-left))] max-h-[calc(100%-24px)] w-[min(48%,420px)]'
              : 'inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] mx-auto max-h-[calc(100%-env(safe-area-inset-top)-230px)] max-w-[440px]',
          )}
        >
          {summary}
          {panelBody}
        </motion.div>
        {landed && (
          <button
            type="button"
            onClick={() => finish({ kind: 'done' })}
            aria-label="Close"
            className="absolute right-[max(0.875rem,env(safe-area-inset-right))] top-[calc(env(safe-area-inset-top)+0.75rem)] z-30 grid size-11 place-items-center rounded-full bg-card text-foreground shadow-[0_2px_0_hsl(var(--border))] ring-1 ring-inset ring-border/60 transition-transform active:scale-95"
          >
            <X className="h-5 w-5" strokeWidth={2.75} />
          </button>
        )}
      </>
    );
  })();

  return createPortal(
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            key="wrapup-sheet"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="focus-wrapup-title"
            tabIndex={-1}
            onPointerDownCapture={acknowledge}
            onKeyDownCapture={acknowledge}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.22, ease: 'easeOut' } }}
            transition={{ duration: play ? 0.45 : 0.25, ease: 'easeOut' }}
            className="fixed inset-0 overflow-hidden outline-none"
            style={{ zIndex: Z_INDEX }}
          >
            {content}
          </motion.div>
        )}
      </AnimatePresence>

      {shielded && (
        <div
          aria-hidden
          className="fixed inset-0"
          style={{ zIndex: Z_INDEX + 2 }}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
        />
      )}
    </>,
    document.body,
  );
}

export default FocusWrapUp;
