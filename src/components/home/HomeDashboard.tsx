'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  Calendar,
  LayoutDashboard,
  CalendarCheck,
  CalendarClock,
  EllipsisVertical,
  Layers,
  Sparkles,
} from 'lucide-react';
import { ReminderArrival } from './ReminderArrival';
import { HomeReview } from '@/components/insights/HomeReview';
import { TASK_SAVED_EVENT } from '@/lib/hints/guides';
import { syncQuestProgress } from '@/lib/questClaims';
import { GalaPuzzle } from '@/components/quests/GalaPuzzle';
import { puzzleOrigin, type PuzzleOrigin } from '@/components/quests/PuzzleFlight';
import type { PuzzleView } from '@/lib/quests/puzzle';
import { taskFlyWorthNow } from '@/lib/flyValue';
import { FlyValueBadge } from '@/components/ui/FlyValueBadge';
import { useIntros } from '@/hooks/useIntros';
import { useBoardChat } from '@/components/ui/quick-add/chat/useBoardChat';
import { SavedTaskIntroSheet } from '@/components/ui/FirstTimeIntros';
//fix
import { useAuth } from '@/components/auth/AuthContext';
import { motion, useAnimation } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useUIStore } from '@/lib/uiStore';
import { useSheetStore } from '@/lib/sheetStore';
import { whenScreenIsFree } from '@/lib/popupGate';
import {
  FROG_TONGUE_MOUTH_OFFSET,
  type FrogHandle,
} from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import TaskList from '@/components/ui/TaskList';
import { GuestAccountBanner } from '@/components/ui/GuestAccountBanner';
import { FrogodoroSheet, QuickAddSheet } from '@/components/ui/deferredSheets';
import { deferred } from '@/lib/deferred';
import {
  QUICK_ADD_EVENT,
  clearQuickAdd,
  consumeQuickAdd,
} from '@/lib/widget/quickAdd';
import { isContainerTaskId } from '@/lib/focusSubject';
import { useFrogodoroUiStore } from '@/lib/frogodoroUiStore';
import { Icon } from '@/components/ui/Icon';
import { hapticImpact, hapticSelect } from '@/lib/haptics';
import { playDelete, playTaskDone, primeCatchSounds, type DayProgress } from '@/lib/catchSounds';
import { isCandyTime, refuseToss, tossCandy } from '@/lib/bonus/candy';
import {
  QuickFilterSheet,
  FilterTriggerButton,
} from '@/components/ui/TaskFilterBar';
import { useTaskFilters } from '@/hooks/useTaskFilters';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { FrogDisplay } from '@/components/ui/FrogDisplay';
import { FrogBellyDeck } from '@/components/ui/FrogBellyDeck';
import { FlyPad } from '@/components/ui/FlyPad';
import { CandyJarCard } from '@/components/ui/candy/CandyJarCard';
import { DayMeter } from '@/components/home/DayMeter';
import { StatusDock } from '@/components/home/StatusDock';
import { getQuestsUrl } from '@/lib/quests/questsUrl';
import { HomePageSkeleton } from '@/components/ui/Skeleton';
import { useFrogTongue, TONGUE_STROKE } from '@/hooks/useFrogTongue';
import { useNotification } from '@/components/providers/NotificationProvider';
import useSWR, { mutate as swrMutate } from 'swr';
import { cn } from '@/lib/utils';
import {
  useTaskData,
  Task,
  FlyStatus,
  HungerStatus,
} from '@/hooks/useTaskData';
import { isFocusWrapUp, useFrogodoroStore } from '@/lib/frogodoroStore';
import { randomUUID } from '@/lib/uuid';
import { FlyGainPopup } from '@/components/ui/FlyGainPopup';
import { MobileMenuCluster } from '@/components/ui/siteHeader';
import { MobileHeaderActions } from '@/components/ui/MobileHeaderActions';
import { useFirstTaskEntrance } from './useFirstTaskEntrance';
import { TodayFlyCatch } from '@/components/fly-game/DailyFlyLink';
import activityStyles from '@/components/home/ActivityCard.module.css';
import { useFlyOfferHeight } from '@/components/ui/questRewardReveal';
import { useHideOnScroll } from '@/hooks/useHideOnScroll';
import { useLatestCallback } from '@/hooks/useLatestCallback';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
  useHomeRoomPresence,
  useRoomMetrics,
  useRoomNight,
} from '@/hooks/useRoom';
import { RoomLampButton, RoomScene } from '@/components/room/RoomScene';
import { useStyleMoment } from '@/components/home/useStyleMoment';
import { useFrogAsk } from '@/components/home/useFrogAsk';
import { useHomeAdventure } from '@/components/adventure/useHomeAdventure';
import { swayRoom } from '@/lib/room/roomStore';
import { TRAIN_FROG_ART_BOTTOM, withFrogArtBottom } from '@/lib/room/geometry';
import { useRoomConcept } from '@/hooks/useRoomConcept';
import { finishLaunch } from '@/lib/launchGate';
import { leapViewKey } from '@/lib/leap/viewKey';
import { BuddyNudgeCard } from '@/components/ui/BuddyNudgeCard';
import {
  DayDragGhost,
  DayPeek,
  DaySlider,
  HomeWeekStrip,
  useDayTasks,
} from '@/components/home/WeekPeek';
import { DayDragProvider } from '@/components/home/DayDrag';
import { HOME_TODAY_EVENT } from '@/lib/homeToday';
import { HomeBulkProvider, SelectTasksButton, useSelectModeActive } from '@/components/home/HomeBulk';
import { todayYmd } from '@/components/board/helpers';
import { TryOnPill } from '@/components/ui/TryOnPill';
import { markFreshTasks } from '@/lib/taskEntrance';
import { frogReact, pickEmote } from '@/lib/frogEmotes';
import type {
  FocusCategoryTagMap,
  FocusArea,
  MacroCategoryId,
} from '@/lib/quests/types';

// Force re-compilation of this file to pick up useTaskData.tsx change

const BacklogTray = deferred(
  () => import('@/components/board/BacklogTray').then((m) => m.default),
  { priority: 1 },
);

const FLY_PX = 40;
type HomeTab = 'all' | 'today';

const demoTasks: Task[] = [
  {
    id: 'g6',
    text: 'Check there is no monster under the bed',
    completed: false,
    order: 1,
  },
  { id: 'g1', text: 'Meditation', completed: true, order: 2 },
  { id: 'g2', text: 'Read a book', completed: true, order: 3 },
  { id: 'g3', text: 'Walk 5,000 steps', completed: true, order: 4 },
  { id: 'g4', text: 'Drink 2 liters of water', completed: true, order: 5 },
  { id: 'g5', text: 'Eat a healthy meal', completed: true, order: 6 },
];

type ListTask = Parameters<NonNullable<React.ComponentProps<typeof TaskList>['renderBullet']>>[0];
const HOME_FILTER_BASE = { showCompleted: false };

export default function HomeDashboard({ roomHint = false }: { roomHint?: boolean }) {
  const { user, loading } = useAuth();
  const sessionLoading = loading;
  const router = useRouter();
  const {
    isWardrobeOpen,
    setWardrobeOpen,
    setIsCinematicActive,
    isLoadingScreenVisible,
    setPremiumModalOpen,
  } = useUIStore();

  // -- NEW STATE HOOK --
  const {
    tasks,
    backlogTasks,
    isLoading,
    flyStatus,
    hungerStatus,
    weeklyIds,
    toggleTask,
    moveTaskToBacklog,
    moveTaskToToday,
    deleteTask,
    deleteBacklogTask,
    deleteTaskSeries,
    reorderTasks,
    editTask,
    scheduleTask,
    mutateToday,
    mutateBacklog,
    pendingToBacklog,
    pendingToToday,
    toggleRepeat,
    updateTaskDetails,
    setTaskRepeat,
    updateTaskTags,
    duplicateTask,
    tags,
    sections,
    createSection,
    updateSection,
    setSectionCollapsed,
    deleteSection,
    reorderSections,
  } = useTaskData();

  const quickAddExistingTexts = useMemo(
    () => tasks.map((task) => task.text),
    [tasks],
  );

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const frogRef = useRef<FrogHandle>(null);
  const flyRefs = useRef<Record<string, HTMLElement | null>>({});
  const isInitialLoad = useRef(true);

  const [guestTasks, setGuestTasks] = useState<Task[]>(demoTasks);

  const [quickText, setQuickText] = useState('');
  const [quickSectionId, setQuickSectionId] = useState<string | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  // The widget's add bar lands here, via a session flag rather than the URL —
  // rewriting the address bar fought the deep link handler and reload-looped.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const open = () => {
      clearQuickAdd();
      setPeekDate(null);
      setQuickDate(null);
      setShowQuickAdd(true);
    };
    if (consumeQuickAdd()) open();
    window.addEventListener(QUICK_ADD_EVENT, open);
    return () => window.removeEventListener(QUICK_ADD_EVENT, open);
  }, []);
  const [timerTask, setTimerTask] = useState<Task | null>(null);
  const [timerAutoStart, setTimerAutoStart] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState<number | null>(null);
  const [showTimer, setShowTimer] = useState(false);
  const [frogodoroHydrated, setFrogodoroHydrated] = useState(
    () => useFrogodoroStore.persist?.hasHydrated?.() ?? false,
  );
  const lastHandledTimerCompletionRef = useRef<number | null>(null);
  // Latches while the session is ringing, so the popup opens once per ring
  // rather than on every unrelated re-render that keeps awaitingDone true.
  const handledRingRef = useRef(false);
  const homeMountTimeRef = useRef<number>(Date.now());

  /* State */
  const [activeTab, setActiveTab] = useState<HomeTab>('all');
  const [isBacklogOpen, setIsBacklogOpen] = useState(false);
  const [savedIntroOpen, setSavedIntroOpen] = useState(false);
  const {
    filters,
    setFilters,
    baseFilters,
    reset: resetFilters,
    isActive: filtersActive,
    activeCount: activeFilterCount,
  } = useTaskFilters('home', HOME_FILTER_BASE);
  const completedShown = filters.showCompleted;
  const completedChanged = filters.showCompleted !== baseFilters.showCompleted;
  const lensFilterCount = activeFilterCount - (completedChanged ? 1 : 0);
  const clearLensFilters = useCallback(
    () => setFilters({ ...baseFilters, showCompleted: completedShown }),
    [baseFilters, completedShown, setFilters],
  );
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [peekDate, setPeekDate] = useState<string | null>(null);
  const [quickDate, setQuickDate] = useState<string | null>(null);
  const [newSectionRequest, setNewSectionRequest] = useState(0);

  // State for task glow effect
  const [isTaskGlow, setIsTaskGlow] = useState(false);

  const frogBoxRef = useRef<HTMLDivElement | null>(null);
  const roomConcept = useRoomConcept(roomHint);
  const room = useRoomMetrics();
  useHomeRoomPresence(roomConcept);
  useRoomNight();
  const roomMouthOffset = useMemo(
    () => ({
      x: FROG_TONGUE_MOUTH_OFFSET.x * room.frogScale,
      y: FROG_TONGUE_MOUTH_OFFSET.y * room.frogScale,
    }),
    [room.frogScale],
  );
  const mainScrollRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    mainScrollRef.current = document.getElementById('main-scroll');
  }, []);
  const {
    vp,
    cinematic,
    grab,
    tipGroupEl,
    tonguePathEl,
    worldGroupEl,
    fxGroupEl,
    triggerTongue,
    visuallyDone,
    speedUpTongue,
  } = useFrogTongue({
    frogRef,
    frogBoxRef,
    flyRefs,
    scrollContainerRef: mainScrollRef,
    trackMovingTarget: true,
  });
  const tongueBusyRef = useRef(false);
  tongueBusyRef.current = !!cinematic || !!grab;

  // Any sheet/popup open (BaseSheet popups + bespoke sheets register here).
  const anySheetOpen = useSheetStore((s) => s.count > 0);
  const isAnyPanelOpen =
    isWardrobeOpen ||
    showQuickAdd ||
    showTimer ||
    isBacklogOpen ||
    anySheetOpen;

  // Focus-hunt lunges run through the same tongue but are ambient theater —
  // none of the task-grab cinematic chrome (skip overlay, scroll lock,
  // pointer freeze) should fire for them.
  const focusHuntGrab = !!grab && grab.key.startsWith('home-focus');
  const taskCinematic = cinematic && !focusHuntGrab;

  // Sync cinematic state with UI store
  useEffect(() => {
    setIsCinematicActive(taskCinematic);
  }, [taskCinematic, setIsCinematicActive]);

  const { showNotification, stackHeight: notificationStackHeight } = useNotification();
  const flyOfferHeight = useFlyOfferHeight();
  const flyOfferOverlapsFab = useMediaQuery('(max-width: 767px)');
  const webLayout = useMediaQuery('(min-width: 768px)');
  const scrollingDown = useHideOnScroll();

  const { board: chatBoard, speech: chatSpeech } = useBoardChat(showQuickAdd, frogRef, peekDate, setPeekDate);
  const fabLift = Math.max(
    notificationStackHeight,
    flyOfferOverlapsFab ? flyOfferHeight : 0,
  );
  const { seenIntros, markIntroSeen } = useIntros(!!user);
  const seenIntrosRef = useRef(seenIntros);
  seenIntrosRef.current = seenIntros;
  const markIntroSeenRef = useRef(markIntroSeen);
  markIntroSeenRef.current = markIntroSeen;

  // First save-for-later ever: explain where saved tasks live. Delayed past
  // the row's exit animation and the guide's own dismissal.
  useEffect(() => {
    if (!user) return;
    const onSaved = () => {
      const seen = seenIntrosRef.current;
      if (!seen || seen.savedTask) return;
      markIntroSeenRef.current('savedTask');
      whenScreenIsFree(() => setSavedIntroOpen(true), { initialDelayMs: 900 });
    };
    window.addEventListener(TASK_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(TASK_SAVED_EVENT, onSaved);
  }, [user]);

  useEffect(() => {
    const persistApi = useFrogodoroStore.persist;
    if (!persistApi) return;

    const prime = () => {
      // Capture the persisted lastCompletionId at the exact moment hydration
      // settles, so we don't mistake the default→persisted bump for a new
      // completion and auto-open the timer on every refresh.
      lastHandledTimerCompletionRef.current =
        useFrogodoroStore.getState().lastCompletionId;
      setFrogodoroHydrated(true);
    };

    if (persistApi.hasHydrated()) {
      prime();
      return;
    }

    return persistApi.onFinishHydration(prime);
  }, []);

  // Live frogodoro session stats for the active task. timeLeft is subscribed
  // separately and frozen (null) while the timer sheet covers the board, so
  // the whole page doesn't re-render every second underneath the open popup.
  const {
    selectedTaskId: frogTaskId,
    sessionStats,
    settings: frogSettings,
    phase: frogPhase,
    isRunning: frogRunning,
    timerActive: frogTimerActive,
    phaseElapsed: frogPhaseElapsed,
    stopTimer: frogStopTimer,
    lastCompletionId,
    lastCompletedTaskId,
    selectedTaskName: frogSubjectName,
    subjectKind: frogSubjectKind,
    awaitingDone: frogAwaitingDone,
  } = useFrogodoroStore(
    useShallow((s) => ({
      selectedTaskId: s.selectedTaskId,
      sessionStats: s.sessionStats,
      settings: s.settings,
      phase: s.phase,
      isRunning: s.isRunning,
      timerActive: s.timerActive,
      phaseElapsed: s.phaseElapsed,
      stopTimer: s.stopTimer,
      lastCompletionId: s.lastCompletionId,
      lastCompletedTaskId: s.lastCompletedTaskId,
      selectedTaskName: s.selectedTaskName,
      subjectKind: s.subjectKind,
      awaitingDone: s.awaitingDone,
    })),
  );

  // The running session's subject as a task the sheet can bind to. An area /
  // tag / open session is held by a hidden container task that the day's lists
  // never carry, so looking it up there finds nothing — which used to leave the
  // sheet holding the PREVIOUS task and fire the "switch task?" confirm on the
  // way back into a session the user never left.
  const runningSubjectTask = React.useCallback((): Task | null => {
    if (!frogTaskId) return null;
    if (isContainerTaskId(frogTaskId)) {
      return {
        id: frogTaskId,
        text: frogSubjectName || 'Focus session',
        completed: false,
        subjectKind: frogSubjectKind,
      } as unknown as Task;
    }
    return (
      tasks.find((t) => t.id === frogTaskId) ??
      backlogTasks.find((t) => t.id === frogTaskId) ??
      null
    );
  }, [frogTaskId, frogSubjectName, frogSubjectKind, tasks, backlogTasks]);
  const frogTimeLeft = useFrogodoroStore((s) =>
    showTimer ? null : s.timeLeft,
  );

  // This page hosts the full timer UI (pill + sheet), so suppress the global
  // mini overlay while it's mounted.
  const addFullTimerHost = useFrogodoroUiStore((s) => s.addFullTimerHost);
  const openFocusLauncher = useFrogodoroUiStore((s) => s.openFocusLauncher);
  const removeFullTimerHost = useFrogodoroUiStore((s) => s.removeFullTimerHost);
  useEffect(() => {
    addFullTimerHost();
    return () => removeFullTimerHost();
  }, [addFullTimerHost, removeFullTimerHost]);

  const frogPhaseDuration =
    frogPhase === 'focus'
      ? frogSettings.focusDuration * 60
      : frogSettings.breakDuration * 60;
  // Frozen (sheet open, board covered): fall back to the last saved elapsed;
  // the board catches up the moment the sheet closes.
  const frogLiveElapsed =
    frogTimeLeft === null
      ? frogPhaseElapsed
      : frogPhaseDuration - frogTimeLeft;
  const frogHasActivity =
    sessionStats.focusTime > 0 ||
    sessionStats.breakTime > 0 ||
    frogRunning ||
    frogLiveElapsed > 0;

  // Data Switching
  const rawData = user ? tasks : guestTasks;
  const tasksRef = useRef(rawData);
  tasksRef.current = rawData;
  const data =
    frogTaskId && frogHasActivity
      ? rawData.map((t) => {
          if (t.id !== frogTaskId) return t;
          const db = t.frogodoroSession;
          const unsavedLiveElapsed = Math.max(0, frogLiveElapsed - frogPhaseElapsed);
          return {
            ...t,
            frogodoroSession: {
              date: format(new Date(), 'yyyy-MM-dd'),
              focusTime:
                Math.max(sessionStats.focusTime, db?.focusTime ?? 0) +
                (frogPhase === 'focus' ? unsavedLiveElapsed : 0),
              breakTime:
                Math.max(sessionStats.breakTime, db?.breakTime ?? 0) +
                (frogPhase === 'break' ? unsavedLiveElapsed : 0),
            },
          };
        })
      : rawData;
  const doneCount = data.filter((t) => t.completed).length;

  // Clear a Frogodoro timer whose task this device's lists held and then lost
  // (deleted, rolled off, moved away). Stopping it locally also triggers
  // GlobalTimer to delete the server-side copy, so a task this device never
  // listed is left alone: it can belong to another device's day or list.
  const seenTimerTaskRef = useRef<string | null>(null);
  useEffect(() => {
    if (!user || isLoading) return;
    if (!frogTimerActive || !frogTaskId) {
      seenTimerTaskRef.current = null;
      return;
    }
    // An area / tag / open session is held by a hidden container task, which
    // the task lists never carry — it isn't a to-do. Only real tasks can dangle.
    if (isContainerTaskId(frogTaskId)) return;
    const taskStillExists =
      tasks.some((t) => t.id === frogTaskId) ||
      backlogTasks.some((t) => t.id === frogTaskId);
    if (taskStillExists) {
      seenTimerTaskRef.current = frogTaskId;
      return;
    }
    if (seenTimerTaskRef.current !== frogTaskId) return;
    seenTimerTaskRef.current = null;
    frogStopTimer();
    setShowTimer(false);
  }, [
    user,
    isLoading,
    frogTimerActive,
    frogTaskId,
    tasks,
    backlogTasks,
    frogStopTimer,
  ]);

  // Arm the latch again the moment the session stops ringing, so the NEXT
  // finished session still opens its popup.
  useEffect(() => {
    if (!frogAwaitingDone) handledRingRef.current = false;
  }, [frogAwaitingDone]);

  useEffect(() => {
    if (!frogodoroHydrated) return;
    // Ref is primed in the hydration effect above; null means not yet primed.
    if (lastHandledTimerCompletionRef.current === null) return;
    // A ringing session opens the popup even when no completion id came with it.
    // applyRemoteTimer mirrors the server's `finished` flag directly when this
    // device lost the advance race, setting awaitingDone WITHOUT bumping
    // lastCompletionId — and the global popup stands down on a host page, so
    // nothing opened at all and the finished session just sat in the pill.
    // Latched on the ring itself so re-renders can't reopen a dismissed popup.
    const isNewCompletion =
      lastCompletionId !== lastHandledTimerCompletionRef.current;
    const isFreshRing = frogAwaitingDone && !handledRingRef.current;
    if (frogAwaitingDone) handledRingRef.current = true;
    if (!isNewCompletion && !isFreshRing) return;

    // GlobalTimer rehydrates server-side timer state on mount and may fire a
    // synthetic completion if the persisted endTime had already passed. Treat
    // completions in the first few seconds as rehydration artifacts.
    const isRehydrationArtifact = Date.now() - homeMountTimeRef.current < 4000;
    lastHandledTimerCompletionRef.current = lastCompletionId;
    if (isRehydrationArtifact) return;
    if (isFocusWrapUp(useFrogodoroStore.getState())) return;

    // Prefer this page's own (richer) Frogodoro popup when nothing is blocking
    // it. If another popup/menu is open, leave it to the global completion popup
    // (GlobalFrogodoroMini), which renders above everything.
    if (useSheetStore.getState().count > 0) return;
    if (
      useFrogodoroUiStore.getState().suppressedCompletionId === lastCompletionId
    )
      return;

    const completedTask =
      data.find((t) => t.id === lastCompletedTaskId) ??
      data.find((t) => t.id === frogTaskId) ??
      runningSubjectTask();
    if (completedTask) setTimerTask(completedTask);
    setShowTimer(true);
  }, [
    data,
    frogTaskId,
    frogodoroHydrated,
    frogAwaitingDone,
    lastCompletedTaskId,
    lastCompletionId,
  ]);

  useEffect(() => {
    if (!timerTask) return;
    const updatedTask = rawData.find((t) => t.id === timerTask.id);
    const currentSession = JSON.stringify(timerTask.frogodoroSession ?? null);
    const updatedSession = JSON.stringify(updatedTask?.frogodoroSession ?? null);
    if (
      updatedTask &&
      (updatedTask.text !== timerTask.text ||
        updatedTask.completed !== timerTask.completed ||
        updatedSession !== currentSession)
    ) {
      setTimerTask(updatedTask);
    }
  }, [rawData, timerTask]);

  // Note: We don't rely purely on 'rate' anymore for triggering, but we keep it for the progress bar
  const rate = data.length > 0 ? (doneCount / data.length) * 100 : 0;

  const emptyToday = data.length === 0;
  const inlineAdd = emptyToday && !peekDate;
  const fabHidden = inlineAdd || scrollingDown || (showQuickAdd && !webLayout);
  const openTaskCount = data.length - doneCount;
  const dayCleared = data.length > 0 && openTaskCount === 0;
  const giftDone = doneCount;
  const giftTotal = data.length;
  const flyBalance = user ? flyStatus.balance : 5;
  const laterThisWeek = user ? backlogTasks : [];
  const {
    data: questsData,
    mutate: mutateQuests,
  } = useSWR<{
    isPremium?: boolean;
    puzzle?: PuzzleView | null;
    claimableCount?: number;
    activeCount?: number;
    frogName?: string | null;
    activeSeason?: import('@/lib/quests/seasons').QuestSeasonView | null;
    graceSeason?: import('@/lib/quests/seasons').QuestSeasonView | null;
    claimables?: import('@/lib/questClaims').Claimable[];
    trackables?: import('@/lib/questClaims').Trackable[];
    claimablesRewardCatalog?: Record<
      string,
      import('@/components/ui/QuestCards').QuestRewardCatalogItem
    >;
    onboarding?: {
      complete: boolean;
      selectedCategoryIds: MacroCategoryId[];
      categoryTagMap: FocusCategoryTagMap[];
    };
    focusAreas?: FocusArea[];
  }>(
    user
      ? `/api/quests?view=home&timezone=${encodeURIComponent(timezone)}`
      : null,
    (url: string) => fetch(url).then((res) => res.json()),
    { revalidateOnFocus: false },
  );
  const questOnboarding = questsData?.onboarding;
  const saveFocusAreas = async (selectedCategoryIds: MacroCategoryId[]) => {
    const withAreas = (ids: MacroCategoryId[]) =>
      mutateQuests(
        (current) => current?.onboarding && {
          ...current,
          onboarding: { ...current.onboarding, complete: true, selectedCategoryIds: ids },
        },
        { revalidate: false },
      );
    const previous = questOnboarding?.selectedCategoryIds ?? [];
    void withAreas(selectedCategoryIds);
    try {
      const res = await fetch('/api/quests/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedCategoryIds, timezone }),
      });
      if (!res.ok) throw new Error('Focus areas were not saved');
    } catch {
      void withAreas(previous);
      showNotification('Couldn’t save your choices. Try again.');
    }
  };
  const [puzzleLaunch, setPuzzleLaunch] = useState<PuzzleOrigin | null>(null);
  const puzzleAwarded = !!puzzleLaunch && !!questsData?.puzzle?.earnedToday;

  useEffect(() => {
    if (!puzzleLaunch) return;
    const timer = window.setTimeout(() => setPuzzleLaunch(null), puzzleAwarded ? 6500 : 10000);
    return () => window.clearTimeout(timer);
  }, [puzzleLaunch, puzzleAwarded]);

  // Block Scrolling during cinematic
  useEffect(() => {
    if (!taskCinematic) return;
    const el = mainScrollRef.current ?? window;
    const stop = (e: Event) => e.preventDefault();
    el.addEventListener('wheel', stop, { passive: false });
    el.addEventListener('touchmove', stop, { passive: false });
    return () => {
      el.removeEventListener('wheel', stop as any);
      el.removeEventListener('touchmove', stop as any);
    };
  }, [taskCinematic]);

  const persistGuestTask = (taskId: string, completed: boolean) => {
    setGuestTasks((prev) => {
      const toggled = prev.map((t) =>
        t.id === taskId ? { ...t, completed } : t,
      );
      // Sort for guest
      return [...toggled].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    });
  };

  const hopCandy = async (key: string, taskId: string, persist: () => Promise<void>, progress?: DayProgress) => {
    const spot = flyRefs.current[key];
    primeCatchSounds();
    hapticImpact();
    playTaskDone(progress);
    tossCandy(taskId, spot?.isConnected ? spot.getBoundingClientRect() : null);
    try {
      await persist();
    } finally {
      refuseToss(taskId);
    }
  };

  const handleToggle = async (taskId: string, explicitCompleted?: boolean, onComplete?: () => void) => {
    const task = data.find((t) => t.id === taskId);
    if (!task) return;
    const completed =
      explicitCompleted !== undefined ? explicitCompleted : !task.completed;

    if (!completed) {
      const waitUntil = Date.now() + 4000;
      while (tongueBusyRef.current && Date.now() < waitUntil) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (tongueBusyRef.current) return;
      if (user) {
        await toggleTask(taskId, false);
        await mutateQuests();
        void swrMutate(getQuestsUrl(timezone));
        void swrMutate(leapViewKey(timezone));
      } else {
        persistGuestTask(taskId, false);
      }
      return;
    }

    // If this task has an active timer (running or paused), flush any unsaved
    // elapsed time, then fully stop the timer so the pill disappears.
    if (frogTaskId === taskId && frogTimerActive) {
      const live = useFrogodoroStore.getState();
      const liveDuration = Math.max(
        1,
        Math.round(
          (live.phase === 'focus'
            ? live.settings.focusDuration
            : live.settings.breakDuration) * 60,
        ),
      );
      const unsavedElapsed = Math.max(
        0,
        liveDuration - live.timeLeft - live.phaseElapsed,
      );
      if (unsavedElapsed > 0) {
        const today = format(new Date(), 'yyyy-MM-dd');
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        void fetch(`/api/tasks/${taskId}/frogodoro`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session: {
              date: today,
              focusTime: frogPhase === 'focus' ? unsavedElapsed : 0,
              breakTime: frogPhase === 'break' ? unsavedElapsed : 0,
            },
            timezone: tz,
          }),
        })
          .then(() => mutateToday())
          .catch(() => {});
      }
      frogStopTimer();
    }

    if (useSheetStore.getState().count > 0) {
      await waitForSheetsClosed();
    }

    const progress = () => ({
      done: tasksRef.current.filter((item) => item.completed && item.id !== taskId).length + 1,
      total: tasksRef.current.length,
    });
    const puzzle = questsData?.puzzle;
    const launch = !task.isStarter && puzzle?.daysLeft && !puzzle.earnedToday && !puzzle.complete
      ? puzzleOrigin(flyRefs.current[taskId], puzzle.pending.length) : null;
    const persist = async () => {
      onComplete?.();
      if (user) {
        if (launch) setPuzzleLaunch(current => current ?? launch);
        await toggleTask(taskId, true);
        await mutateQuests();
        void swrMutate(getQuestsUrl(timezone));
        void swrMutate(leapViewKey(timezone));
      } else {
        persistGuestTask(taskId, true);
      }
    };
    if (user && isCandyTime()) {
      await hopCandy(taskId, taskId, persist, progress());
      return;
    }
    swayRoom();
    await triggerTongue({ key: taskId, completed, allowGolden: true, queueIfBusy: true, progress, onPersist: persist });
  };

  const lastPickRef = useRef<string | null>(null);
  const openGoals = useCallback(() => {
    const open = tasksRef.current.filter((task) => !task.completed && flyRefs.current[task.id]?.isConnected);
    if (open.length < 2) return [];
    const now = format(new Date(), 'HH:mm');
    const due = open
      .filter((task) => task.startTime && task.startTime <= now)
      .sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''));
    const pool = due.length ? due.slice(0, 1) : open.filter((task) => task.id !== lastPickRef.current);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const passed = open.filter((task) => task !== chosen).slice(0, 2);
    lastPickRef.current = chosen.id;
    return [...passed, chosen].flatMap((task) => {
      const card = flyRefs.current[task.id]?.closest<HTMLElement>('[data-task-card]');
      return card ? [card] : [];
    });
  }, []);

  const registerPeekFly = useCallback((key: string, el: HTMLElement | null) => {
    if (el) flyRefs.current[key] = el;
    else delete flyRefs.current[key];
  }, []);

  const catchPeekFly = async (key: string, taskId: string, onPersist: () => Promise<void>) => {
    const persist = async () => {
      await onPersist();
      await mutateQuests();
      void swrMutate(getQuestsUrl(timezone));
      void swrMutate(leapViewKey(timezone));
    };
    if (isCandyTime()) {
      await hopCandy(key, taskId, persist);
      return;
    }
    swayRoom();
    await triggerTongue({ key, completed: true, allowGolden: true, queueIfBusy: true, onPersist: persist });
  };

  const peekTasks = useDayTasks(user ? peekDate : null);

  const catchFly = useLatestCallback((key: string, taskId: string, persist: () => Promise<void>) => {
    void catchPeekFly(key, taskId, persist);
  });
  const backToToday = useCallback(() => setPeekDate(null), []);
  useEffect(() => {
    window.addEventListener(HOME_TODAY_EVENT, backToToday);
    return () => window.removeEventListener(HOME_TODAY_EVENT, backToToday);
  }, [backToToday]);
  const openFilters = useCallback(() => setFilterSheetOpen(true), []);
  const addOnDay = useCallback((day: string, sectionId?: string) => {
    setQuickText('');
    setQuickSectionId(sectionId ?? null);
    setQuickDate(day);
    setShowQuickAdd(true);
  }, []);
  const duplicateFromDay = useLatestCallback(duplicateTask);
  const renderDay = useCallback(
    (d: string) => (
      <DayPeek
        date={d}
        onDuplicate={duplicateFromDay}
        tags={tags}
        sections={sections}
        onBackToToday={backToToday}
        onAdd={addOnDay}
        filters={filters}
        onClearFilters={clearLensFilters}
        registerFly={registerPeekFly}
        catchFly={catchFly}
        actions={
          <>
            <SelectDayTasksButton date={d} />
            <FilterTriggerButton
              compact
              size="md"
              onClick={openFilters}
              activeCount={lensFilterCount}
              open={filterSheetOpen}
            />
          </>
        }
      />
    ),
    [
      addOnDay, backToToday, catchFly, clearLensFilters, duplicateFromDay,
      filterSheetOpen, filters, lensFilterCount, openFilters, registerPeekFly, sections, tags,
    ],
  );
  const registerTodayFly = useCallback((id: string, el: HTMLElement | null) => {
    flyRefs.current[id] = el;
  }, []);
  const renderTaskFly = useCallback(
    (task: ListTask, isVisuallyDone: boolean, isPaused: boolean) => {
      const done = !!task.completed || isVisuallyDone;
      return (
        <FlyPad
          taskId={task.id}
          done={done}
          paused={isPaused}
          flyRef={(el) => registerTodayFly(task.id, el)}
          value={
            task.flyWorth ??
            taskFlyWorthNow({
              checklist: task.checklist,
              streak: (task.streak ?? 0) + (task.completed ? 0 : 1),
            })
          }
          data-hint={done ? undefined : 'task-fly'}
          data-tag-ids={task.tags?.join(',') || undefined}
          data-habit={task.type === 'weekly' ? 'true' : undefined}
        />
      );
    },
    [registerTodayFly],
  );

  const { indices } = useWardrobeIndices(!!user);

  const frogIndices = indices;
  const adventure = useHomeAdventure({
    enabled: roomConcept && !!user,
    room,
    active: !isAnyPanelOpen,
    indices: frogIndices,
    frogRef,
    flyBalance,
  });
  const roomDocked = roomConcept && !!user;
  const frogRoom = useMemo(
    () => (adventure.carriageVisible ? withFrogArtBottom(room, TRAIN_FROG_ART_BOTTOM) : room),
    [adventure.carriageVisible, room],
  );

  const frogAsk = useFrogAsk({
    enabled: !!user, riding: adventure.settledIn, tasks: data, refresh: mutateToday,
  });
  const [frogDressed, setFrogDressed] = useState(false);
  const [roomReady, setRoomReady] = useState(false);
  const markFrogDressed = useCallback(() => setFrogDressed(true), []);
  const styleMoment = useStyleMoment({
    enabled:
      roomDocked &&
      frogDressed &&
      !adventure.carriageVisible &&
      !adventure.talkBubble &&
      !frogAsk &&
      chatSpeech === null &&
      !grab &&
      !cinematic,
    frogRef,
  });
  const speechCue =
    (styleMoment.speechCue?.at ?? 0) > (adventure.speechCue?.at ?? 0)
      ? styleMoment.speechCue
      : adventure.speechCue;
  const markRoomReady = useCallback(() => setRoomReady(true), []);
  const showingSkeleton = sessionLoading || (!!user && isLoading && tasks.length === 0);
  const launchReady =
    !showingSkeleton &&
    frogDressed &&
    (!roomConcept || (adventure.heroReady && (adventure.opensOnTrain || roomReady)));

  useEffect(() => {
    if (launchReady) finishLaunch();
  }, [launchReady]);

  const renderGuestPrompt = () =>
    !user ? (
      <div className="relative mx-3 mb-2 overflow-hidden border shadow-sm rounded-xl bg-primary/5 border-primary/10">
        <div className="relative flex items-center gap-3 p-3">
          <div className="flex items-center justify-center flex-shrink-0 shadow-sm w-9 h-9 rounded-xl bg-background text-primary ring-1 ring-primary/20">
            <Fly size={24} y={-4} paused={isAnyPanelOpen} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-black text-foreground tracking-tight mb-0.5">
              The Frog is Hungry!
            </h3>
            <p className="text-xs font-medium leading-relaxed text-muted-foreground">
              Catch a fly to make her happy and unlock a special{' '}
              <span className="font-bold text-primary">Gift</span>!
            </p>
          </div>
        </div>
      </div>
    ) : null;

  const todaySheet = useFirstTaskEntrance(showingSkeleton || !!peekDate, emptyToday, showQuickAdd && !webLayout);
  const showListHeader = !emptyToday || filtersActive;

  const renderListHeader = (inList: boolean) => (
    <>
      {showListHeader && (
        <div className={cn('mb-3', inList ? 'px-4' : 'px-3')}>
          <div data-today-title className="flex min-h-9 items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              <h2 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
                Today
              </h2>
              {user && (
                <span className="text-[13px] font-medium text-foreground/65">
                  {format(new Date(), 'MMM d')}
                </span>
              )}
            </div>

            <div
              className={cn(
                '-mr-2 flex shrink-0 items-center',
                inList ? 'gap-0.5' : 'gap-1 narrow:gap-0',
              )}
            >
              {webLayout && inList && (
                <button
                  type="button"
                  data-hint="focus-timer"
                  onClick={() => {
                    hapticSelect();
                    openFocusLauncher();
                  }}
                  aria-label="Start a focus session"
                  title="Focus timer"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all active:scale-90 [@media(hover:hover)]:hover:bg-muted"
                >
                  <Icon name="clock" className="h-6 w-6" />
                </button>
              )}
              {user && (
                <SelectTasksButton
                  size={inList ? 'md' : 'lg'}
                  disabled={openTaskCount === 0}
                />
              )}
              <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    setNewSectionRequest((n) => n + 1);
                  }}
                  disabled={showQuickAdd}
                  aria-label="Sections"
                  title="Sections"
                  className={cn(
                    'flex shrink-0 items-center justify-center text-muted-foreground transition-all active:scale-90 disabled:pointer-events-none disabled:opacity-40 [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground',
                    inList ? 'h-9 w-9 rounded-xl' : 'h-11 w-11 rounded-2xl',
                  )}
                >
                  <Layers size={inList ? 19 : 20} strokeWidth={2.5} />
                </button>
              <FilterTriggerButton
                compact
                size={inList ? 'md' : 'lg'}
                onClick={() => setFilterSheetOpen(true)}
                activeCount={lensFilterCount}
                open={filterSheetOpen}
              />
            </div>
          </div>
          {data.length > 0 && (
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                data-today-meter
                aria-label="Today's tasks completed"
                aria-valuemin={0}
                aria-valuenow={doneCount}
                aria-valuemax={data.length}
                aria-valuetext={`${doneCount} of ${data.length} done`}
                className="min-w-0 flex-1"
              >
                <DayMeter done={doneCount} total={data.length} />
              </div>
              <span data-today-count className="min-w-[88px] shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-center text-[13px] font-bold leading-4 tabular-nums text-primary">
                {dayCleared ? 'All done' : openTaskCount === 1 ? 'One to go!' : `${openTaskCount} left`}
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );

  if (showingSkeleton) {
    return <HomePageSkeleton room={roomConcept} />;
  }

  return (
    <DayDragProvider
      view={peekDate ?? todayYmd()}
      onView={(d) => setPeekDate(d === todayYmd() ? null : d)}
    >
    <HomeBulkProvider
      tasks={user ? (peekDate ? peekTasks : data) : []}
      day={peekDate ?? undefined}
      filters={filters}
      sections={sections}
    >
    <main className="relative min-h-full overflow-x-hidden md:min-h-screen md:pb-8">
      {roomConcept ? (
        <>
          <RoomScene
            data-fly-page-bg
            metrics={room}
            active={!isAnyPanelOpen && !adventure.carriageVisible}
            onReady={markRoomReady}
            className="pointer-events-none absolute inset-x-0 top-0 -z-10"
            style={{ height: room.sheetTop + 40 }}
          />
          {adventure.scene}
          {adventure.steam}
          {!adventure.carriageVisible && <RoomLampButton metrics={room} className="z-40" />}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 bg-[hsl(var(--board-list))] dark:hidden"
            style={{ top: room.sheetTop + 40 }}
          />
        </>
      ) : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 top-[calc(440px+env(safe-area-inset-top))] -z-10 bg-[hsl(var(--board-list))] dark:hidden md:top-[640px]"
        />
      )}
      <MobileMenuCluster position="absolute" />
      {user && questsData?.puzzle && (
        <MobileHeaderActions position={puzzleAwarded ? 'fixed' : 'absolute'} visibleOnDesktop disabled={isLoadingScreenVisible}
          className="right-3 top-[calc(env(safe-area-inset-top)+4rem)] md:right-[max(1.5rem,calc(50%-28rem))] md:top-20">
          <GalaPuzzle key={user.uid} puzzle={questsData.puzzle} shortcut={{
            owner: user.uid,
            origin: puzzleLaunch,
            paused: isLoadingScreenVisible || isAnyPanelOpen || taskCinematic || !frogDressed || !!frogAsk,
          }} />
        </MobileHeaderActions>
      )}
      {user && <FlyGainPopup />}
      {adventure.popup}
      <div
        className={cn(
          'mx-auto max-w-4xl px-3 md:px-6 md:pb-4',
          !roomConcept && 'pt-[calc(3rem+env(safe-area-inset-top))] md:pt-40',
        )}
      >
        {!roomConcept && (
          <div className="flex flex-col gap-1 mb-1 md:mb-2 md:flex-row md:items-center md:justify-between" />
        )}

        <div className="relative flex flex-col items-stretch gap-2">
          <div className="relative z-30">
            <div className="flex flex-col gap-2 lg:gap-4">
            <FrogDisplay
              frogRef={frogRef}
              frogBoxRef={frogBoxRef}
              mouthOpen={!!grab}
              mouthOffset={roomConcept ? roomMouthOffset : FROG_TONGUE_MOUTH_OFFSET}
              room={roomConcept ? frogRoom : null}
              roomLit={adventure.carriageVisible}
              isCatching={
                !!grab && !grab.silent && !grab.key.startsWith('home-focus')
              }
              indices={frogIndices}
              openWardrobe={isWardrobeOpen}
              onOpenChange={setWardrobeOpen}
              flyBalance={flyBalance}
              rate={rate}
              done={giftDone}
              total={giftTotal}
              hunger={roomConcept ? undefined : user ? hungerStatus.hunger : 1000}
              maxHunger={roomConcept ? undefined : user ? hungerStatus.maxHunger : 10000}
              animateHunger={!!user}
              speechCue={speechCue}
              fixedSpeech={chatSpeech}
              showSpeechBubble={chatSpeech !== ''}
              speechOverride={chatSpeech !== null ? null : (adventure.talkBubble ?? frogAsk ?? styleMoment.bubble)}
              onFrogTap={chatSpeech !== null ? undefined : adventure.onFrogTap}
              onFrogDressed={markFrogDressed}
              homeReady={frogDressed}
              openGoals={openGoals}
              isGuest={!user}
              questClaimableCount={questsData?.claimableCount ?? 0}
              questActiveCount={questsData?.activeCount ?? 0}
              paused={isAnyPanelOpen && chatSpeech === null}
              hideDeck
            />
            </div>
          </div>

          <StatusDock
            className="-mt-2 md:w-[calc(min(100%,48rem)-6rem)] xl:w-[calc(min(100%,48rem)-7rem)]"
            flat
            tinted
            header={roomConcept && user ? adventure.deck : undefined}
          >
            {roomConcept && user ? null : (
              <FrogBellyDeck
                bare
                rich
                hunger={user ? hungerStatus.hunger : 1000}
                maxHunger={user ? hungerStatus.maxHunger : 10000}
                animateHunger={!!user}
                className="rounded-[19px] md:h-auto md:w-full md:shrink-0 md:self-stretch group-has-[[data-dock-row]]/dock:rounded-b-none"
              />
            )}
            {user && !cinematic && !taskCinematic && <TryOnPill card={roomDocked} />}
          </StatusDock>

          <div
            ref={todaySheet}
            data-fly-sheet
            className={cn(
              'relative z-20 -mx-3 flex min-h-[12rem] flex-col gap-2 bg-[hsl(var(--board-list))] px-1.5 dark:bg-background md:mx-auto md:w-full md:max-w-3xl md:bg-transparent md:px-8 md:pb-8 xl:px-10',
              roomDocked
                ? 'rounded-t-[28px] pt-1 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] md:rounded-none md:pt-6 md:shadow-none'
                : '-mt-8 pt-10 md:pt-12',
            )}
            style={{ pointerEvents: taskCinematic ? 'none' : 'auto' }}
          >
            <div
              aria-hidden
              className={cn(
                'pointer-events-none absolute inset-y-0 left-1/2 -z-10 hidden w-screen -translate-x-1/2 bg-[hsl(var(--board-list))] dark:bg-background md:block',
                roomDocked &&
                  'rounded-t-[32px] shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)]',
              )}
            />
            <div className="flex w-full flex-col">
              <GuestAccountBanner />
              {user && !peekDate && <HomeReview uid={user.uid} />}
              {user && <ReminderArrival tasks={data} onDate={setPeekDate} onDone={handleToggle} refresh={mutateToday} />}
              <HomeWeekStrip
                enabled={!!user}
                selected={peekDate ?? todayYmd()}
                todayCleared={isLoading ? undefined : dayCleared}
                onSelect={(d) => setPeekDate(d === todayYmd() ? null : d)}
                className="mt-2 px-1 md:mt-3 md:px-4 md:first:mt-0"
              />
              <div>
                {renderGuestPrompt()}
                <QuickFilterSheet
                  open={filterSheetOpen}
                  onOpenChange={setFilterSheetOpen}
                  filters={filters}
                  base={baseFilters}
                  tags={tags || []}
                  tasks={peekDate ? peekTasks : data}
                  onChange={setFilters}
                  onClearAll={clearLensFilters}
                />
                {/* A cleared day says it better on the card, and an empty day
                    has nothing to count or filter — either way the header
                    steps aside, unless filters are on and must stay reachable. */}
                <DaySlider
                  target={user ? peekDate : null}
                  onNavigate={user ? setPeekDate : undefined}
                  renderDay={renderDay}
                  todayContent={
                <TaskList
                  tasks={data}
                  header={
                    <>
                      <div className="-mx-1.5 md:hidden">{renderListHeader(false)}</div>
                      <div className="hidden md:block">{renderListHeader(true)}</div>
                      {user && <CandyJarCard />}
                    </>
                  }
                  toggle={handleToggle}
                  showConfetti={rate === 100}
                  visuallyCompleted={visuallyDone}
                  renderBullet={renderTaskFly}
                  onAddRequested={(prefill, _index, opts) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    setQuickText(prefill || '');
                    setQuickSectionId(opts?.sectionId ?? null);
                    setQuickDate(null);
                    setShowQuickAdd(true);
                  }}
                  weeklyIds={weeklyIds}
                  onDeleteToday={(id) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    playDelete();
                    deleteTask(id);
                  }}
                  onDeleteFromWeek={(taskId) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    // Delete the whole repeat series (group or weekly).
                    playDelete();
                    deleteTaskSeries(taskId);
                  }}
                  onDoLater={(id) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    moveTaskToBacklog(id);
                    window.dispatchEvent(new Event(TASK_SAVED_EVENT));
                  }}
                  onReorder={(reordered) => {
                    reorderTasks(reordered);
                  }}
                  onManualSort={() => {
                    setFilters({ ...filters, sort: 'manual' });
                    showNotification('Sorted manually now');
                  }}
                  sections={user ? sections : []}
                  newSectionRequest={newSectionRequest}
                  onCreateSection={
                    user
                      ? createSection
                      : () => {
                          router.push('/login');
                        }
                  }
                  onUpdateSection={updateSection}
                  onDeleteSection={deleteSection}
                  onSetSectionCollapsed={setSectionCollapsed}
                  onReorderSections={reorderSections}
                  pendingToToday={pendingToToday}
                  onToggleRepeat={(id) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    toggleRepeat(id);
                  }}
                  onEditTask={(id, text, scope) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    editTask(id, text, false, scope);
                  }}
                  onScheduleTask={(id, data, scope) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    return scheduleTask(id, data, scope);
                  }}
                  onStartTimer={(t, opts) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    setTimerTask(t as Task);
                    setTimerAutoStart(!!opts?.autoStart);
                    setTimerMinutes(opts?.minutes ?? null);
                    setShowTimer(true);
                  }}
                  onUpdateDetails={(id, details) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    updateTaskDetails(id, details);
                  }}
                  onSetRepeat={(id, mode, dayOfWeek, endDate, rule) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    setTaskRepeat(id, mode, dayOfWeek, endDate, rule);
                  }}
                  onUpdateTags={(id, t, scope) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    updateTaskTags(id, t, scope);
                  }}
                  onDuplicate={(id, when) => {
                    if (!user) {
                      router.push('/login');
                      return;
                    }
                    duplicateTask(id, when);
                  }}
                  isGuest={!user}
                  tags={tags}
                  filters={filters}
                  onClearFilters={resetFilters}
                  filtersActive={filtersActive}
                  onToggleCompleted={() =>
                    setFilters({ ...filters, showCompleted: !completedShown })
                  }
                  onShowCompleted={
                    filters.showCompleted
                      ? undefined
                      : () => setFilters({ ...filters, showCompleted: true })
                  }
                  isGlowActive={isTaskGlow}
                  isFrozen={cinematic}
                  quickAddOpen={showQuickAdd}
                  paused={isAnyPanelOpen}
                />
                  }
                >
                  <HomeActivities>
                    {!peekDate && <TodayFlyCatch />}
                    <BuddyNudgeCard />
                  </HomeActivities>
                </DaySlider>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SVG Tongue Overlay */}
      {grab && (
        <svg
          key={grab.startAt}
          className="fixed inset-0 z-40 pointer-events-none"
          width={vp.w}
          height={vp.h}
          viewBox={`0 0 ${vp.w} ${vp.h}`}
          preserveAspectRatio="none"
          style={{ width: vp.w, height: vp.h }}
        >
          <defs>
            <linearGradient id="tongue-grad" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#ff6b6b" />
              <stop offset="1" stopColor="#f43f5e" />
            </linearGradient>
          </defs>

          {/* World group holds the tongue in DOC coordinates; the RAF loop
              moves only its translate per frame, so the path geometry is
              parsed once instead of every frame. */}
          <g ref={worldGroupEl}>
            {/* Tip group is always in the DOM; the RAF loop toggles its
                visibility and transform directly — no React re-renders. */}
            <g ref={tipGroupEl} style={{ visibility: 'hidden' }}>
              <circle r={10} fill="transparent" />
              {grab.golden && <circle r={17} fill="#fbbf24" opacity={0.35} />}
              {/* A silent grab (focus-hunt miss) comes back empty-tipped */}
              {!grab.silent && (
                <image
                  href="/fly.svg"
                  x={-FLY_PX / 2}
                  y={-FLY_PX / 2}
                  width={FLY_PX}
                  height={FLY_PX}
                  style={
                    grab.golden
                      ? {
                          filter:
                            'sepia(1) saturate(4) hue-rotate(-18deg) brightness(1.2)',
                        }
                      : undefined
                  }
                />
              )}
            </g>

            <path
              ref={tonguePathEl}
              d="M0 0 L0 0"
              fill="none"
              stroke="url(#tongue-grad)"
              strokeWidth={TONGUE_STROKE}
              strokeLinecap="round"
            />

            <g ref={fxGroupEl} />
          </g>
        </svg>
      )}

      {/* Full-screen blocker + skip button during tongue animation */}
      {taskCinematic && <CinematicOverlay onSkip={speedUpTongue} />}

      <QuickAddSheet
        open={showQuickAdd}
        chat={user ? {
          board: chatBoard,
          accountId: user.uid,
          indices: frogIndices,
          tags,
          tasks,
          onCreated: (created) => {
            const today = format(new Date(), 'yyyy-MM-dd');
            const added = created.filter((task) => task.type === 'regular' && task.date === today);
            if (!added.length) return;
            void mutateToday((curr) => curr && {
              ...curr,
              tasks: [...curr.tasks, ...added.filter(({ id }) => !curr.tasks.some((task) => task.id === id))],
            }, false);
          },
          focus: questsData?.focusAreas && questOnboarding ? {
            areas: questsData.focusAreas,
            selected: questOnboarding.selectedCategoryIds,
            save: saveFocusAreas,
          } : undefined,
          onChange: () => {
            window.dispatchEvent(new Event('board-refresh'));
            void Promise.allSettled([mutateToday(), mutateBacklog(), syncQuestProgress()]);
          },
        } : undefined}
        onOpenChange={(v) => {
          setShowQuickAdd(v);
          if (!v) {
            setQuickSectionId(null);
            setQuickText('');
          }
        }}
        initialText={quickText}
        defaultDateKey={(user ? peekDate : quickDate) ?? undefined}
        defaultRepeat="this-week"
        focusCategoryIds={questOnboarding?.selectedCategoryIds}
        categoryTagMap={questOnboarding?.categoryTagMap}
        sections={user ? sections : []}
        defaultSectionId={quickSectionId}
        existingTexts={quickAddExistingTexts}
        onBulkSubmit={async (bulkTasks) => {
          if (!user) throw new Error('Sign in to add tasks.');
          const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
          const res = await fetch('/api/tasks?view=board', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tasks: bulkTasks, timezone }),
          });
          const payload = await res.json().catch(() => ({}));
          if (!res.ok || !payload.ok) {
            throw new Error(payload.error ?? 'Could not add these tasks.');
          }

          markFreshTasks(payload.ids);
          window.dispatchEvent(new Event('board-refresh'));
          frogReact(pickEmote(bulkTasks.length >= 3 ? 'cheer' : 'taskAdded'));
          await Promise.all([mutateToday(), mutateBacklog()]);
          void syncQuestProgress();
          showNotification(
            `Added ${bulkTasks.length} ${bulkTasks.length === 1 ? 'task' : 'tasks'}`,
            payload.batchId
              ? async () => {
                  const undoRes = await fetch('/api/tasks?view=board', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      creationBatchId: payload.batchId,
                      timezone,
                    }),
                  });
                  const undoPayload = await undoRes.json().catch(() => ({}));
                  if (!undoRes.ok) {
                    throw new Error(undoPayload.error ?? 'Could not undo this batch.');
                  }
                  await Promise.all([mutateToday(), mutateBacklog()]);
                }
              : undefined,
            { durationMs: 6000 },
          );
        }}
        onSubmit={async ({
          text,
          days,
          dates,
          repeat,
          tags,
          startTime,
          endTime,
          reminder,
          repeatEndDate,
          repeatRule,
          notes,
          checklist,
          sectionId,
        }) => {
          try {
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const dateStr = format(new Date(), 'yyyy-MM-dd');

            const hasExplicitDates = Array.isArray(dates) && dates.length > 0;
            const res = await fetch('/api/tasks?view=board', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text,
                days: hasExplicitDates ? [] : days,
                dates,
                repeat,
                tags,
                timezone: tz,
                startTime,
                endTime,
                reminder,
                repeatEndDate,
                repeatRule,
                notes,
                checklist,
                sectionId,
              }),
            });
            const data = await res.json();
            if (data?.ok) {
              markFreshTasks(
                data.ids ?? data.tasks?.map((t: { id?: string }) => t.id),
              );
              frogReact(pickEmote('taskAdded'));
              window.dispatchEvent(new Event('board-refresh'));
            }

            if (user && data.ok && data.tasks) {
              const newTasks = data.tasks;
              // Check backlog based on days array or repeat type if casted
              const isBacklog =
                (repeat as string) === 'backlog' ||
                (Array.isArray(days) && days.includes(-1));

              if (isBacklog) {
                mutateBacklog((curr) => {
                  if (!curr) return newTasks;
                  return [...curr, ...newTasks];
                }, false);
              } else {
                const currentDayOfWeek = new Date().getDay();
                // Filter to only add tasks that match TODAY's date
                const relevantTasks = newTasks.filter((t: any) => {
                  if (t.type === 'weekly') {
                    return t.dayOfWeek === currentDayOfWeek;
                  }
                  return !t.date || t.date === dateStr;
                });

                if (relevantTasks.length > 0) {
                  mutateToday((curr) => {
                    if (!curr) return undefined;
                    return {
                      ...curr,
                      tasks: [...curr.tasks, ...relevantTasks],
                    };
                  }, false);
                }

                // Monthly / custom repeats are stored without a fixed dayOfWeek,
                // so the optimistic filter above can't place them. Revalidate so
                // the server's occurrence engine decides if they land on today.
                const needsRevalidate = newTasks.some(
                  (t: any) =>
                    t.repeatMode === 'monthly' ||
                    t.repeatMode === 'custom' ||
                    t.repeatRule,
                );
                if (needsRevalidate) mutateToday();
              }
            } else if (user) {
              // Fallback
              const isBacklog =
                (repeat as string) === 'backlog' ||
                (Array.isArray(days) && days.includes(-1));
              if (isBacklog) mutateBacklog();
              else mutateToday();
            } else {
              const guestId = randomUUID();
              markFreshTasks([guestId]);
              setGuestTasks((prev) => [
                ...prev,
                { id: guestId, text, completed: false, tags },
              ]);
            }
            if (user) void syncQuestProgress();
          } catch (e) {
            console.error('Failed to add task or refresh state:', e);
          }
        }}
      />

      <FrogodoroSheet
        open={showTimer}
        onOpenChange={(v) => {
          setShowTimer(v);
          if (!v) {
            setTimerAutoStart(false);
            setTimerMinutes(null);
          }
        }}
        task={timerTask}
        tags={tags}
        autoStart={timerAutoStart}
        presetMinutes={timerMinutes}
        onMutateToday={() => mutateToday()}
        onSubjectChange={(picked) => setTimerTask(picked as unknown as Task)}
      />

      <div
        data-home-add
        aria-hidden={fabHidden || undefined}
        className={`fixed right-4 z-[40] motion-reduce:!transition-none bottom-[var(--fab-bottom)] md:bottom-[var(--fab-bottom-md)] md:right-[max(1.5rem,50vw_-_400px)] ${
          fabHidden ? 'pointer-events-none translate-y-3 scale-90 opacity-0' : 'translate-y-0 opacity-100'
        }`}
        style={
          {
            '--fab-bottom': 'calc(env(safe-area-inset-bottom) + 92px)',
            '--fab-bottom-md': 'calc(env(safe-area-inset-bottom) + 24px)',
            translate: `0 ${fabLift > 0 ? -(fabLift + 12) : 0}px`,
            transition:
              'translate 320ms cubic-bezier(0.22,1,0.36,1), transform 240ms cubic-bezier(0.32,0.72,0,1), opacity 180ms ease',
          } as React.CSSProperties
        }
      >
        <button
          type="button"
          aria-label="Add or change a goal"
          data-board-fab
          aria-expanded={showQuickAdd}
          tabIndex={fabHidden ? -1 : undefined}
          title="Add or change a goal"
          data-hint={webLayout || inlineAdd ? undefined : 'add-task'}
          onClick={() => {
            if (!user) {
              router.push('/login');
              return;
            }
            setQuickText('');
            setQuickDate(peekDate);
            setShowQuickAdd(true);
          }}
          className="grid h-16 w-[60px] touch-manipulation place-items-center rounded-full drop-shadow-[0_2px_1px_#1230104d] motion-safe:transition-transform hover:brightness-105 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <Icon name="chat" viewBox="17 14 102 108" className="size-full" />
        </button>
      </div>

      <SavedTaskIntroSheet
        open={savedIntroOpen}
        onClose={() => setSavedIntroOpen(false)}
      />

      <BacklogTray
        isOpen={isBacklogOpen}
        onClose={() => setIsBacklogOpen(false)}
        filters={filters}
        baseFilters={baseFilters}
        onChangeFilters={setFilters}
        filtersActive={filtersActive}
        activeFilterCount={activeFilterCount}
        onClearFilters={resetFilters}
        tasks={laterThisWeek.map((t) => ({ ...t, order: t.order || 0 }))}
        onGrab={() => {}}
        setCardRef={() => {}}
        activeDragId={null}
        onDoToday={(id) => {
          if (!user) {
            router.push('/login');
            return;
          }
          const item = laterThisWeek.find((t) => t.id === id);
          if (item) moveTaskToToday(item);
        }}
        onEdit={(id, text) => {
          if (!user) {
            router.push('/login');
            return;
          }
          editTask(id, text, true);
        }}
        onRemove={(id) => {
          if (!user) {
            router.push('/login');
            return;
          }
          deleteBacklogTask(id);
        }}
        userTags={tags}
      />
      <DayDragGhost />
    </main>
    </HomeBulkProvider>
    </DayDragProvider>
  );
}

function SelectDayTasksButton({ date }: { date: string }) {
  const tasks = useDayTasks(date);
  return <SelectTasksButton size="md" disabled={!tasks.some((t) => !t.completed)} />;
}

function HomeActivities({ children }: { children: React.ReactNode }) {
  const selecting = useSelectModeActive();
  return (
    <section aria-label="Rewards and activities" hidden={selecting} className={activityStyles.activities}>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Cinematic overlay: full-screen tap blocker + skip indicator       */
/* ------------------------------------------------------------------ */
function waitForSheetsClosed() {
  return new Promise<void>((resolve) => {
    const startedAt = performance.now();
    const check = () => {
      if (
        useSheetStore.getState().count === 0 ||
        performance.now() - startedAt > 1500
      ) {
        window.setTimeout(resolve, 240);
        return;
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}

const SPEED_HINT_KEY = 'frog:speedHintShown';
const SPEED_HINT_LIMIT = 3;

function CinematicOverlay({ onSkip }: Readonly<{ onSkip: () => void }>) {
  const [active, setActive] = React.useState(false);
  const [showHint, setShowHint] = React.useState(false);
  const { setSlotHint } = useNotification();

  React.useEffect(() => {
    let shown = 0;
    try {
      shown = Number(localStorage.getItem(SPEED_HINT_KEY)) || 0;
      if (shown < SPEED_HINT_LIMIT) {
        localStorage.setItem(SPEED_HINT_KEY, String(shown + 1));
      }
    } catch {}
    if (shown < SPEED_HINT_LIMIT) setShowHint(true);
  }, []);

  React.useEffect(() => {
    if (!showHint) return;
    setSlotHint(<SpeedHintContent active={active} />);
  }, [showHint, active, setSlotHint]);

  React.useEffect(() => () => setSlotHint(null), [setSlotHint]);

  const handleSkip = React.useCallback(() => {
    if (active) return;
    setActive(true);
    onSkip();
  }, [active, onSkip]);

  const handlePointerDown = React.useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const target = document
        .elementsFromPoint(e.clientX, e.clientY)
        .find(
          (el): el is HTMLElement =>
            el instanceof HTMLElement && el.hasAttribute('data-completion-target'),
        );
      if (target) {
        target.click();
        return;
      }
      handleSkip();
    },
    [handleSkip],
  );

  return (
    <>
      {/* Invisible full-screen tap target */}
      <button
        type="button"
        aria-label="Tap anywhere to fast-forward tongue animation"
        className="fixed inset-0 z-[55] cursor-default bg-transparent"
        onPointerDown={handlePointerDown}
      />

    </>
  );
}

function SpeedHintContent({ active }: { active: boolean }) {
  return (
    <>
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary ring-1 ring-primary/25"
        aria-hidden
      >
        {active ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M13 19V5l8 7-8 7z" fill="currentColor" />
            <path d="M3 19V5l8 7-8 7z" fill="currentColor" />
          </svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
            <path d="M5 3l14 9-14 9V3z" fill="currentColor" />
          </svg>
        )}
      </span>
      <span className="flex-1 select-none text-sm font-semibold text-foreground">
        {active ? 'x2 speed' : 'Tap anywhere to speed up'}
      </span>
    </>
  );
}

// Compact Header
function OverviewSectionHeader({
  icon,
  title,
  count,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  detail: string;
}) {
  return (
    <div className="flex items-center justify-between px-4 pt-1 pb-0">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <span className="flex items-center justify-center w-6 h-6 border rounded-full shadow-sm bg-card border-border/60 text-primary">
          {icon}
        </span>
        <span className="text-[12px] font-black">
          {title}
        </span>
      </div>
      <span className="text-[10px] font-bold text-muted-foreground/70">
        {count} {detail}
      </span>
    </div>
  );
}

// Helper component for add-only animation
// Helper component for add-only animation
function TaskCounter({
  count,
  pendingCount,
  isActive = false,
}: {
  count: number;
  pendingCount?: number;
  isActive?: boolean;
}) {
  const controls = useAnimation();
  const prevCount = React.useRef(count);

  React.useEffect(() => {
    if (count > prevCount.current) {
      // Only animate if count INCREASED
      controls.start({
        scale: [1, 1.35, 1],
        color: [
          'hsl(var(--muted-foreground))',
          'hsl(var(--primary))',
          'hsl(var(--muted-foreground))',
        ],
        transition: {
          duration: 0.3,
          ease: 'easeInOut',
        },
      });
    }
    prevCount.current = count;
  }, [count, controls]);

  if (count === 0 && (!pendingCount || pendingCount === 0)) return null;

  return (
    <div className="flex items-center -ml-0.5">
      {count > 0 && (
        <motion.span
          animate={controls}
          className={cn(
            'flex h-[17px] min-w-[17px] px-1 items-center justify-center rounded-full text-[9px] font-black leading-none tracking-normal pt-px transition-colors',
            isActive
              ? 'bg-primary/10 text-primary'
              : 'bg-muted text-muted-foreground/70',
          )}
        >
          {count}
        </motion.span>
      )}
      {(pendingCount ?? 0) > 0 && (
        <svg
          className="w-3.5 h-3.5 animate-spin text-muted-foreground/60"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          ></circle>
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          ></path>
        </svg>
      )}
    </div>
  );
}
