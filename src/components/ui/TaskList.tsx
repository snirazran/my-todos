import { useMediaQuery } from '@/hooks/useMediaQuery';
import { usePushGreeting } from '@/lib/notifications/pushGreeting';
import {
  Check,
  ChevronDown,
  Circle,
  EllipsisVertical,
  CalendarCheck,
  Filter,
  ListChecks,
  Plus,
  EyeOff,
} from 'lucide-react';
import Fly from '@/components/ui/fly';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/ui/Icon';
import { TaskMetaLine } from '@/components/ui/TaskMeta';
import { GoalArt } from './buddy/GoalArt';
import {
  HOME_CARD_RADIUS,
  HOME_CARD_SURFACE,
  OPEN_GOAL_FLY,
  OPEN_GOAL_SURFACE,
  OPEN_GOAL_TITLE,
  TASK_CARD_SURFACE,
  TASK_PADDING,
  TASK_TITLE,
} from '@/components/ui/taskSurfaces';
import { StepsChip, StepsStrip } from '@/components/ui/TaskSteps';
import {
  hapticGrab,
  hapticImpact,
  hapticSuccess,
  hapticTick,
} from '@/lib/haptics';
import { playSuccess, playTick } from '@/lib/catchSounds';
import { useTaskTimerPhase } from '@/hooks/useTaskTimerPhase';
import { emitCampaignTrigger } from '@/lib/campaigns/orchestrator';
import {
  AnimatePresence,
  motion,
  PanInfo,
  useIsPresent,
  usePresence,
  useMotionValue,
  useTransform,
  animate,
} from 'framer-motion';
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import {
  captureListFlip,
  hasPendingFreshTasks,
  isFreshTask,
  playListFlip,
  playTaskEntrance,
  revealRows,
  type FlipSnapshot,
} from '@/lib/taskEntrance';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { addDays, todayYmd, type Task as BoardTask } from '@/components/board/helpers';
import { SelectRowOverlay, useHomeSelection, useSelectModeActive } from '@/components/home/HomeBulk';
import { AddTaskComposerRow } from '@/components/ui/AddTaskComposerRow';
import {
  startPeekGrab,
  useDayDrag,
  useDayDragValue,
  landOverlay,
  useDraggingFromDay,
  useDropLanded,
  useTodayDropGap,
} from '@/components/home/DayDrag';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragEndEvent,
  DragMoveEvent,
  DragOverEvent,
  DragStartEvent,
  TouchSensor,
  Modifier,
  MeasuringStrategy,
  DragOverlay,
  type DropAnimationFunction,
  defaultDropAnimationSideEffects,
  type CollisionDetection,
  type DropAnimation,
} from '@dnd-kit/core';
import {
  restrictToVerticalAxis,
  restrictToParentElement,
} from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  defaultAnimateLayoutChanges,
  type AnimateLayoutChanges,
} from '@dnd-kit/sortable';
import { DeleteDialog } from '@/components/ui/DeleteDialog';
import { AddTaskButton } from '@/components/ui/AddTaskButton';
import TaskMenu from '../board/TaskMenu';
import TaskDetailSheet from '../board/TaskDetailSheet';
import { EditScopeDialog } from '../board/EditScopeDialog';
import TagsPopup from '@/components/ui/TagsPopup';
import {
  SectionEditorSheet,
  SectionsManagerSheet,
} from '@/components/ui/SectionEditorSheet';
import { EditTaskDialog } from '@/components/ui/EditTaskDialog';
import { TimePopup } from '@/components/ui/TimePopup';
import { BuddyLine } from '@/components/ui/BuddyBadge';
import {
  FocusNudge,
  FOCUS_NUDGE_MINUTES,
  useFocusNudge,
} from '@/components/ui/FocusNudge';
import { checklistPayout, type ChecklistItem } from '@/lib/checklist';
import {
  matchesTaskFilters,
  sortTasks,
  type TaskFilters,
} from '@/lib/taskFilters';
import { FilteredEmptyState } from '@/components/ui/TaskFilterBar';
import { useNotification } from '@/components/providers/NotificationProvider';
import { useUIStore } from '@/lib/uiStore';
import { guideById } from '@/lib/hints/guides';
import { format } from 'date-fns';
import {
  DONE_TOAST_CELEBRATION_MS,
  DONE_TOAST_MS,
  TaskDoneToast,
  usePreloadDoneToastFrog,
} from '@/components/ui/TaskDoneToast';
import { buildDoneMoment, friendlyFirstName } from '@/lib/taskDoneMoments';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';

interface Task {
  id: string;
  text: string;
  completed: boolean;
  order?: number;
  type?: 'regular' | 'weekly' | 'backlog';
  origin?: 'regular' | 'weekly' | 'backlog';
  kind?: 'regular' | 'weekly' | 'backlog';
  tags?: string[];
  notes?: string;
  checklist?: ChecklistItem[];
  repeatMode?:
    | 'none'
    | 'daily'
    | 'weekdays'
    | 'weekend'
    | 'weekly'
    | 'monthly'
    | 'custom';
  repeatGroupId?: string;
  dayOfWeek?: number;
  frogodoroSession?: {
    date: string;
    focusTime: number;
    breakTime: number;
  } | null;
  calendarEventId?: string;
  startTime?: string;
  endTime?: string;
  reminder?: string;
  completedDates?: string[];
  /** Consecutive-completion streak for a repeating task, as of today. */
  streak?: number;
  /** Flies ticking this row would pay right now, streak rate included. */
  missedRun?: number;
  flyWorth?: number;
  isStarter?: boolean;
  sectionId?: string | null;
}

export interface TaskListSection {
  id: string;
  name: string;
  order: number;
  collapsed: boolean;
  tagIds?: string[];
}

const SECTION_PREFIX = 'section:';
const EMPTY_SLOT_PREFIX = 'empty:';
const emptySlotId = (id: string) => `${EMPTY_SLOT_PREFIX}${id}`;
const sectionIdFromEmptySlot = (id: string | number) =>
  typeof id === 'string' && id.startsWith(EMPTY_SLOT_PREFIX)
    ? id.slice(EMPTY_SLOT_PREFIX.length)
    : null;
const sectionSortableId = (id: string) => `${SECTION_PREFIX}${id}`;
const sectionIdFromSortable = (id: string | number) =>
  typeof id === 'string' && id.startsWith(SECTION_PREFIX)
    ? id.slice(SECTION_PREFIX.length)
    : null;

type ListRow =
  | { kind: 'task'; task: Task }
  | { kind: 'header'; section: TaskListSection; count: number; doneCount: number };

let flipOwnsLayout = false;
const revealingRowIds = new Set<string>();

const animateLayoutChanges: AnimateLayoutChanges = (args) =>
  args.isSorting || args.wasDragging
    ? defaultAnimateLayoutChanges(args)
    : !flipOwnsLayout && !hasPendingFreshTasks();

const pointerMidpointCollision: CollisionDetection = (args) => {
  const {
    active,
    collisionRect,
    droppableContainers,
    droppableRects,
    pointerCoordinates,
  } = args;
  const probeY = collisionRect
    ? collisionRect.top + collisionRect.height / 2
    : pointerCoordinates?.y;
  if (probeY == null) return closestCenter(args);

  for (const slot of droppableContainers) {
    const sectionId = sectionIdFromEmptySlot(slot.id);
    if (!sectionId || slot.disabled) continue;
    const header = droppableRects.get(sectionSortableId(sectionId));
    const slotRect = droppableRects.get(slot.id);
    if (!header || !slotRect) continue;
    if (
      probeY >= header.bottom - slotRect.height - 12 &&
      probeY <= header.bottom + 12
    ) {
      return [{ id: slot.id, data: { droppableContainer: slot } }];
    }
  }

  const rows = droppableContainers
    .filter(
      (c) =>
        !c.disabled &&
        sectionIdFromEmptySlot(c.id) === null &&
        droppableRects.get(c.id),
    )
    .map((c) => ({ container: c, rect: droppableRects.get(c.id)! }))
    .sort((a, b) => a.rect.top - b.rect.top);

  if (rows.length === 0) return [];

  const passed = rows.filter(
    (r) =>
      r.container.id !== active.id &&
      probeY > r.rect.top + r.rect.height / 2,
  ).length;
  const hit = rows[Math.min(passed, rows.length - 1)];

  return [{ id: hit.container.id, data: { droppableContainer: hit.container } }];
};

const SWIPE_ACTION_WIDTH = 88;
const SWIPE_SNAP_THRESHOLD = 32;
const SWIPE_COMMIT_X = SWIPE_ACTION_WIDTH + 40;
const SWIPE_SPRING = { type: 'spring' as const, stiffness: 900, damping: 80, mass: 1 };
const SWIPE_MAX_RELEASE_VELOCITY = 1500;
const TASK_CARD_GAP = 'pb-2.5';
type TodayGroupGrab = (task: Task, x: number, y: number, el: HTMLElement) => void;
const TodayGroupGrabContext = React.createContext<TodayGroupGrab | null>(null);
const LIFT_COLLAPSE =
  'grid-template-rows 240ms cubic-bezier(0.25, 1, 0.5, 1), padding 240ms cubic-bezier(0.25, 1, 0.5, 1), opacity 160ms ease-out, margin 180ms cubic-bezier(0.25, 1, 0.5, 1)';

const SORT_TRANSITION = {
  duration: 240,
  easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
};

const DROP_ANIMATION: DropAnimation = {
  duration: 240,
  easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)',
  sideEffects: (params) => {
    params.dragOverlay.node
      .querySelector<HTMLElement>('[data-drag-lift]')
      ?.setAttribute('data-dropping', 'true');
    return defaultDropAnimationSideEffects({
      styles: { active: { opacity: '0' } },
    })(params);
  },
};

function TaskDragPreview({
  task,
  tags,
}: {
  task: Task;
  tags: { id: string; name: string; color: string }[];
}) {
  const steps = task.checklist ?? [];
  const stepsDone = steps.filter((step) => step.done).length;
  return (
    <div className={`h-full w-full ${TASK_CARD_GAP}`}>
    <div
      data-drag-lift
      data-tilt
      className={`relative flex h-full w-full items-center gap-3 narrow:gap-2 overflow-hidden ${TASK_PADDING} ${OPEN_GOAL_SURFACE}`}
    >
      <GoalArt text={task.text} taskRow />
      <span className="min-w-0 flex-1">
        <span className={OPEN_GOAL_TITLE}>
          {task.text}
        </span>
        <TaskMetaLine
          tags={tags}
          startTime={task.startTime}
          endTime={task.endTime}
          streak={task.streak ?? 0}
          trailing={
            steps.length > 0 ? (
              <StepsChip done={stepsDone} total={steps.length} />
            ) : undefined
          }
        />
        <BuddyLine
          className="mt-0.5"
          taskId={task.id}
          date={new Intl.DateTimeFormat('en-CA').format(new Date())}
        />
      </span>
      <span className={`grid h-11 w-11 shrink-0 place-items-center md:h-12 md:w-12 ${OPEN_GOAL_FLY}`}>
        <Fly size={40} y={-3} paused interactive={false} alwaysPlay />
      </span>
    </div>
    </div>
  );
}

function SectionDragPreview({ name }: { name: string }) {
  return (
    <div className="h-full w-full pt-3">
    <div
      data-drag-lift
      className={`relative flex h-full w-full items-center gap-2 pl-3.5 pr-3 md:pl-4 ${HOME_CARD_SURFACE}`}
    >
      <span className="min-w-0 truncate text-[16px] font-black tracking-tight text-foreground md:text-[17px]">
        {name}
      </span>
      <span className="grid h-6 w-5 shrink-0 place-items-center text-muted-foreground/60">
        <ChevronDown className="h-4 w-4" strokeWidth={3} />
      </span>
    </div>
    </div>
  );
}

interface SortableTaskItemProps {
  completionHeight?: number;
  lastOpenGoal?: boolean;
  dropGapOff?: boolean;
  task: Task;
  isDone: boolean;
  isMenuOpen: boolean;
  isExitingLater: boolean;
  renderBullet?: (task: Task, isVisuallyDone: boolean, paused: boolean) => React.ReactNode;
  handleTaskToggle: (
    task: Task,
    forceState?: boolean,
    skipDelay?: boolean,
  ) => void;
  onMenuOpen: (e: React.MouseEvent<HTMLButtonElement>, task: Task) => void;
  getTagDetails: (
    tagId: string,
  ) => { id: string; name: string; color: string } | undefined;
  isDragDisabled?: boolean;
  isWeekly?: boolean;
  disableLayout?: boolean;
  onDoLater?: (task: Task) => void;
  onSkipToday?: (task: Task) => void;
  isGuest?: boolean;
  isGlowActive?: boolean;
  isSortDragging?: boolean;
  onStartTimer?: (
    task: Task,
    opts?: { autoStart?: boolean; minutes?: number },
  ) => void;
  onOpenDetail?: (task: Task) => void;
  onToggleChecklistItem?: (task: Task, itemId: string) => void;
  stepsOpen?: boolean;
  onToggleSteps?: () => void;
  paused?: boolean;
  hintPeekPrimary?: boolean;
  isDesktop?: boolean;
  isNextTimed?: boolean;
  showFocusNudge?: boolean;
  onAcceptFocusNudge?: () => void;
  onDismissFocusNudge?: () => void;
}

const clockMinutes = (hhmm?: string): number | null => {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

type TaskRowBodyProps = SortableTaskItemProps & {
  isDragging: boolean;
  onSwipeOpenChange: (open: boolean) => void;
};

type SlotPreviewProps = {
  previewShift?: number;
  hidePreviewHole?: boolean;
};

const SORT_TRANSITION_CSS = `transform ${SORT_TRANSITION.duration}ms ${SORT_TRANSITION.easing}`;
const COMPLETION_GRACE_MS = 3000;
const COMPLETION_SLIDE = { duration: 280, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' };
const COMPLETED_COLLAPSE_MS = 300;
const COMPLETED_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function previewTransform(
  transform: { x: number; y: number } | null,
  shift: number | undefined,
) {
  if (shift === undefined) return pixelSnappedTranslate(transform);
  return `translate3d(0, ${Math.round((transform?.y ?? 0) + shift)}px, 0)`;
}

const TaskRowBody = React.memo(function TaskRowBody(
    {
      task,
      isDone,
      completionHeight,
      lastOpenGoal,
      isMenuOpen,
      isExitingLater,
      renderBullet,
      handleTaskToggle,
      onMenuOpen,
      getTagDetails,
      isDragDisabled,
      isWeekly,
      disableLayout,
      onDoLater,
      onSkipToday,
      isGlowActive,
      isSortDragging,
      onStartTimer,
      onOpenDetail,
      onToggleChecklistItem,
      stepsOpen = false,
      onToggleSteps,
      paused = false,
      hintPeekPrimary = false,
      isGuest = false,
      isDesktop = false,
      isNextTimed = false,
      showFocusNudge = false,
      onAcceptFocusNudge,
      onDismissFocusNudge,
      isDragging,
      onSwipeOpenChange,
    }: TaskRowBodyProps,
  ) {
    const [skipMountFade] = useState(
      () => revealingRowIds.has(task.id) || isFreshTask(task.id),
    );
    const checklist = task.checklist ?? [];
    const checklistPayoutState = React.useMemo(
      () => checklistPayout(checklist),
      [checklist],
    );

    const metaTags = (task.tags ?? [])
      .map((tagId) => getTagDetails(tagId))
      .filter((tag): tag is NonNullable<typeof tag> => !!tag);
    const focusSecondsToday = task.frogodoroSession?.focusTime ?? 0;
    const renderMeta = (trailing?: React.ReactNode) => (
      <TaskMetaLine
        tags={metaTags}
        startTime={task.startTime}
        endTime={task.endTime}
        isNext={isNextTimed}
        isDone={isDone}
        activePhase={!isDone && timerPhase ? timerPhase : null}
        fromCalendar={!!task.calendarEventId}
        focusSeconds={focusSecondsToday}
        streak={isDone ? 0 : task.streak ?? 0}
        trailing={trailing}
      />
    );

    // Signed-in users page through days across the entire list. Task actions
    // live in the detail sheet. Guests have no date pager, so keep their trays.
    const cardSwipe = isGuest && !isDesktop && !isDone;
    const [openSide, setOpenSide] = useState<'timer' | 'secondary' | null>(null);
    const isOpen = openSide !== null;
    const [isSwiping, setIsSwiping] = useState(false);
    const isDraggingRef = React.useRef(false);
    const hasActionTriggeredRef = React.useRef(false);
    const dragStartSideRef = React.useRef<'timer' | 'secondary' | null>(null);
    const actionBlockTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );
    const containerRef = React.useRef<HTMLDivElement>(null);
    const [isHovered, setIsHovered] = useState(false);
    const [swipeBlocked, setSwipeBlocked] = useState(false);
    // Axis framer locked the swipe to ('x' once a horizontal swipe is committed).
    // Used to block native vertical scroll for the rest of the gesture.
    const lockedAxisRef = React.useRef<'x' | 'y' | null>(null);

    const bulletContent = React.useMemo(
      () => renderBullet ? renderBullet(task, false, paused) : null,
      [task.id, task.completed, paused, renderBullet],
    );

    const timerPhase = useTaskTimerPhase(task.id);

    const wasDoneRef = React.useRef(isDone);
    useEffect(() => {
      if (
        isDone &&
        !wasDoneRef.current &&
        containerRef.current &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        try {
          containerRef.current.animate(
            [
              { transform: 'scale(1)' },
              { transform: 'scale(0.972)', offset: 0.4 },
              { transform: 'scale(1.006)', offset: 0.75 },
              { transform: 'scale(1)' },
            ],
            { duration: 320, easing: 'ease-out', composite: 'add' },
          );
        } catch {
          // ignore
        }
      }
      wasDoneRef.current = isDone;
    }, [isDone]);

    // Motion Values for Swipe
    const x = useMotionValue(0);
    const isRepeating =
      !!isWeekly ||
      !!task.repeatGroupId ||
      (!!task.repeatMode && task.repeatMode !== 'none');
    const secondaryAction = isRepeating
      ? onSkipToday
      : task.isStarter
        ? undefined
        : onDoLater;
    const secondaryLabel = isRepeating ? 'Skip today' : 'Save later';

    const [rowWidth, setRowWidth] = useState(360);
    useEffect(() => {
      const el = containerRef.current;
      if (!el || !cardSwipe) return;
      const measure = () => setRowWidth(el.offsetWidth || 360);
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }, [cardSwipe]);
    const commitX = Math.max(SWIPE_COMMIT_X, Math.round(rowWidth * 0.5));
    const commitXRef = React.useRef(commitX);
    commitXRef.current = commitX;

    const pastCommitRef = React.useRef(false);
    useEffect(() => {
      const unsub = x.on('change', (v) => {
        const past = Math.abs(v) >= commitXRef.current;
        if (isDraggingRef.current && past !== pastCommitRef.current) {
          if (past) hapticImpact();
          else hapticTick();
        }
        pastCommitRef.current = past;
      });
      return unsub;
    }, [x]);

    const snapSwipe = React.useCallback(
      (side: 'timer' | 'secondary' | null, velocity = 0) => {
        setOpenSide(side);
        const target =
          side === 'timer'
            ? SWIPE_ACTION_WIDTH
            : side === 'secondary'
              ? -SWIPE_ACTION_WIDTH
              : 0;
        animate(x, target, { ...SWIPE_SPRING, velocity });
      },
      [x],
    );

    // Once a horizontal swipe is locked, block the browser's native vertical
    // scroll for the rest of the gesture. framer's drag='x' sets
    // touch-action:pan-y, which otherwise lets a vertical move scroll the list
    // and release the swipe mid-motion (inconsistently). A non-passive
    // touchmove preventDefault makes it deterministic.
    useEffect(() => {
      const el = containerRef.current;
      if (!el || !cardSwipe) return;
      const onTouchMove = (e: TouchEvent) => {
        if (lockedAxisRef.current === 'x') e.preventDefault();
      };
      el.addEventListener('touchmove', onTouchMove, { passive: false });
      return () => el.removeEventListener('touchmove', onTouchMove);
    }, [cardSwipe]);

    useEffect(() => {
      onSwipeOpenChange(isOpen);
    }, [isOpen, onSwipeOpenChange]);
    const showSwipeActions =
      cardSwipe && !isDragging && !isSortDragging && !isExitingLater;

    const activeHint = useUIStore((s) => s.activeHint);
    const hintBeat = activeHint
      ? (guideById(activeHint.guideId)?.beats[activeHint.beatIndex] ?? null)
      : null;
    const hintStepKey = activeHint
      ? `${activeHint.runId}:${activeHint.guideId}:${activeHint.beatIndex}`
      : null;
    const hintPeekTarget =
      cardSwipe && hintBeat?.show === 'row-peek' && hintPeekPrimary;
    const hintRowGlow = hintPeekTarget && hintBeat?.scope === 'tagged';

    // Demo nudge: slide the row right with the same motion value the real
    // swipe uses, so the Focus action genuinely peeks out and a user grab at
    // any moment takes over from the current position. First touch on the
    // row retires the demo for this hint step.
    const peekRetiredRef = React.useRef<string | null>(null);
    useEffect(() => {
      if (!hintPeekTarget || !hintStepKey || !onStartTimer) return;
      if (isDesktop || isOpen || isDragging || isSortDragging || isExitingLater || swipeBlocked) {
        return;
      }
      if (peekRetiredRef.current === hintStepKey) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      let cancelled = false;
      let controls: ReturnType<typeof animate> | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const loop = () => {
        if (cancelled) return;
        setIsSwiping(true);
        controls = animate(x, 52, { type: 'spring', stiffness: 320, damping: 26 });
        timer = setTimeout(() => {
          if (cancelled) return;
          controls = animate(x, 0, SWIPE_SPRING);
          timer = setTimeout(() => {
            if (cancelled) return;
            if (!isDraggingRef.current) setIsSwiping(false);
            timer = setTimeout(loop, 2200);
          }, 420);
        }, 700);
      };
      timer = setTimeout(loop, 400);

      const el = containerRef.current;
      const onPointerDown = () => {
        cancelled = true;
        peekRetiredRef.current = hintStepKey;
        if (timer) clearTimeout(timer);
        controls?.stop();
        controls = animate(x, 0, SWIPE_SPRING);
      };
      el?.addEventListener('pointerdown', onPointerDown);

      return () => {
        cancelled = true;
        if (timer) clearTimeout(timer);
        controls?.stop();
        el?.removeEventListener('pointerdown', onPointerDown);
        if (!isDraggingRef.current) {
          if (x.get() !== 0) animate(x, 0, SWIPE_SPRING);
          setIsSwiping(false);
        }
      };
    }, [
      hintPeekTarget,
      hintStepKey,
      onStartTimer,
      isDesktop,
      isOpen,
      isDragging,
      isSortDragging,
      isExitingLater,
      swipeBlocked,
      x,
    ]);

    // Clear hover state and reset swipe position when any sort drag starts
    useEffect(() => {
      if (isDragging || isSortDragging) {
        setSwipeBlocked(true);
        setIsHovered(false);
        setOpenSide(null);
        x.set(0);
      } else if (swipeBlocked) {
        const timer = setTimeout(() => setSwipeBlocked(false), 200);
        return () => clearTimeout(timer);
      }
    }, [isDragging, isSortDragging, swipeBlocked, x]);

    // Transform values based on drag position x. Releasing only reveals the
    // corresponding action; the user must tap the button to run it.
    const timerActionOpacity = useTransform(x, [0, 25], [0, 1]);
    const timerTrayWidth = useTransform(x, (v) => Math.max(0, v));
    const secondaryTrayWidth = useTransform(x, (v) => Math.max(0, -v));
    const secondaryActionOpacity = useTransform(x, [-25, 0], [1, 0]);

    useEffect(() => {
      if (!cardSwipe) {
        if (isOpen) snapSwipe(null);
        return;
      }
      const handleOtherSwipe = (e: Event) => {
        const detail = (e as CustomEvent).detail;
        if (detail.id !== task.id) {
          snapSwipe(null);
        }
      };

      // Global click listener to close on outside click
      const handleGlobalClick = (e: MouseEvent) => {
        if (!isOpen) return;

        // If clicking inside THIS task's actions or card, don't close via this handler
        if (
          containerRef.current &&
          containerRef.current.contains(e.target as Node)
        ) {
          return;
        }

        snapSwipe(null);
      };

      window.addEventListener('task-swipe-open', handleOtherSwipe);

      // Only attach click listener if open, using capture to ensure we get it
      if (isOpen) {
        window.addEventListener('click', handleGlobalClick, { capture: true });

        // Also close on scroll
        const handleScroll = () => {
          snapSwipe(null);
        };
        window.addEventListener('scroll', handleScroll, {
          capture: true,
          passive: true,
        });

        return () => {
          window.removeEventListener('task-swipe-open', handleOtherSwipe);
          window.removeEventListener('click', handleGlobalClick, {
            capture: true,
          });
          window.removeEventListener('scroll', handleScroll, { capture: true });
        };
      }

      return () => {
        window.removeEventListener('task-swipe-open', handleOtherSwipe);
      };
    }, [cardSwipe, task.id, isOpen, snapSwipe]);

    useEffect(() => {
      return () => {
        if (actionBlockTimeoutRef.current) {
          clearTimeout(actionBlockTimeoutRef.current);
        }
      };
    }, []);

    const pressPointRef = React.useRef<{ x: number; y: number } | null>(null);

    const blockImmediatePostSwipeClick = () => {
      hasActionTriggeredRef.current = true;
      if (actionBlockTimeoutRef.current) {
        clearTimeout(actionBlockTimeoutRef.current);
      }
      actionBlockTimeoutRef.current = setTimeout(() => {
        hasActionTriggeredRef.current = false;
        actionBlockTimeoutRef.current = null;
      }, 250);
    };

    const handleDragStart = () => {
      isDraggingRef.current = true;
      setIsSwiping(true);
      lockedAxisRef.current = null;
      dragStartSideRef.current = openSide;
      window.dispatchEvent(
        new CustomEvent('task-swipe-open', { detail: { id: task.id } }),
      );
    };

    const handleDragEnd = (_: any, info: PanInfo) => {
      lockedAxisRef.current = null;
      // Small delay to prevent click triggering immediately after swipe
      setTimeout(() => {
        isDraggingRef.current = false;
        setIsSwiping(false);
      }, 100);

      // If a sort (vertical) drag was active, ignore horizontal swipe result
      if (swipeBlocked) {
        snapSwipe(null);
        return;
      }

      const projectedX = x.get() + info.velocity.x * 0.06;
      const releaseVelocity = Math.max(
        -SWIPE_MAX_RELEASE_VELOCITY,
        Math.min(SWIPE_MAX_RELEASE_VELOCITY, info.velocity.x),
      );
      const startSide = dragStartSideRef.current;
      dragStartSideRef.current = null;

      // A swipe held past the commit threshold runs the action directly on
      // release — no second tap needed. Short swipes still just reveal.
      // It opens the timer rather than starting one: how long to focus is a
      // decision, and a swipe must never commit you to the last length used.
      if (x.get() >= commitXRef.current && onStartTimer && !isDone) {
        blockImmediatePostSwipeClick();
        snapSwipe(null);
        onStartTimer(task);
        return;
      }
      if (x.get() <= -commitXRef.current && secondaryAction && !isDone) {
        blockImmediatePostSwipeClick();
        snapSwipe(null);
        secondaryAction(task);
        return;
      }

      // Closing an open tray cannot cross through zero and open the opposite
      // tray during the same gesture.
      if (startSide === 'timer') {
        blockImmediatePostSwipeClick();
        snapSwipe(
          projectedX > SWIPE_SNAP_THRESHOLD && onStartTimer && !isDone
            ? 'timer'
            : null,
          releaseVelocity,
        );
      } else if (startSide === 'secondary') {
        blockImmediatePostSwipeClick();
        snapSwipe(
          projectedX < -SWIPE_SNAP_THRESHOLD && secondaryAction && !isDone
            ? 'secondary'
            : null,
          releaseVelocity,
        );
      } else if (
        projectedX > SWIPE_SNAP_THRESHOLD &&
        onStartTimer &&
        !isDone
      ) {
        blockImmediatePostSwipeClick();
        snapSwipe('timer', releaseVelocity);
      } else if (
        projectedX < -SWIPE_SNAP_THRESHOLD &&
        secondaryAction &&
        !isDone
      ) {
        blockImmediatePostSwipeClick();
        snapSwipe('secondary', releaseVelocity);
      } else {
        snapSwipe(null, releaseVelocity);
      }
    };

    const handleTimerAction = (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      if (!onStartTimer || isDone) return;
      blockImmediatePostSwipeClick();
      snapSwipe(null);
      onStartTimer(task);
    };

    const handleSecondaryAction = (
      event: React.MouseEvent<HTMLButtonElement>,
    ) => {
      event.stopPropagation();
      if (!secondaryAction || isDone) return;
      blockImmediatePostSwipeClick();
      snapSwipe(null);
      secondaryAction(task);
    };

    const handleCardClick = (e: React.MouseEvent) => {
      if (isDraggingRef.current) return;
      if (performance.now() - lastSortDragAt < 400) return;
      const press = pressPointRef.current;
      pressPointRef.current = null;
      if (
        press &&
        Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP_PX
      )
        return;
      if (isExitingLater || hasActionTriggeredRef.current) return;

      if (isOpen) {
        snapSwipe(null);
        return;
      }
      // Clicking the row body opens the detail card; only the fly/circle on the
      // right toggles completion.
      onOpenDetail?.(task);
    };

    return (
      <motion.div
        ref={containerRef}
        data-task-card
        style={{ overflow: isDragging ? 'visible' : 'hidden' }}
        className={`relative w-full ${isDragging ? `${HOME_CARD_RADIUS} bg-muted/60` : isDone ? TASK_CARD_SURFACE : OPEN_GOAL_SURFACE} ${lastOpenGoal && !isDragging ? 'ring-2 ring-primary/55' : ''} ${hintRowGlow ? 'hint-row-glow' : ''}`}
        initial={skipMountFade ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ opacity: { duration: 0.2, ease: 'easeOut' } }}
      >
        <motion.div
          layout={false}
          initial={skipMountFade ? false : { opacity: 0 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{
            layout: { duration: 0.25, ease: [0.25, 0.1, 0.25, 1] },
            opacity: { duration: 0.2, ease: 'easeOut', delay: 0.15 },
          }}
          className={`group relative w-full ${isDragging ? 'invisible' : isExitingLater ? 'overflow-visible shadow-none' : isGlowActive && !isDone ? 'overflow-visible shadow-none' : isOpen || isSwiping ? 'overflow-hidden shadow-none' : 'overflow-hidden'} ${isExitingLater ? 'will-change-transform' : ''}`}
        >
          {/* Swipe actions stay behind the row until the drag snaps open. A
              swipe never performs an action by itself. */}
          {onStartTimer && !isDone && showSwipeActions && (
            <motion.button
              type="button"
              aria-label={`Start focus timer for ${task.text}`}
              aria-hidden={openSide !== 'timer'}
              tabIndex={openSide === 'timer' ? 0 : -1}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={handleTimerAction}
              style={{ width: timerTrayWidth }}
              className="absolute inset-y-0 left-0 flex items-center justify-center overflow-hidden bg-[#447d3f] text-white"
            >
              <motion.span
                className="flex w-[88px] shrink-0 flex-col items-center justify-center gap-0.5"
                style={{ opacity: timerActionOpacity }}
              >
                <Icon name="clock" className="-mb-1 h-10 w-10 drop-shadow-sm" />
                <span className="text-[12px] font-black tracking-wide">
                  Focus
                </span>
              </motion.span>
            </motion.button>
          )}

          {secondaryAction && !isDone && showSwipeActions && (
            <motion.button
              type="button"
              aria-label={
                isRepeating
                  ? `Skip ${task.text} today`
                  : `Save ${task.text} for later`
              }
              aria-hidden={openSide !== 'secondary'}
              tabIndex={openSide === 'secondary' ? 0 : -1}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={handleSecondaryAction}
              style={{ width: secondaryTrayWidth }}
              className={`absolute inset-y-0 right-0 flex items-center justify-center overflow-hidden text-white ${
                isRepeating ? 'bg-slate-500' : 'bg-amber-500'
              }`}
            >
              <motion.span
                className="flex w-[88px] shrink-0 flex-col items-center justify-center gap-1"
                style={{ opacity: secondaryActionOpacity }}
              >
                {isRepeating ? (
                  <EyeOff className="h-6 w-6" strokeWidth={2.75} />
                ) : (
                  <Icon name="saved" className="h-8 w-8" />
                )}
                <span className="text-[12px] font-black tracking-wide">
                  {secondaryLabel}
                </span>
              </motion.span>
            </motion.button>
          )}

          {/* Foreground Card (Swipeable) */}
          <motion.div
            data-card-swipe={cardSwipe ? '' : undefined}
            drag={cardSwipe && !isDragging && !swipeBlocked ? 'x' : false}
            dragListener={cardSwipe && !isDragging}
            dragDirectionLock={true} // Lock direction to prevent accidental diagonal swipes
            onDirectionLock={(axis) => {
              lockedAxisRef.current = axis;
            }}
            dragConstraints={{
              left:
                openSide === 'timer'
                  ? 0
                  : secondaryAction && !isDone
                    ? -(rowWidth - 24)
                    : 0,
              right:
                openSide === 'secondary'
                  ? 0
                  : onStartTimer && !isDone
                    ? rowWidth - 24
                    : 0,
            }}
            dragElastic={{
              right: onStartTimer && !isDone ? 0.12 : 0.04,
              left: secondaryAction && !isDone ? 0.12 : 0.04,
            }}
            dragMomentum={false}
            data-tongue-tug
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            // Hover handlers for robust desktop behavior
            onMouseEnter={() => isDesktop && !isDragging && setIsHovered(true)}
            onMouseLeave={() => isDesktop && setIsHovered(false)}
            initial={false}
            animate={
              isExitingLater ? { x: isDesktop ? 800 : 450 } : undefined
            }
            style={{
              x: x,
              minHeight: completionHeight,
              cursor: 'pointer',
              willChange: isExitingLater ? 'transform' : 'auto',
            }}
            transition={
              isExitingLater
                ? {
                    type: 'tween',
                    duration: 0.8,
                    ease: [0.22, 1, 0.36, 1],
                  }
                : SWIPE_SPRING
            }
            className={`
              relative flex w-full flex-col ${TASK_PADDING}
              ${HOME_CARD_RADIUS}
              transition-[box-shadow,background-color] duration-200
              bg-[hsl(var(--card-raised))]
              shadow-none
              ${isHovered && isDesktop && !isDone ? 'bg-muted/40' : ''}
              ${
                isGlowActive && !isDone
                  ? 'ring-2 ring-inset ring-primary'
                  : ''
              }

              select-none active:bg-muted/50
              has-[[data-completion-target]:active]:bg-[hsl(var(--card-raised))]
              ${isDragging ? 'z-[100] opacity-100 ring-2 ring-primary/40' : ''}
              ${isDone && !isDragging && isHovered && isDesktop ? 'bg-muted/40' : ''}
              cursor-pointer
            `}
            // Note: We are using 'style' prop for x motion value to avoid re-renders
            // combined with the style object above, so we pass x via the style prop on the motion component directly
            onPointerDownCapture={(e) => {
              pressPointRef.current = { x: e.clientX, y: e.clientY };
            }}
            onClick={handleCardClick}
          >
            {/* Glow Animation Overlay */}
            {isGlowActive && !isDone && (
              <div
                className="absolute inset-0 z-0 pointer-events-none bg-gradient-to-r from-transparent via-primary/10 to-transparent animate-shimmer"
                style={{ backgroundSize: '200% 100%' }}
              />
            )}

            {/* Offset expanded steps by the art and gap so they span the full card. */}
            <div className={`relative z-10 flex w-full gap-3 narrow:gap-2 ${checklist.length
              ? 'items-start [container-type:inline-size] [&_[data-step-list]]:w-[100cqi] [&_[data-step-list]]:-ml-14 narrow:[&_[data-step-list]]:-ml-11'
              : 'items-center'}`}>
            {/* Visual grab affordance. The full row remains the sortable
                activator so vertical movement is measured correctly. */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -left-3.5 top-0 bottom-0 z-10 hidden w-3.5 items-center justify-center transition-opacity md:-left-4 md:flex md:w-4 ${isDragging ? 'text-primary opacity-100' : 'text-muted-foreground/50 opacity-0 md:group-hover:opacity-100'}`}
            >
              <EllipsisVertical className="h-4 w-4" />
            </div>

            {/* The row opens details. Only the fly toggles completion. */}
            <GoalArt text={task.text} taskRow />
            <div
              className="relative z-10 min-w-0 flex-1 self-center"
            >
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span
                    className={`${isDone ? TASK_TITLE : OPEN_GOAL_TITLE} line-through decoration-2 transition-[color,text-decoration-color] duration-300 ${
                      isDone
                        ? 'text-muted-foreground decoration-muted-foreground/60'
                        : 'decoration-transparent'
                    }`}
                  >
                    {task.text}
                  </span>
                </span>
                {checklist.length > 0 ? (
                  <StepsStrip
                    taskText={task.text}
                    items={checklistPayoutState.items}
                    doneCount={checklistPayoutState.doneCount}
                    open={stepsOpen}
                    isDone={isDone}
                    onToggleOpen={() => {
                      hapticTick();
                      onToggleSteps?.();
                    }}
                    onToggleItem={
                      onToggleChecklistItem
                        ? (itemId) => onToggleChecklistItem(task, itemId)
                        : undefined
                    }
                    renderMeta={(chip) => renderMeta(chip)}
                  />
                ) : (
                  renderMeta()
                )}

                <BuddyLine
                  className="mt-0.5"
                  taskId={task.id}
                  isDone={isDone}
                  date={new Intl.DateTimeFormat('en-CA').format(new Date())}
                />
                {showFocusNudge && !isDone && onStartTimer && (
                  <FocusNudge
                    className="mt-1"
                    onAccept={() => {
                      onAcceptFocusNudge?.();
                      onStartTimer(task, {
                        autoStart: true,
                        minutes: FOCUS_NUDGE_MINUTES,
                      });
                    }}
                    onDismiss={() => onDismissFocusNudge?.()}
                  />
                )}
            </div>

            {isDesktop &&
              !isDone &&
              ((onStartTimer && !task.isStarter) || secondaryAction) && (
              <div
                className={`relative z-10 hidden flex-shrink-0 items-center gap-0.5 md:flex transition-[opacity,transform] duration-200 ease-out ${
                  isHovered && !isDragging
                    ? 'translate-x-0 opacity-100'
                    : 'pointer-events-none translate-x-2 opacity-0'
                }`}
              >
                {onStartTimer && !task.isStarter && (
                  <button
                    type="button"
                    title="Start focus timer"
                    aria-label={`Start focus timer for ${task.text}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={handleTimerAction}
                    className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground/60 transition-colors hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400"
                  >
                    <Icon name="clock" className="h-6 w-6" />
                  </button>
                )}
                {secondaryAction && (
                  <button
                    type="button"
                    title={secondaryLabel}
                    aria-label={
                      isRepeating
                        ? `Skip ${task.text} today`
                        : `Save ${task.text} for later`
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={handleSecondaryAction}
                    className={`grid h-9 w-9 place-items-center rounded-full text-muted-foreground/60 transition-colors ${
                      isRepeating
                        ? 'hover:bg-muted hover:text-foreground'
                        : 'hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400'
                    }`}
                  >
                    {isRepeating ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Icon name="saved" className="h-5 w-5" />
                    )}
                  </button>
                )}
              </div>
            )}

            {/* Completion indicator (right) — only this toggles completion */}
            <div
              role="button"
              tabIndex={0}
              data-completion-target
              aria-label={`${isDone ? 'Mark not done' : 'Mark done'}: ${task.text}`}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (
                  isExitingLater ||
                  isSwiping ||
                  isDraggingRef.current ||
                  hasActionTriggeredRef.current
                )
                  return;
                handleTaskToggle(task, !isDone);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.click();
                }
              }}
              className="relative z-10 size-11 shrink-0 cursor-pointer rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:transition-transform motion-safe:active:scale-95 md:size-12"
            >
              <AnimatePresence initial={false}>
                {!isDone ? (
                  <motion.div
                    key="fly"
                    className="absolute inset-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    {bulletContent ? (
                      bulletContent
                    ) : (
                      <span
                        className="flex items-center justify-center w-full h-full transition-colors text-muted-foreground/50 md:hover:text-primary"
                      >
                        <Circle className="w-9 h-9 md:w-10 md:h-10" />
                      </span>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="check"
                    className="absolute inset-0"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{
                      type: 'spring',
                      stiffness: 400,
                      damping: 25,
                    }}
                  >
                    <span className="flex size-full items-center justify-center">
                      <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary dark:bg-primary/[0.14]">
                        <Check className="h-5 w-5 md:h-[22px] md:w-[22px]" strokeWidth={3.5} />
                      </span>
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            </div>

          </motion.div>
        </motion.div>
      </motion.div>
    );
});

const SortableTaskItem = React.forwardRef<
  HTMLDivElement,
  SortableTaskItemProps & SlotPreviewProps
>(function SortableTaskItem(
  { previewShift, hidePreviewHole, ...props },
  ref,
) {
  const {
    task,
    isDone,
    isDragDisabled,
    isWeekly,
    isMenuOpen,
    isExitingLater,
    onDoLater,
    onOpenDetail,
    dropGapOff,
  } = props;
  const [swipeOpen, setSwipeOpen] = useState(false);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const selectMode = useSelectModeActive();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: isDragDisabled || swipeOpen || selectMode,
    animateLayoutChanges: selectMode ? () => false : animateLayoutChanges,
    transition: SORT_TRANSITION,
  });
  // Keep the node attached through popLayout's insertion effect. An inline
  // ref is cleared during the exit commit, leaving the row in normal flow.
  const setRowRef = useCallback((node: HTMLDivElement | null) => {
    rowRef.current = node;
    setNodeRef(node);
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref, setNodeRef]);
  const [present, safeToRemove] = usePresence();
  useEffect(() => {
    if (present || !safeToRemove) return;
    const row = rowRef.current;
    if (isExitingLater || !row?.animate || prefersReducedMotion()) {
      safeToRemove();
      return;
    }
    // Keep the final frame until React actually removes the row, including
    // when AnimatePresence is waiting for a second simultaneous exit.
    const fade = row.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: isDone ? 130 : 200, easing: 'ease-out', fill: 'forwards',
    });
    fade.onfinish = safeToRemove;
    return () => {
      fade.onfinish = null;
      fade.cancel();
    };
    // Presence recreates its callback on parent renders. Keep this exit running.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [present, isDone, isExitingLater]);
  const rawGap = useTodayDropGap(task.id);
  const dropGap = dropGapOff ? 0 : rawGap;
  const draggingFromDay = useDraggingFromDay() && !dropGapOff;
  const groupGrab = React.useContext(TodayGroupGrabContext);
  const grabbedRef = useRef(false);
  const lifted = useDayDragValue(
    (s) =>
      !!s.session?.group &&
      s.session.from === todayYmd() &&
      (s.session.task.id === task.id || s.session.group.some((g) => g.id === task.id)),
  );
  const liftActive = useDayDragValue((s) => !!s.session?.group);

  useLayoutEffect(() => {
    if (rowRef.current && isFreshTask(task.id)) {
      playTaskEntrance(rowRef.current, task.id, {
        card: rowRef.current.querySelector<HTMLElement>('[data-task-card]'),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      data-row
      data-lifted={lifted || undefined}
      data-task-id={task.id}
      ref={setRowRef}
      style={{
        transform: selectMode ? undefined : previewTransform(transform, previewShift),
        transition: liftActive
          ? prefersReducedMotion() ? 'none' : LIFT_COLLAPSE
          : selectMode ? 'none'
          : draggingFromDay
          ? 'margin 200ms cubic-bezier(0.25, 1, 0.5, 1)'
          : previewShift !== undefined
            ? SORT_TRANSITION_CSS
            : transition,
        marginTop: dropGap > 0 ? dropGap : undefined,
        marginBottom: dropGap < 0 ? -dropGap : undefined,
        visibility: hidePreviewHole ? 'hidden' : undefined,
        display: 'grid',
        gridTemplateRows: lifted ? '0fr' : '1fr',
        paddingBottom: lifted ? 0 : undefined,
        opacity: lifted || (!present && prefersReducedMotion()) ? 0 : undefined,
        pointerEvents: lifted || !present ? 'none' : undefined,
        zIndex: swipeOpen ? 20 : isMenuOpen ? 50 : isExitingLater ? 0 : 1,
      }}
      {...(!selectMode && attributes)}
      {...(!selectMode && listeners)}
      onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => {
        if (selectMode) return;
        (listeners as any)?.onKeyDown?.(e);
        if (
          e.key === 'Enter' &&
          !e.defaultPrevented &&
          e.target === e.currentTarget &&
          !isDragging &&
          !swipeOpen
        ) {
          e.preventDefault();
          onOpenDetail?.(task);
        }
      }}
      className={`relative w-full ${TASK_CARD_GAP}`}
      data-is-active={!isDone}
      data-hint={isDone ? undefined : 'task-row'}
      data-tag-ids={isDone ? undefined : task.tags?.join(',') || undefined}
      data-savable={
        !isDone &&
        !isWeekly &&
        !task.isStarter &&
        (task.repeatMode ?? 'none') === 'none' &&
        !task.repeatGroupId &&
        onDoLater
          ? 'true'
          : undefined
      }
    >
      <div
        inert={selectMode}
        className={`relative min-h-0 ${!selectMode ? '' : task.completed || task.isStarter ? 'opacity-50' : '[&_[data-completion-target]]:invisible'}`}
        style={{ overflow: lifted ? 'hidden' : undefined }}
      >
        <TaskRowBody
          {...props}
          isDragging={isDragging}
          onSwipeOpenChange={setSwipeOpen}
        />
      </div>
      <SelectRowOverlay
        task={task}
        radius={HOME_CARD_RADIUS}
        gap="bottom-2.5"
        alignTop={!!task.checklist?.length}
        dragCheckedBox
        onGrabStart={
          groupGrab && !isDone
            ? (e) => {
                grabbedRef.current = false;
                startPeekGrab(
                  e,
                  (x, y, el) => {
                    grabbedRef.current = true;
                    groupGrab(task, x, y, el);
                  },
                  {
                    mouseNeedsMove: true,
                    dragOnMove: e.target instanceof Element && !!e.target.closest('[data-bulk-grip]'),
                  },
                );
              }
            : undefined
        }
        suppressClick={() => {
          const grabbed = grabbedRef.current;
          grabbedRef.current = false;
          return grabbed;
        }}
      />
    </div>
  );
});

let lastSortDragAt = 0;
const TAP_SLOP_PX = 8;

function pixelSnappedTranslate(
  transform: { x: number; y: number } | null,
): string | undefined {
  if (!transform) return undefined;
  return `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)`;
}
const TAP_AFTER_LIFT_MS = 180;

function SortableSectionHeader({
  section,
  count,
  doneCount,
  isDropTarget = false,
  slotDroppable = true,
  previewShift,
  slotHoleHeight,
  onToggleCollapsed,
  onAddTask,
}: {
  section: TaskListSection;
  count: number;
  doneCount: number;
  isDropTarget?: boolean;
  slotDroppable?: boolean;
  previewShift?: number;
  slotHoleHeight?: number;
  onToggleCollapsed: () => void;
  onAddTask?: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: sectionSortableId(section.id),
    animateLayoutChanges,
  });
  const showSlot = count === 0 && !section.collapsed;
  const { setNodeRef: setSlotRef, isOver: slotOver } = useDroppable({
    id: emptySlotId(section.id),
    disabled: !showSlot || !slotDroppable,
  });
  // dnd-kit's Mouse/Touch sensors listen on mousedown/touchstart (not
  // pointerdown), so interactive children must stop those to avoid the held
  // tap being captured as a drag that swallows their click.
  const stopDndActivation = {
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
    onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
  };

  const remaining = count - doneCount;
  const present = useIsPresent();
  const selecting = useSelectModeActive();
  const gap = useTodayDropGap(sectionSortableId(section.id));
  const draggingGroup = useDayDragValue((s) => !!s.session?.onReorderToday);

  return (
    <div
      ref={setNodeRef}
      style={{
        display: present ? undefined : 'none',
        transform: selecting ? undefined : previewTransform(transform, previewShift),
        marginTop: gap > 0 ? gap : undefined,
        marginBottom: gap < 0 ? -gap : undefined,
        transition: draggingGroup && !prefersReducedMotion()
          ? LIFT_COLLAPSE
          : selecting ? 'none'
          : previewShift !== undefined ? SORT_TRANSITION_CSS : transition,
        zIndex: isDragging ? 30 : 1,
      }}
      data-is-active="true"
      data-section-header={section.id}
      className={`relative w-full select-none pt-3 ${
        isDragging ? `${HOME_CARD_RADIUS} bg-muted/60` : ''
      }`}
    >
      <div
        {...attributes}
        {...listeners}
        onClick={onToggleCollapsed}
        aria-expanded={!section.collapsed}
        className={`group flex min-h-[40px] cursor-pointer items-center gap-2 pl-3.5 pr-1 md:pl-4 ${
          isDragging ? 'invisible' : ''
        }`}
      >
        <span
          className={`min-w-0 truncate text-[15px] font-bold tracking-tight transition-colors duration-150 md:text-[15.5px] ${
            isDropTarget ? 'text-primary' : 'text-foreground/80'
          }`}
        >
          {section.name}
        </span>

        {count > 0 &&
          (remaining === 0 ? (
            <Check
              aria-label="All done"
              className="h-4 w-4 shrink-0 text-primary"
              strokeWidth={3.5}
            />
          ) : (
            <span className="shrink-0 text-[13px] font-bold tabular-nums text-muted-foreground">
              {remaining}
            </span>
          ))}

        <span
          className={`-ml-0.5 grid h-6 w-5 shrink-0 place-items-center transition-[transform,color] duration-[520ms] ease-[cubic-bezier(0.2,0.25,0.15,1)] [@media(hover:hover)]:group-hover:text-foreground ${
            section.collapsed ? '-rotate-90' : ''
          } ${isDropTarget ? 'text-primary' : 'text-muted-foreground/60'}`}
        >
          <ChevronDown className="h-4 w-4" strokeWidth={3} />
        </span>

        <span aria-hidden className="min-w-2 flex-1" />

        {!section.collapsed && onAddTask && (
          <button
            type="button"
            data-board-add
            aria-label={`Add a goal to ${section.name}`}
            title="Add goal"
            {...stopDndActivation}
            onClick={(e) => {
              e.stopPropagation();
              onAddTask();
            }}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground/70 transition-[transform,background-color,color] active:scale-90 [@media(hover:hover)]:hover:bg-primary/10 [@media(hover:hover)]:hover:text-primary"
          >
            <Plus aria-hidden className="size-[18px]" strokeWidth={2.75} />
          </button>
        )}

      </div>
      {showSlot && !isDragging && (
        <div ref={setSlotRef} className="relative pb-2 pt-1">
          {slotHoleHeight !== undefined && (
            <span
              aria-hidden
              className={`absolute inset-x-0 top-0 bg-muted/60 ${HOME_CARD_RADIUS}`}
              style={{ height: Math.max(0, slotHoleHeight - 8) }}
            />
          )}
          <button
            type="button"
            {...stopDndActivation}
            onClick={(e) => {
              e.stopPropagation();
              onAddTask?.();
            }}
            disabled={!onAddTask}
            className={`flex h-11 w-full items-center pl-3.5 text-left text-[14px] font-semibold transition-[background-color,color,box-shadow] duration-150 disabled:pointer-events-none md:pl-4 ${HOME_CARD_RADIUS} ${
              slotHoleHeight !== undefined ? 'invisible' : ''
            } ${
              slotOver
                ? 'bg-primary/[0.1] text-primary shadow-[inset_0_0_0_2px_hsl(var(--primary)/0.35)]'
                : 'bg-foreground/[0.035] text-muted-foreground/70 shadow-[inset_0_2px_0_rgba(15,23,42,0.04)] dark:bg-white/[0.04] dark:shadow-[inset_0_2px_0_rgba(0,0,0,0.25)] [@media(hover:hover)]:hover:bg-foreground/[0.06] [@media(hover:hover)]:hover:text-muted-foreground'
            }`}
          >
            {slotOver ? 'Drop here' : 'No tasks yet'}
          </button>
        </div>
      )}
    </div>
  );
}

function CompletedTodayBar({
  count,
  expanded,
  onToggle,
}: {
  count: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left transition-colors hover:bg-foreground/5 active:bg-foreground/5 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150 motion-safe:[animation-delay:140ms] motion-safe:[animation-fill-mode:backwards]"
    >
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
        <Check className="size-3.5" strokeWidth={3.5} />
      </span>
      <span className="text-sm font-semibold text-foreground/75">
        Completed <span className="ml-1 tabular-nums text-primary">{count}</span>
      </span>
      <span aria-hidden className="mx-1 h-px flex-1 bg-foreground/10" />
      <ChevronDown
        className={`h-4 w-4 shrink-0 text-foreground/60 motion-safe:transition-transform motion-safe:duration-200 ${
          expanded ? 'rotate-180' : ''
        }`}
        strokeWidth={3}
      />
    </button>
  );
}

function DayClearedState({
  doneCount,
  habitCount,
  focusMinutes,
  hideActions,
  onAddTask,
  onShowCompleted,
}: {
  doneCount: number;
  habitCount: number;
  focusMinutes: number;
  hideActions: boolean;
  onAddTask: () => void;
  onShowCompleted?: () => void;
}) {
  const oneOffs = doneCount - habitCount;
  const summary = [
    oneOffs > 0 && `${oneOffs} ${oneOffs === 1 ? 'task' : 'tasks'}`,
    habitCount > 0 && `${habitCount} ${habitCount === 1 ? 'habit' : 'habits'}`,
  ].filter(Boolean).join(' · ');

  return (
    <div>
      <div className="flex items-center gap-3.5 bg-primary/10 px-5 py-5 narrow:gap-3 narrow:px-4 narrow:py-4">
        <span aria-hidden className="day-cleared-check grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[inset_0_-3px_0_rgba(0,0,0,0.12)] narrow:size-10">
          <Check className="size-7 narrow:size-6" strokeWidth={3.5} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[24px] font-bold leading-tight tracking-tight text-foreground narrow:text-[22px]">
            Day cleared!
          </h2>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm font-semibold leading-snug text-foreground/75 narrow:text-[13px]">
            <span>{summary}{(!oneOffs || !habitCount) && ' done'}</span>
            {focusMinutes > 0 && (
              <span className="border-l border-foreground/20 pl-2">{focusMinutes} min focused</span>
            )}
          </p>
        </div>
      </div>
      {(onShowCompleted || !hideActions) && (
        <div className="flex flex-wrap items-center justify-between border-t border-border/70 px-2 py-1">
          {onShowCompleted && (
            <button
              type="button"
              onClick={onShowCompleted}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-[13px] font-semibold text-foreground/75 hover:bg-muted active:bg-muted narrow:px-1"
            >
              Show completed
              <ChevronDown aria-hidden className="h-4 w-4" strokeWidth={2.5} />
            </button>
          )}
          {!hideActions && (
            <button
              type="button"
              onClick={onAddTask}
              data-board-add
              className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-[13px] font-bold text-primary hover:bg-primary/10 active:bg-primary/10 disabled:opacity-50 narrow:px-1"
            >
              <span aria-hidden>+</span>
              Add goal
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function TaskList({
  tasks,
  firstGoalFooter,
  toggle,
  showConfetti,
  renderBullet,
  visuallyCompleted,
  onAddRequested,
  weeklyIds = new Set<string>(),
  onDeleteToday,
  onDeleteFromWeek,
  onDoLater,
  onReorder,
  onManualSort,
  onToggleRepeat,
  onEditTask,
  onScheduleTask,
  onStartTimer,
  onUpdateDetails,
  onSetRepeat,
  onUpdateTags,
  onDuplicate,
  pendingToToday,
  tags,
  filters,
  onClearFilters,
  filtersActive,
  onShowCompleted,
  onToggleCompleted,
  isGuest,
  isGlowActive,
  isFrozen = false,
  quickAddOpen = false,
  paused = false,
  hideAddControls = false,
  header,
  sections = [],
  newSectionRequest = 0,
  onCreateSection,
  onUpdateSection,
  onDeleteSection,
  onSetSectionCollapsed,
  onReorderSections,
}: {
  tasks: Task[];
  firstGoalFooter?: React.ReactNode;
  toggle: (id: string, completed?: boolean, onComplete?: () => void) => void;
  showConfetti: boolean;
  renderBullet?: (task: Task, isVisuallyDone: boolean, paused: boolean) => React.ReactNode;
  visuallyCompleted?: Set<string>;
  onAddRequested: (
    prefill: string,
    insertAfterIndex: number | null,
    opts?: { preselectToday?: boolean; sectionId?: string },
  ) => void;

  weeklyIds?: Set<string>;
  onDeleteToday: (taskId: string) => Promise<void> | void;
  onDeleteFromWeek: (taskId: string) => Promise<void> | void;
  onDoLater?: (taskId: string) => Promise<void> | void;
  onReorder?: (tasks: Task[]) => void;
  onManualSort?: () => void;
  onToggleRepeat?: (taskId: string) => Promise<void> | void;
  onEditTask?: (
    taskId: string,
    newText: string,
    scope?: 'one' | 'all',
  ) => Promise<void> | void;
  onScheduleTask?: (
    taskId: string,
    data: { startTime: string; endTime: string; reminder: string },
    scope?: 'one' | 'all',
  ) => Promise<void> | void;
  onStartTimer?: (task: { id: string; text: string; completed: boolean; tags?: string[]; frogodoroSession?: Task['frogodoroSession']; frogodoroSettings?: Record<string, unknown> }, opts?: { autoStart?: boolean; minutes?: number }) => void;
  onUpdateDetails?: (
    taskId: string,
    details: { notes?: string; checklist?: ChecklistItem[] },
  ) => void;
  onSetRepeat?: (
    taskId: string,
    mode:
      | 'none'
      | 'daily'
      | 'weekdays'
      | 'weekend'
      | 'weekly'
      | 'monthly'
      | 'custom',
    dayOfWeek?: number,
    endDate?: string | null,
    rule?: import('@/components/ui/quick-add/utils').RepeatRule | null,
  ) => void;
  onUpdateTags?: (
    taskId: string,
    tags: string[],
    scope?: 'one' | 'all',
  ) => void;
  onDuplicate?: (taskId: string, when: 'today' | 'tomorrow') => void;
  pendingToToday?: number;
  tags?: { id: string; name: string; color: string }[];
  filters: TaskFilters;
  onClearFilters: () => void;
  filtersActive: boolean;
  /** Reveals the day's finished tasks from the all-done card. */
  onShowCompleted?: () => void;
  onToggleCompleted?: () => void;
  isGuest?: boolean;
  isGlowActive?: boolean;
  /** When true the current sort order is frozen (prevents layout shifts during tongue animation) */
  isFrozen?: boolean;
  quickAddOpen?: boolean;
  paused?: boolean;
  hideAddControls?: boolean;
  header?: React.ReactNode;
  sections?: TaskListSection[];
  newSectionRequest?: number;
  onCreateSection?: (name: string, tagIds: string[]) => void;
  onUpdateSection?: (
    sectionId: string,
    patch: { name?: string; tagIds?: string[] },
  ) => void;
  onDeleteSection?: (sectionId: string) => void;
  onSetSectionCollapsed?: (sectionId: string, collapsed: boolean) => void;
  onReorderSections?: (orderedIds: string[]) => void;
}) {
  const router = useRouter(); // Import might be needed if not present
  const userTags = tags || [];

  const getTagDetails = (tagIdentifier: string) => {
    // Try to find by ID first
    const byId = userTags.find((t) => t.id === tagIdentifier);
    if (byId) return byId;
    // Fallback: try to find by Name
    return userTags.find((t) => t.name === tagIdentifier);
  };

  const vSet = visuallyCompleted ?? new Set<string>();


  // Which rows have their steps showing. Held here rather than per-row so a
  // sort drag can collapse them: verticalListSortingStrategy translates rows by
  // measured neighbours, and a row that is several times taller than the rest
  // makes drops land short or overlap.
  const [openSteps, setOpenSteps] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [collapsedForDrag, setCollapsedForDrag] = useState(false);
  const toggleSteps = React.useCallback((taskId: string) => {
    setOpenSteps((prev) => {
      const next = new Set(prev);
      if (!next.delete(taskId)) next.add(taskId);
      return next;
    });
  }, []);

  // Checking a step straight from the list persists through the same details
  // endpoint the detail sheet uses, so a passed reward pays out immediately.
  const toggleChecklistItem = React.useCallback(
    (task: Task, itemId: string) => {
      if (!onUpdateDetails || !task.checklist) return;
      const next = task.checklist.map((it) =>
        it.id === itemId ? { ...it, done: !it.done } : it,
      );
      const wasComplete = task.checklist.every((it) => it.done);
      const isComplete = next.every((it) => it.done);
      if (isComplete && !wasComplete) {
        hapticSuccess();
        playSuccess();
      } else {
        hapticTick();
        playTick();
      }
      onUpdateDetails(task.id, { checklist: next });
    },
    [onUpdateDetails],
  );

  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);
  const [exitAction, setExitAction] = useState<{
    id: string;
    type: 'later';
  } | null>(null);
  const [dialog, setDialog] = useState<{
    task: Task;
    kind: 'regular' | 'weekly' | 'backlog' | 'edit';
  } | null>(null);

  const [actionSheetId, setActionSheetId] = useState<string | null>(null);
  const requestedDetail = usePushGreeting(s => s.detail);
  useEffect(() => {
    if (!requestedDetail || !tasks.some(task => task.id === requestedDetail)) return;
    usePushGreeting.setState({ detail: null });
    setActionSheetId(requestedDetail);
  }, [requestedDetail, tasks]);
  // When editing a field on a repeating task we ask "this / all repeats" first.
  const [pendingScope, setPendingScope] = useState<{
    run: (scope: 'one' | 'all') => void;
  } | null>(null);

  // Run a scoped edit immediately for a one-off task, or ask first when the
  // task belongs to a repeat group.
  const maybeScoped = (
    isGrouped: boolean,
    run: (scope: 'one' | 'all') => void,
  ) => {
    if (isGrouped) setPendingScope({ run });
    else run('one');
  };
  const [scheduleDialog, setScheduleDialog] = useState<{
    task: Task;
  } | null>(null);

  const [tagPopup, setTagPopup] = useState<{
    open: boolean;
    taskId: string | null;
  }>({ open: false, taskId: null });

  const [delayedCompleted, setDelayedCompleted] = useState<
    Map<string, { deadline: number; height?: number }>
  >(() => new Map());
  const { showNotification } = useNotification();
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  const { data: profile } = useSWR<{ name?: string | null }>(
    isGuest ? null : '/api/user',
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const firstName = friendlyFirstName(profile?.name);
  usePreloadDoneToastFrog(true);

  const showCompletion = (task: Task) => {
    emitCampaignTrigger('task_completed');
    if (task.isStarter) return;
    const id = task.id;
    const now = new Date();
    const moment = buildDoneMoment({
      task: { ...task, completed: true },
      dayTasks: tasks.map((item) =>
        item.id === id ? { ...item, completed: true } : item,
      ),
      tags: userTags,
      todayKey: format(now, 'yyyy-MM-dd'),
      now,
      name: firstName,
    });
    showNotification(
      <TaskDoneToast moment={moment} frogEnabled={!isGuest} />,
      () => {
        hapticTick();
        // Keep the row in place while undo waits for the frog to finish.
        return toggleRef.current(id, false);
      },
      {
        durationMs: moment.confetti ? DONE_TOAST_CELEBRATION_MS : DONE_TOAST_MS,
        menu: { title: task.text, actionHint: 'Puts it back on your list' },
      },
    );
  };
  const [isAnyDragging, setIsAnyDragging] = useState(false);
  const [dragActiveId, setDragActiveId] = useState<string | null>(null);
  const [sectionEditor, setSectionEditor] = useState<
    { mode: 'create' } | { mode: 'edit'; sectionId: string } | null
  >(null);
  const handledSectionRequest = useRef(newSectionRequest);
  useEffect(() => {
    if (newSectionRequest === handledSectionRequest.current) return;
    handledSectionRequest.current = newSectionRequest;
    if (sections.length === 0) setSectionEditor({ mode: 'create' });
    else setSectionsManagerOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newSectionRequest]);
  const [sectionsManagerOpen, setSectionsManagerOpen] = useState(false);
  const [draggingSectionId, setDraggingSectionId] = useState<string | null>(
    null,
  );
  const expandTimerRef = useRef<number | null>(null);
  const clearDraggingSection = (delayMs = 0) => {
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
    if (delayMs <= 0) {
      setDraggingSectionId(null);
      return;
    }
    expandTimerRef.current = window.setTimeout(() => {
      expandTimerRef.current = null;
      setDraggingSectionId(null);
    }, delayMs);
  };
  useEffect(
    () => () => {
      if (expandTimerRef.current !== null)
        window.clearTimeout(expandTimerRef.current);
    },
    [],
  );
  const activeAreaLimitsRef = React.useRef<{
    top: number;
    bottom: number;
  } | null>(null);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const listRootRef = React.useRef<HTMLDivElement>(null);
  const pendingFlipRef = React.useRef<{
    snap: FlipSnapshot;
    reveal: string[];
    exclude?: string;
    settling?: Set<string>;
  } | null>(null);
  const flipReleaseRef = React.useRef<number | null>(null);
  const [dropSectionId, setDropSectionId] = useState<string | null | undefined>(
    undefined,
  );
  const [slotTarget, setSlotTarget] = useState<{
    sectionId: string;
    hole: number;
    slot: number;
  } | null>(null);
  const flipNext = (reveal: string[] = [], options?: { exclude?: string; settling?: Set<string> }) => {
    pendingFlipRef.current = {
      snap: captureListFlip(listRootRef.current),
      reveal,
      ...options,
    };
    reveal.forEach((id) => revealingRowIds.add(id));
    flipOwnsLayout = true;
    if (flipReleaseRef.current !== null)
      window.clearTimeout(flipReleaseRef.current);
    flipReleaseRef.current = window.setTimeout(() => {
      flipReleaseRef.current = null;
      flipOwnsLayout = false;
      pendingFlipRef.current = null;
      revealingRowIds.clear();
    }, 1000);
  };
  useEffect(
    () => () => {
      if (flipReleaseRef.current !== null)
        window.clearTimeout(flipReleaseRef.current);
    },
    [],
  );

  React.useEffect(() => {
    if (isAnyDragging) {
      document.documentElement.classList.add('dragging');

      // Lock the scroll aggressively for the current gesture
      const handleTouchMove = (e: TouchEvent) => {
        if (e.cancelable) e.preventDefault();
      };

      window.addEventListener('touchmove', handleTouchMove, { passive: false });

      return () => {
        document.documentElement.classList.remove('dragging');
        window.removeEventListener('touchmove', handleTouchMove);
      };
    }
  }, [isAnyDragging]);

  const [usesSwipeTrays, setUsesSwipeTrays] = useState(false);
  React.useEffect(() => {
    const media = window.matchMedia(
      '(max-width: 767px), (hover: none), (pointer: coarse)',
    );
    const update = () => setUsesSwipeTrays(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const [, setMinuteTick] = useState(0);
  React.useEffect(() => {
    const id = window.setInterval(() => setMinuteTick((t) => t + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const selection = useHomeSelection();
  useEffect(() => {
    if (selection?.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'n' && e.key !== '/') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (quickAddOpen || dialog || actionSheetId || menu || scheduleDialog)
        return;
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.isContentEditable)
      )
        return;
      e.preventDefault();
      onAddRequested('', null, { preselectToday: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selection?.active, quickAddOpen, dialog, actionSheetId, menu, scheduleDialog, onAddRequested]);

  // On desktop this matches Planner's 5px mouse pickup. Touch and narrow
  // layouts require a deliberate hold so a regular tap never enters the
  // reorder state, leaving immediate horizontal movement to day navigation.
  const mouseOptions = useMemo(
    () => ({
      activationConstraint: usesSwipeTrays
        ? { delay: 150, tolerance: 8 }
        : { distance: 5 },
    }),
    [usesSwipeTrays],
  );
  const touchOptions = useMemo(
    () => ({ activationConstraint: { delay: 260, tolerance: 8 } }),
    [],
  );
  // Space picks up / drops a row for keyboard sorting; Enter stays free so a
  // focused row can open its detail sheet.
  const keyboardOptions = useMemo(
    () => ({
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: ['Space'],
        cancel: ['Escape'],
        end: ['Space'],
      },
    }),
    [],
  );
  const dayDrag = useDayDrag();
  const reorderGroupRef = useRef<(anchor: string, ids: Set<string>) => void>(() => {});
  const todayGroupGrab = useMemo<TodayGroupGrab | null>(() => {
    if (!dayDrag || !selection?.active) return null;
    return (task, x, y, el) => {
      const r = el.getBoundingClientRect();
      const group = tasks.filter(
        (t) => t.id !== task.id && !t.completed && selection.isSelected(t.id),
      );
      dayDrag.grab({
        task: { ...task, order: task.order ?? 0 } as BoardTask,
        from: todayYmd(),
        fromIndex: -1,
        tags: (task.tags ?? [])
          .map((id) => getTagDetails(id))
          .filter((t): t is { id: string; name: string; color: string } => !!t),
        x,
        y,
        rect: { left: r.left, top: r.top, width: r.width, height: r.height },
        group: group.map((t) => ({ ...t, order: t.order ?? 0 }) as BoardTask),
        onDrop: selection.exit,
        onReorderToday: (anchor) => {
          const ids = new Set([task.id, ...group.map((t) => t.id)]);
          reorderGroupRef.current(anchor, ids);
        },
      });
    };
  }, [dayDrag, selection, tasks, getTagDetails]);
  const crossDayDrop = useDayDragValue(
    (s) => s.session?.source === 'today' && (!!s.hover || !!s.target),
  );
  const [crossDayLanding, setCrossDayLanding] = useState(false);
  const dropLanded = useDropLanded(tasks.map((t) => t.id));
  const landingDrop = useCallback<DropAnimationFunction>(
    ({ dragOverlay }) => {
      const slot = dayDrag?.landing();
      if (!slot) return;
      return landOverlay(dragOverlay.node, slot);
    },
    [dayDrag],
  );
  const sensors = useSensors(
    useSensor(MouseSensor, mouseOptions),
    useSensor(TouchSensor, touchOptions),
    useSensor(KeyboardSensor, keyboardOptions),
  );

  // Listen for other menus opening to auto-close this one
  React.useEffect(() => {
    const closeIfOther = (e: Event) => {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      setMenu((curr) => (curr && curr.id !== id ? null : curr));
    };

    const handleDeleteRequest = (e: Event) => {
      if (isGuest) {
        router.push('/login');
        return;
      }
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      const task = tasks.find((t) => t.id === id);
      if (task) {
        setDialog({ task, kind: taskKind(task) });
        setMenu(null); // Close any open menu
      }
    };

    window.addEventListener('task-menu-open', closeIfOther as EventListener);
    window.addEventListener(
      'task-delete-request',
      handleDeleteRequest as EventListener,
    );

    return () => {
      window.removeEventListener(
        'task-menu-open',
        closeIfOther as EventListener,
      );
      window.removeEventListener(
        'task-delete-request',
        handleDeleteRequest as EventListener,
      );
    };
  }, [tasks]); // Added tasks dependency to find task

  const handleTagSave = async (
    taskId: string,
    newTags: string[],
    scope: 'one' | 'all' = 'one',
  ) => {
    try {
      await fetch('/api/tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, tags: newTags, scope }),
      });

      window.dispatchEvent(new Event('tags-updated'));
    } catch (e) {
      console.error('Failed to update tags', e);
    }
  };

  const taskKind = (t: Task) => {
    const sourceType = t.type ?? t.origin ?? t.kind;
    if (sourceType === 'weekly') return 'weekly';
    if (sourceType === 'backlog') return 'backlog';
    if (sourceType === 'regular') return 'regular';
    return weeklyIds.has(t.id) ? 'weekly' : 'regular';
  };

  const requestSkipToday = (taskId: string) => {
    void onDeleteToday(taskId);
  };

  const confirmDeleteToday = async () => {
    await runDeleteToday();
  };

  const runDeleteToday = async () => {
    if (!dialog) return;
    const taskId = dialog.task.id;
    setBusy(true);
    try {
      await onDeleteToday(taskId);
      setDialog(null);
      setMenu(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteWeek = async () => {
    await runDeleteWeek();
  };

  const runDeleteWeek = async () => {
    if (!dialog) return;
    const taskId = dialog.task.id;
    setBusy(true);
    try {
      await onDeleteFromWeek(taskId);
      setDialog(null);
      setMenu(null);
    } finally {
      setBusy(false);
    }
  };

  const dialogVariant: 'regular' | 'weekly' | 'backlog' | 'edit' = dialog
    ? dialog.kind === 'edit'
      ? 'edit'
      : taskKind(dialog.task)
    : 'regular';

  const handleTaskToggle = (
    task: Task,
    forceState?: boolean,
    skipDelay?: boolean,
  ) => {
    const isCompleting =
      forceState === true || (forceState === undefined && !task.completed);

    hapticTick();

    if (isCompleting && !skipDelay) {
      // Streaks and other metadata can disappear on check. Reserve the
      // original card height until the gap closes in a single movement.
      const height = listRootRef.current?.querySelector<HTMLElement>(
        `[data-row][data-task-id="${CSS.escape(task.id)}"] [data-task-card]`,
      )?.getBoundingClientRect().height;
      const deadline = Date.now() + COMPLETION_GRACE_MS;
      setDelayedCompleted((prev) => new Map(prev).set(task.id, { deadline, height }));
    }

    toggle(task.id, forceState, isCompleting ? () => showCompletion(task) : undefined);
  };

  // One deadline per task. Rechecking after undo replaces the old deadline,
  // and a catch or a drag can finish before the list moves underneath it.
  const settleCompletions = React.useEffectEvent(() => {
    const now = Date.now();
    const remaining = new Map(delayedCompleted);
    const settling = new Set<string>();
    delayedCompleted.forEach(({ deadline }, id) => {
      if (deadline > now) return;
      remaining.delete(id);
      if (tasks.some((t) => t.id === id && t.completed)) settling.add(id);
    });
    if (settling.size) flipNext([], { settling });
    setDelayedCompleted(remaining);
  });
  const dragInProgress = useDayDragValue((s) => !!s.session);
  useEffect(() => {
    if (!delayedCompleted.size || isFrozen || isAnyDragging || dragInProgress) return;
    const deadline = Math.min(...Array.from(delayedCompleted.values(), (item) => item.deadline));
    const timer = window.setTimeout(() => settleCompletions(), Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [delayedCompleted, isFrozen, isAnyDragging, dragInProgress]);

  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    };
    tick();
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const seenStartTimesRef = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const prev = seenStartTimesRef.current;
    seenStartTimesRef.current = new Map(
      tasks.map((t) => [t.id, t.startTime ?? '']),
    );
    if (!prev || !onReorder || isFrozen) return;
    const changed = tasks
      .filter(
        (t) =>
          !t.completed &&
          clockMinutes(t.startTime) !== null &&
          prev.get(t.id) !== t.startTime,
      )
      .sort(
        (a, b) => (clockMinutes(a.startTime) ?? 0) - (clockMinutes(b.startTime) ?? 0),
      );
    if (changed.length === 0) return;

    const ordered = [...tasks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const before = ordered.map((t) => t.id).join('|');
    for (const task of changed) {
      const from = ordered.findIndex((t) => t.id === task.id);
      if (from === -1) continue;
      const [moving] = ordered.splice(from, 1);
      const start = clockMinutes(moving.startTime)!;
      const section = moving.sectionId ?? null;
      const peers = ordered
        .map((t, index) => ({ t, index }))
        .filter(
          ({ t }) =>
            !t.completed &&
            (t.sectionId ?? null) === section &&
            clockMinutes(t.startTime) !== null,
        );
      const later = peers.find(({ t }) => clockMinutes(t.startTime)! > start);
      const to = later
        ? later.index
        : peers.length > 0
          ? peers[peers.length - 1].index + 1
          : from;
      ordered.splice(to, 0, moving);
    }
    if (ordered.map((t) => t.id).join('|') !== before) onReorder(ordered);
  }, [tasks]); // eslint-disable-line react-hooks/exhaustive-deps

  const [listShowsCompleted, setListShowsCompleted] = useState(
    filters.showCompleted,
  );
  const completedIdsRef = useRef<string[]>([]);
  const completedRowEls = () => {
    const root = listRootRef.current;
    if (!root) return [];
    return completedIdsRef.current
      .map((id) =>
        root.querySelector<HTMLElement>(
          `[data-row][data-task-id="${CSS.escape(id)}"]`,
        ),
      )
      .filter((el): el is HTMLElement => !!el);
  };
  useEffect(() => {
    if (filters.showCompleted) {
      setListShowsCompleted(true);
      return;
    }
    const rows = completedRowEls();
    if (rows.length === 0 || prefersReducedMotion()) {
      setListShowsCompleted(false);
      return;
    }
    const animations = rows.map((el) => {
      const style = getComputedStyle(el);
      const from = {
        height: `${el.offsetHeight}px`,
        paddingBottom: style.paddingBottom,
        marginTop: style.marginTop,
        opacity: 1,
      };
      el.style.overflow = 'hidden';
      return el.animate(
        [from, { height: '0px', paddingBottom: '0px', marginTop: '0px', opacity: 0 }],
        { duration: COMPLETED_COLLAPSE_MS, easing: COMPLETED_EASE, fill: 'forwards' },
      );
    });
    const hide = window.setTimeout(
      () => setListShowsCompleted(false),
      COMPLETED_COLLAPSE_MS,
    );
    return () => {
      window.clearTimeout(hide);
      animations.forEach((a) => a.cancel());
      rows.forEach((el) => {
        el.style.overflow = '';
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.showCompleted]);
  const prevListShowsCompletedRef = useRef(listShowsCompleted);
  useLayoutEffect(() => {
    const was = prevListShowsCompletedRef.current;
    prevListShowsCompletedRef.current = listShowsCompleted;
    if (!listShowsCompleted || was || prefersReducedMotion()) return;
    completedRowEls().forEach((el) => {
      const style = getComputedStyle(el);
      const to = {
        height: `${el.offsetHeight}px`,
        paddingBottom: style.paddingBottom,
        marginTop: style.marginTop,
        opacity: 1,
      };
      el.style.overflow = 'hidden';
      const animation = el.animate(
        [{ height: '0px', paddingBottom: '0px', marginTop: '0px', opacity: 0 }, to],
        { duration: COMPLETED_COLLAPSE_MS, easing: COMPLETED_EASE },
      );
      const release = () => {
        el.style.overflow = '';
      };
      animation.onfinish = release;
      animation.oncancel = release;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listShowsCompleted]);
  const listFilters =
    listShowsCompleted === filters.showCompleted
      ? filters
      : { ...filters, showCompleted: listShowsCompleted };

  // Determine visible tasks
  const visibleTasks = tasks.filter((t) => {
    const isTemporarilyVisible = delayedCompleted.has(t.id);
    const isActuallyCompleted =
      t.completed && !vSet.has(t.id) && !isTemporarilyVisible;
    return matchesTaskFilters(t, listFilters, isActuallyCompleted);
  });

  // Helper: is this task truly completed (not in grace period, not visually uncompleted)
  const isTaskSettledCompleted = (t: Task) =>
    t.completed && !vSet.has(t.id) && !delayedCompleted.has(t.id);

  // Split into two groups: active (including grace-period tasks) and completed
  const tagSortOrder = userTags.map((t) => t.id);

  const activeTasks = sortTasks(
    visibleTasks
      .filter((t) => !isTaskSettledCompleted(t))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    filters.sort,
    tagSortOrder,
  );

  const completedTasks = sortTasks(
    visibleTasks
      .filter((t) => isTaskSettledCompleted(t))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    filters.sort,
    tagSortOrder,
  );

  completedIdsRef.current = completedTasks.map((t) => t.id);

  // ---- Freeze sort order during tongue animation to prevent layout shifts ----
  const frozenOrderRef = useRef<string[]>([]);
  if (!isFrozen) {
    frozenOrderRef.current = activeTasks.map((t) => t.id);
  }

  const sortedActiveTasks = isFrozen
    ? (() => {
        const taskMap = new Map(activeTasks.map((t) => [t.id, t]));
        const ordered: Task[] = [];
        const placed = new Set<string>();
        for (const id of frozenOrderRef.current) {
          const t = taskMap.get(id);
          if (t) {
            ordered.push(t);
            placed.add(id);
          }
        }
        for (const t of activeTasks) {
          if (!placed.has(t.id)) ordered.push(t);
        }
        return ordered;
      })()
    : activeTasks;

  // Combined for DnD context and empty-state checks
  const sortedVisibleTasks = [...sortedActiveTasks, ...completedTasks];

  let nextTimedTaskId: string | undefined;
  let nextTimedStart = Infinity;
  if (nowMinutes !== null) {
    for (const t of sortedActiveTasks) {
      if (t.completed || vSet.has(t.id)) continue;
      const start = clockMinutes(t.startTime);
      if (start === null) continue;
      const end = clockMinutes(t.endTime) ?? start;
      if (Math.max(start, end) >= nowMinutes && start < nextTimedStart) {
        nextTimedStart = start;
        nextTimedTaskId = t.id;
      }
    }
  }

  const focusNudge = useFocusNudge(sortedActiveTasks, !!onStartTimer);

  // Exactly one row demos the swipe: the same one the coach has spotlit, so a
  // tagged guide never nudges rows sitting behind its own dim.
  const listHint = useUIStore((s) => s.activeHint);
  const listHintTagIds = listHint?.context?.tagIds ?? [];
  const listHintTagged =
    guideById(listHint?.guideId)?.beats[listHint?.beatIndex ?? 0]?.scope ===
    'tagged';
  const hintPeekTaskId = sortedActiveTasks.find(
    (t) =>
      !(t.completed || vSet.has(t.id)) &&
      (!listHintTagged ||
        (t.tags ?? []).some((id) => listHintTagIds.includes(id))),
  )?.id;

  // ---- Sections: group active tasks under their headers ----
  // Unsectioned tasks first (no header), then each section in order. Completed
  // tasks keep sinking to the single bottom pile regardless of section.
  const sectionsSorted = [...sections].sort((a, b) => a.order - b.order);
  const collapseSignature = sectionsSorted
    .map((s) => `${s.id}:${s.collapsed ? 1 : 0}`)
    .join('|');
  const rowSignature = tasks
    .map((t) => `${t.id}:${t.sectionId ?? ''}:${Number(isTaskSettledCompleted(t))}`)
    .join('|');
  useLayoutEffect(() => {
    const pending = pendingFlipRef.current;
    if (!pending) return;
    pendingFlipRef.current = null;
    if (pending.exclude) {
      pending.snap.forEach((_, el) => {
        if (el.dataset.taskId === pending.exclude) pending.snap.delete(el);
      });
    }
    const { settling } = pending;
    if (settling && listShowsCompleted) {
      // When Completed is open, reveal the checked card at its destination
      // instead of flying it across the other tasks.
      pending.snap.forEach((_, el) => {
        if (!el.dataset.taskId || !settling.has(el.dataset.taskId)) return;
        pending.snap.delete(el);
        if (!el.isConnected || prefersReducedMotion()) return;
        el.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay: 140, duration: 160, fill: 'backwards',
        });
      });
    }
    playListFlip(pending.snap, settling ? COMPLETION_SLIDE : undefined, settling);
    if (pending.reveal.length) {
      const root = listRootRef.current;
      const revealed = pending.reveal
        .map((id) =>
          root?.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(id)}"]`),
        )
        .filter((el): el is HTMLElement => !!el);
      revealRows(revealed);
    }
    pending.reveal.forEach((id) => revealingRowIds.delete(id));
    flipOwnsLayout = false;
    if (flipReleaseRef.current !== null) {
      window.clearTimeout(flipReleaseRef.current);
      flipReleaseRef.current = null;
    }
  }, [collapseSignature, rowSignature, listShowsCompleted]);
  const hasSections = sectionsSorted.length > 0;
  const sectionTaskCounts: Record<string, number> = {};
  for (const t of tasks)
    if (t.sectionId)
      sectionTaskCounts[t.sectionId] = (sectionTaskCounts[t.sectionId] ?? 0) + 1;
  const knownSectionIds = new Set(sectionsSorted.map((s) => s.id));
  const rows: ListRow[] = (() => {
    if (!hasSections)
      return sortedActiveTasks.map((t) => ({ kind: 'task' as const, task: t }));
    const bySection = new Map<string | null, Task[]>();
    for (const t of sortedActiveTasks) {
      const key =
        t.sectionId && knownSectionIds.has(t.sectionId) ? t.sectionId : null;
      const list = bySection.get(key);
      if (list) list.push(t);
      else bySection.set(key, [t]);
    }
    const doneBySection = new Map<string, number>();
    for (const t of completedTasks) {
      if (t.sectionId && knownSectionIds.has(t.sectionId))
        doneBySection.set(
          t.sectionId,
          (doneBySection.get(t.sectionId) ?? 0) + 1,
        );
    }
    const out: ListRow[] = (bySection.get(null) ?? []).map((t) => ({
      kind: 'task' as const,
      task: t,
    }));
    for (const s of sectionsSorted) {
      const secTasks = bySection.get(s.id) ?? [];
      if (secTasks.length === 0) continue;
      const done = doneBySection.get(s.id) ?? 0;
      out.push({
        kind: 'header',
        section: s,
        count: secTasks.length + done,
        doneCount: done,
      });
      if (!s.collapsed && draggingSectionId === null)
        for (const t of secTasks) out.push({ kind: 'task', task: t });
    }
    return out;
  })();
  const rowIds = rows.map((r) =>
    r.kind === 'task' ? r.task.id : sectionSortableId(r.section.id),
  );
  // Both single and group drags persist the visible order, including section
  // boundaries, then restore any rows excluded by collapse or filtering.
  const persistRowOrder = (movedRows: ListRow[]) => {
    let currentSection: string | null = null;
    const reorderedActive: Task[] = [];
    for (const row of movedRows) {
      if (row.kind === 'header') {
        currentSection = row.section.id;
        continue;
      }
      reorderedActive.push({ ...row.task, sectionId: currentSection });
    }
    // Tasks hidden inside collapsed sections aren't in `rows`; keep them in
    // place (after their section's visible block) with their section intact.
    const placedIds = new Set(reorderedActive.map((t) => t.id));
    const collapsedTasks = sortedActiveTasks.filter((t) => !placedIds.has(t.id));

    // Rebuild full list: reordered active + collapsed + completed + hidden
    const activeIds = new Set(sortedActiveTasks.map((t) => t.id));
    const completedIds = new Set(completedTasks.map((t) => t.id));
    const hiddenTasks = tasks.filter(
      (t) => !activeIds.has(t.id) && !completedIds.has(t.id),
    );

    const finalOrder = [
      ...reorderedActive,
      ...collapsedTasks,
      ...completedTasks,
      ...hiddenTasks,
    ];
    hapticImpact();
    onReorder?.(finalOrder);
    if (filters.sort !== 'manual') onManualSort?.();
  };

  reorderGroupRef.current = (anchor, ids) => {
    if (!onReorder) return;
    const moving = rows.filter((row) => row.kind === 'task' && ids.has(row.task.id));
    if (moving.length !== ids.size) return;
    const rest = rows.filter((row) => row.kind === 'header' || !ids.has(row.task.id));
    const after = anchor.startsWith('after:');
    const target = after ? anchor.slice(6) : anchor;
    const index = rest.findIndex((row) =>
      (row.kind === 'task' ? row.task.id : sectionSortableId(row.section.id)) === target,
    );
    if (index < 0) return;
    rest.splice(index + Number(after), 0, ...moving);
    if (rest.every((row, i) => row === rows[i])) return;
    persistRowOrder(rest);
  };

  const doneTodayCount = tasks.filter(isTaskSettledCompleted).length;
  const showListFooter = !hideAddControls && !selection?.active;
  const slotPreview = (() => {
    if (!slotTarget || !dragActiveId) return null;
    const order = [
      ...rowIds,
      ...(showListFooter ? ['list-footer'] : []),
      ...completedTasks.map((t) => t.id),
    ];
    const origin = order.indexOf(dragActiveId);
    const target = order.indexOf(sectionSortableId(slotTarget.sectionId));
    if (origin === -1 || target === -1) return null;
    const { hole, slot } = slotTarget;
    const shifts = new Map<string, number>();
    order.forEach((id, i) => {
      let y = 0;
      if (origin < target) {
        if (i > origin && i <= target) y = -hole;
        else if (i > target) y = -slot;
      } else if (i > target && i < origin) y = hole - slot;
      else if (i > origin) y = -slot;
      shifts.set(id, y);
    });
    return { shifts, sectionId: slotTarget.sectionId, hole };
  })();
  // While a header is being dragged, only headers participate in sorting —
  // unsectioned tasks stay frozen in place instead of shifting around it.
  const activeTaskIds =
    draggingSectionId !== null
      ? rowIds.filter((id) => sectionIdFromSortable(id) !== null)
      : rowIds;
  const allTasksCompleted =
    tasks.length > 0 && tasks.every((task) => task.completed);
  const showCleared = allTasksCompleted && !filtersActive && !sortedVisibleTasks.length && !exitAction;

  // We no longer need a separate completedTasks array for rendering elsewhere.
  const completedCount = tasks.filter(
    (t) => t.completed && !vSet.has(t.id) && !delayedCompleted.has(t.id),
  ).length;

  const handleDragStart = (event: DragStartEvent) => {
    setCrossDayLanding(false);
    maxDragDistRef.current = 0;
    dragStartedAtRef.current = performance.now();
    hapticGrab();
    lastDragOverIdRef.current = null;
    setIsAnyDragging(true);
    setDragActiveId(String(event.active.id));
    if (openSteps.size) {
      setOpenSteps(new Set());
      setCollapsedForDrag(true);
    }
    // Grabbing a header tucks every section down to its bare header row so
    // sections reorder as whole blocks; they re-expand on drop.
    const grabbedSectionId = sectionIdFromSortable(event.active.id);
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
    setDraggingSectionId(grabbedSectionId);
    computeActiveAreaLimits(grabbedSectionId !== null);
    if (dayDrag && grabbedSectionId === null) {
      const grabbed = tasks.find((t) => t.id === String(event.active.id));
      const rect =
        event.active.rect.current.initial ??
        listRootRef.current
          ?.querySelector<HTMLElement>(
            `[data-row][data-task-id="${CSS.escape(String(event.active.id))}"]`,
          )
          ?.getBoundingClientRect() ??
        null;
      const ev = event.activatorEvent as MouseEvent | TouchEvent | null;
      const point = ev && 'touches' in ev ? ev.touches[0] : (ev as MouseEvent | null);
      if (grabbed && !grabbed.completed && rect && point && typeof point.clientX === 'number') {
        dayDrag.follow({
          task: { ...grabbed, order: grabbed.order ?? 0 } as BoardTask,
          from: todayYmd(),
          fromIndex: -1,
          tags: [],
          x: point.clientX,
          y: point.clientY,
          rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        });
      }
    }
  };

  // Boundary for the drag corridor. Header drags are confined to the header
  // stack (a section can never sit between unsectioned tasks). popLayout-
  // exiting rows are position: absolute at their old spot while they fade —
  // they must not count, or the corridor stays sized to the pre-collapse
  // layout.
  const computeActiveAreaLimits = (headersOnly = false) => {
    const activeNodes = Array.from(
      document.querySelectorAll(
        headersOnly ? '[data-section-header]' : '[data-is-active="true"]',
      ),
    ).filter((n) => getComputedStyle(n as HTMLElement).position !== 'absolute');
    const container = scrollContainerRef.current;

    if (activeNodes.length > 0 && container) {
      const containerRect = container.getBoundingClientRect();
      const rects = activeNodes.map((n) => n.getBoundingClientRect());

      // Calculate limits relative to the container's *content* top
      // We add scrollTop because we want the position relative to the start of the scrollable content
      const top = Math.min(
        ...rects.map((r) => r.top - containerRect.top + container.scrollTop),
      );
      const bottom = Math.max(
        ...rects.map((r) => r.bottom - containerRect.top + container.scrollTop),
      );

      activeAreaLimitsRef.current = { top, bottom };
    } else {
      activeAreaLimitsRef.current = null;
    }
  };

  // The tuck-in happens on the render *after* drag start, so the corridor
  // measured at drag start spans the old expanded list — remeasure once the
  // compact layout is in and again when the exit fades finish.
  useEffect(() => {
    if (draggingSectionId === null) return;
    const remeasure = () => computeActiveAreaLimits(true);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(remeasure);
    });
    const settle = window.setTimeout(remeasure, 260);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(settle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draggingSectionId]);

  // Same story as the section tuck-in above: the steps panel closes on the
  // render *after* drag start, so the corridor measured at drag start still
  // spans the expanded row and lets the drag run far past the list.
  useEffect(() => {
    if (!collapsedForDrag) return;
    const remeasure = () =>
      computeActiveAreaLimits(draggingSectionId !== null);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(remeasure);
    });
    const settle = window.setTimeout(remeasure, 300);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(settle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsedForDrag]);

  const maxDragDistRef = useRef(0);
  const dragStartedAtRef = useRef(0);
  const handleDragMove = (event: DragMoveEvent) => {
    const dist = Math.max(Math.abs(event.delta.x), Math.abs(event.delta.y));
    if (dist > maxDragDistRef.current) maxDragDistRef.current = dist;
  };

  const handleDragCancel = () => {
    dayDrag?.cancel();
    if (maxDragDistRef.current >= 5) lastSortDragAt = performance.now();
    setDropSectionId(undefined);
    setSlotTarget(null);
    setIsAnyDragging(false);
    setDragActiveId(null);
    setCollapsedForDrag(false);
    clearDraggingSection();
    activeAreaLimitsRef.current = null;
  };

  const lastDragOverIdRef = useRef<string | number | null>(null);
  const handleDragOver = (event: DragOverEvent) => {
    const overId = event.over?.id;
    const slotSectionId = overId != null ? sectionIdFromEmptySlot(overId) : null;
    if (slotSectionId) {
      setDropSectionId(slotSectionId);
      setSlotTarget({
        sectionId: slotSectionId,
        hole: event.active.rect.current.initial?.height ?? 0,
        slot: event.over?.rect.height ?? 0,
      });
    } else {
      setSlotTarget(null);
    }
    if (
      !slotSectionId &&
      hasSections &&
      draggingSectionId === null &&
      overId != null
    ) {
      const from = rowIds.indexOf(String(event.active.id));
      const to = rowIds.indexOf(String(overId));
      if (from !== -1 && to !== -1) {
        const projected = arrayMove(rows, from, to);
        let target: string | null = null;
        for (let i = to - 1; i >= 0; i--) {
          const row = projected[i];
          if (row.kind === 'header') {
            target = row.section.id;
            break;
          }
        }
        setDropSectionId(target);
      }
    }
    if (
      overId != null &&
      overId !== event.active.id &&
      overId !== lastDragOverIdRef.current
    ) {
      lastDragOverIdRef.current = overId;
      hapticTick();
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const travelled = Math.max(
      maxDragDistRef.current,
      Math.abs(event.delta.x),
      Math.abs(event.delta.y),
    );
    if (travelled >= 5) lastSortDragAt = performance.now();
    setDropSectionId(undefined);
    setSlotTarget(null);
    setIsAnyDragging(false);
    setDragActiveId(null);
    setCollapsedForDrag(false);
    activeAreaLimitsRef.current = null;
    if (dayDrag?.release()) {
      setCrossDayLanding(!!dayDrag.landing());
      clearDraggingSection();
      return;
    }
    const { active, over } = event;

    const activeSectionId = sectionIdFromSortable(active.id);

    // A held tap on a task can activate the delay-based sort sensor without
    // movement, and dnd-kit then swallows the detail-sheet click. Section
    // headers have a dedicated reorder handle, so a stationary handle release
    // should do nothing rather than toggling the section.
    if (travelled < 5 && typeof active.id === 'string') {
      clearDraggingSection();
      const heldMs = performance.now() - dragStartedAtRef.current;
      if (!activeSectionId && heldMs < TAP_AFTER_LIFT_MS) {
        setActionSheetId(active.id);
      } else {
        lastSortDragAt = performance.now();
      }
      return;
    }

    if (!over || active.id === over.id) {
      clearDraggingSection();
      return;
    }

    const oldIndex = rowIds.indexOf(String(active.id));
    const slotSectionId = activeSectionId
      ? null
      : sectionIdFromEmptySlot(over.id);
    const slotHeaderIndex = slotSectionId
      ? rowIds.indexOf(sectionSortableId(slotSectionId))
      : -1;
    const newIndex = slotSectionId
      ? slotHeaderIndex === -1
        ? -1
        : oldIndex < slotHeaderIndex
          ? slotHeaderIndex
          : slotHeaderIndex + 1
      : rowIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
      clearDraggingSection();
      return;
    }

    // Dragging a section header reorders sections; tasks follow their section
    // by id, so only the header order needs persisting. The sections stay
    // tucked until the drop transition finishes settling the header into its
    // compact slot — expanding at the same instant moves the target under it
    // and reads as a bounce.
    if (activeSectionId) {
      if (!onReorderSections) {
        clearDraggingSection();
        return;
      }
      const movedIds = arrayMove(rowIds, oldIndex, newIndex);
      const visibleSectionIds = movedIds
        .map((id) => sectionIdFromSortable(id))
        .filter((id): id is string => !!id);
      const orderedSectionIds = [
        ...visibleSectionIds,
        ...sectionsSorted
          .map((sec) => sec.id)
          .filter((id) => !visibleSectionIds.includes(id)),
      ];
      hapticTick();
      onReorderSections(orderedSectionIds);
      clearDraggingSection(280);
      return;
    }

    if (!onReorder) return;

    // Dragging a task: recompute its position AND its section from where it
    // landed — every task belongs to the header above it (none = unsectioned).
    const movedRows = arrayMove(rows, oldIndex, newIndex);
    if (slotSectionId) flipNext([], { exclude: String(active.id) });
    persistRowOrder(movedRows);
  };

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, task: Task) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const id = `task:${task.id}`;
    window.dispatchEvent(
      new CustomEvent('task-menu-open', {
        detail: { id },
      }),
    );

    setMenu((prev) => {
      if (prev?.id === task.id) return null;
      const MENU_W = 160;
      const MENU_H = 80;
      const GAP = 8;
      const MARGIN = 10;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      let left = rect.left + rect.width / 2 - MENU_W / 2;
      left = Math.max(MARGIN, Math.min(left, vw - MENU_W - MARGIN));

      let top = rect.bottom + GAP;
      if (top + MENU_H > vh - MARGIN) {
        top = rect.top - MENU_H - GAP;
      }
      return { id: task.id, top, left };
    });
  };

  const dragActiveTask = dragActiveId
    ? tasks.find((t) => t.id === dragActiveId) ?? null
    : null;
  const dragActiveSectionId = dragActiveId
    ? sectionIdFromSortable(dragActiveId)
    : null;
  const dragActiveSection = dragActiveSectionId
    ? sections.find((sec) => sec.id === dragActiveSectionId) ?? null
    : null;

  const restrictToActiveArea: Modifier = ({ transform, draggingNodeRect }) => {
    const limits = activeAreaLimitsRef.current;
    const container = scrollContainerRef.current;

    // Apply parent restriction first
    const parentRestricted = restrictToParentElement({
      transform,
      draggingNodeRect,
    } as any);
    const verticalRestricted = restrictToVerticalAxis({
      transform: parentRestricted,
      draggingNodeRect,
    } as any);

    if (limits !== null && draggingNodeRect && container) {
      const containerRect = container.getBoundingClientRect();
      const currentScrollTop = container.scrollTop;

      // Calculate absolute viewport boundaries for the active area based on current scroll
      const limitTop = containerRect.top - currentScrollTop + limits.top;
      const limitBottom = containerRect.top - currentScrollTop + limits.bottom;

      let newY = verticalRestricted.y;

      const overhang = draggingNodeRect.height / 2;

      const currentBottom = draggingNodeRect.bottom + newY;
      if (currentBottom > limitBottom + overhang) {
        newY = limitBottom + overhang - draggingNodeRect.bottom;
      }

      const currentTop = draggingNodeRect.top + newY;
      if (currentTop < limitTop - overhang) {
        newY = limitTop - overhang - draggingNodeRect.top;
      }

      return {
        ...verticalRestricted,
        y: newY,
      };
    }
    return verticalRestricted;
  };
  return (
    <>
      <div
        ref={listRootRef}
        dir="ltr"
        className="w-full px-1.5 pt-0 pb-3 overflow-visible md:px-4"
      >
        <div className="w-full" data-hint="task-list">
        {/* Keep the meter above the last checked row until the recap replaces it. */}
        {!showCleared && header}
        <div
          className={`-mx-1.5 -mb-1 -mt-0.5 space-y-0 overflow-y-visible px-1.5 pb-1 pt-0.5 md:-mx-4 md:px-4 ${exitAction ? 'overflow-x-visible' : 'overflow-x-clip'}`}
          ref={scrollContainerRef}
        >
          {tasks.length === 0 && !exitAction ? (
            /* Empty State: No Tasks at all */
            <AddTaskComposerRow
              label="Add your first goal"
              firstGoal
              footer={firstGoalFooter}
              onClick={() =>
                onAddRequested('', null, { preselectToday: true })
              }
            />
          ) : tasks.length > 0 &&
            sortedVisibleTasks.length === 0 &&
            !exitAction ? (
            /* Empty State: Tasks exist but all filtered/completed */
            !(allTasksCompleted || filtersActive) ? (
              <AddTaskComposerRow
                label="Add another goal"
                onClick={() =>
                  onAddRequested('', null, { preselectToday: true })
                }
              />
            ) : (
            <div className={`overflow-hidden ${HOME_CARD_SURFACE} ${showCleared ? 'motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200' : ''}`}>
            {showCleared ? (
              <DayClearedState
                doneCount={tasks.length}
                habitCount={tasks.filter((t) => taskKind(t) === 'weekly').length}
                focusMinutes={Math.floor(tasks.reduce((sum, t) => sum + (t.frogodoroSession?.focusTime ?? 0), 0) / 60)}
                hideActions={hideAddControls}
                onAddTask={() =>
                  onAddRequested('', null, { preselectToday: true })
                }
                onShowCompleted={onShowCompleted}
              />
            ) : (
              <FilteredEmptyState
                hidden={tasks.length}
                onClearAll={onClearFilters}
              />
            )}
            </div>
            )
          ) : (
            /* List Content */
            <TodayGroupGrabContext.Provider value={todayGroupGrab}>
            <DndContext
              sensors={sensors}
              collisionDetection={
                draggingSectionId !== null
                  ? closestCenter
                  : pointerMidpointCollision
              }
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragMove={handleDragMove}
              onDragEnd={handleDragEnd}
              onDragCancel={handleDragCancel}
              modifiers={dayDrag ? undefined : [restrictToActiveArea]}
              autoScroll={dayDrag ? { canScroll: () => !dayDrag.overStrip() } : undefined}
              measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            >
              {/* Single list: finished tasks reorder to the bottom in place,
                  no separate section / fancy transition between groups. */}
              <div className="relative overflow-visible">
                <SortableContext
                  items={activeTaskIds}
                  strategy={verticalListSortingStrategy}
                >
                  <AnimatePresence initial={false} mode="popLayout">
                    {[
                      ...rows,
                      ...(showListFooter
                        ? [{ kind: 'list-footer' } as const]
                        : []),
                      ...completedTasks.map(
                        (task) => ({ kind: 'task', task }) as ListRow,
                      ),
                    ].map((row) => {
                      if (row.kind === 'list-footer') {
                        return (
                          <div
                            key="list-footer"
                            data-list-footer
                            style={
                              slotPreview
                                ? {
                                    transform: `translate3d(0, ${slotPreview.shifts.get('list-footer') ?? 0}px, 0)`,
                                    transition: SORT_TRANSITION_CSS,
                                  }
                                : isAnyDragging
                                  ? { transition: SORT_TRANSITION_CSS }
                                  : undefined
                            }
                            className={`relative ${rows.some((r) => r.kind === 'header') ? 'pt-2' : ''}`}
                          >
                            <AddTaskComposerRow
                              onClick={() =>
                                onAddRequested('', null, { preselectToday: true })
                              }
                            />
                            {onToggleCompleted && doneTodayCount > 0 && (
                              <CompletedTodayBar
                                count={doneTodayCount}
                                expanded={filters.showCompleted}
                                onToggle={onToggleCompleted}
                              />
                            )}
                          </div>
                        );
                      }
                      if (row.kind === 'header') {
                        const s = row.section;
                        return (
                          <SortableSectionHeader
                            key={sectionSortableId(s.id)}
                            section={s}
                            count={row.count}
                            doneCount={row.doneCount}
                            isDropTarget={dropSectionId === s.id}
                            slotDroppable={draggingSectionId === null}
                            previewShift={slotPreview?.shifts.get(
                              sectionSortableId(s.id),
                            )}
                            slotHoleHeight={
                              slotPreview?.sectionId === s.id
                                ? slotPreview.hole
                                : undefined
                            }
                            onToggleCollapsed={() => {
                              hapticTick();
                              flipNext(
                                s.collapsed
                                  ? sortedActiveTasks
                                      .filter((t) => t.sectionId === s.id)
                                      .map((t) => t.id)
                                  : [],
                              );
                              onSetSectionCollapsed?.(s.id, !s.collapsed);
                            }}
                            onAddTask={selection?.active ? undefined : () => onAddRequested('', null, {
                              preselectToday: true,
                              sectionId: s.id,
                            })}
                          />
                        );
                      }
                      const task = row.task;
                      const isCompleted = task.completed || vSet.has(task.id);
                      const isHintPeekPrimary = task.id === hintPeekTaskId;
                      const isMenuOpen = menu?.id === task.id;
                      const isExitingLater =
                        exitAction?.id === task.id &&
                        exitAction.type === 'later';

                      return (
                        <SortableTaskItem
                          key={task.id}
                          task={task}
                          dropGapOff={dropLanded}
                          previewShift={slotPreview?.shifts.get(task.id)}
                          hidePreviewHole={
                            !!slotPreview && task.id === dragActiveId
                          }
                          isDone={isCompleted}
                          completionHeight={isCompleted ? delayedCompleted.get(task.id)?.height : undefined}
                          lastOpenGoal={!isCompleted && !selection?.active && tasks.length - doneTodayCount === 1}
                          isMenuOpen={isMenuOpen}
                          isExitingLater={isExitingLater}
                          renderBullet={renderBullet}
                          handleTaskToggle={handleTaskToggle}
                          onMenuOpen={openMenu}
                          getTagDetails={getTagDetails}
                          isDragDisabled={isCompleted}
                          isWeekly={taskKind(task) === 'weekly'}
                          isGlowActive={isCompleted ? false : isGlowActive}
                          disableLayout={isCompleted ? true : isAnyDragging}
                          isSortDragging={isAnyDragging}
                          onDoLater={
                            !isCompleted && onDoLater
                              ? (t) => {
                                  setExitAction({ id: t.id, type: 'later' });
                                  setTimeout(() => onDoLater(t.id), 0);
                                  setTimeout(() => setExitAction(null), 800);
                                }
                              : undefined
                          }
                          onSkipToday={
                            !isCompleted
                              ? (t) => {
                                  requestSkipToday(t.id);
                                }
                              : undefined
                          }
                          onStartTimer={
                            !isCompleted && onStartTimer
                              ? (t, o) => onStartTimer(t, o)
                              : undefined
                          }
                          onOpenDetail={
                            task.isStarter ? undefined : (t) => setActionSheetId(t.id)
                          }
                          onToggleChecklistItem={
                            isCompleted ? undefined : toggleChecklistItem
                          }
                          stepsOpen={!isAnyDragging && openSteps.has(task.id)}
                          onToggleSteps={() => toggleSteps(task.id)}
                          paused={paused}
                          hintPeekPrimary={isHintPeekPrimary}
                          isGuest={isGuest}
                          isDesktop={!usesSwipeTrays}
                          isNextTimed={task.id === nextTimedTaskId}
                          showFocusNudge={!selection?.active && task.id === focusNudge.taskId}
                          onAcceptFocusNudge={focusNudge.accept}
                          onDismissFocusNudge={focusNudge.dismiss}
                        />
                      );
                    })}
                  </AnimatePresence>
                </SortableContext>
              </div>
              {typeof document !== 'undefined' &&
                createPortal(
                  <DragOverlay dropAnimation={crossDayLanding ? landingDrop : crossDayDrop ? null : DROP_ANIMATION} zIndex={70}>
                    {dragActiveTask ? (
                      <TaskDragPreview
                        task={dragActiveTask}
                        tags={(dragActiveTask.tags ?? [])
                          .map((tagId) => getTagDetails(tagId))
                          .filter(
                            (tag): tag is NonNullable<typeof tag> => !!tag,
                          )}
                      />
                    ) : dragActiveSection ? (
                      <SectionDragPreview name={dragActiveSection.name} />
                    ) : null}
                  </DragOverlay>,
                  document.body,
                )}
            </DndContext>
            </TodayGroupGrabContext.Provider>
          )}
        </div>
        </div>
      </div>

      <TaskMenu
        menu={menu}
        onClose={() => setMenu(null)}
        isDone={
          menu
            ? tasks.find((t) => t.id === menu.id)?.completed ||
              vSet.has(menu.id)
            : false
        }
        onAddTags={(id) => {
          if (isGuest) {
            router.push('/login');
            setMenu(null);
            return;
          }
          setTagPopup({ open: true, taskId: id });
        }}
        addTagsPosition="second"
        onDoLater={
          onDoLater
            ? () => {
                // onDoLater prop is already wrapped in page.tsx for auth check
                if (menu) {
                  const id = menu.id;
                  setExitAction({ id, type: 'later' });
                  setTimeout(() => onDoLater(id), 0);
                  setTimeout(() => setExitAction(null), 800); // Clear after animation
                }
              }
            : undefined
        }
        onToggleRepeat={
          onToggleRepeat
            ? () => {
                // onToggleRepeat prop is already wrapped in page.tsx for auth check
                if (menu) {
                  const id = menu.id;
                  onToggleRepeat(id);
                  setMenu(null);
                }
              }
            : undefined
        }
        isWeekly={
          menu
            ? tasks.find((t) => t.id === menu.id)?.type === 'weekly' ||
              (menu && weeklyIds.has(menu.id))
            : false
        }
        onDelete={() => {
          if (isGuest) {
            router.push('/login');
            setMenu(null);
            return;
          }
          if (menu) {
            const t = tasks.find((it) => it.id === menu.id);
            if (t) {
              setDialog({
                task: t,
                kind: taskKind(t) as 'regular' | 'weekly' | 'backlog',
              });
            }
          }
          setMenu(null);
        }}
        onEdit={(taskId) => {
          if (isGuest) {
            router.push('/login');
            setMenu(null);
            return;
          }
          if (menu) {
            const t = tasks.find((it) => it.id === menu.id);
            if (t) {
              setDialog({ task: t, kind: 'edit' });
            }
          }
          setMenu(null);
        }}
        onSchedule={
          onScheduleTask
            ? (taskId) => {
                if (isGuest) {
                  router.push('/login');
                  setMenu(null);
                  return;
                }
                if (menu) {
                  const t = tasks.find((it) => it.id === menu.id);
                  if (t) {
                    setScheduleDialog({ task: t });
                  }
                }
                setMenu(null);
              }
            : undefined
        }
        onStartTimer={
          onStartTimer
            ? () => {
                if (menu) {
                  const t = tasks.find((it) => it.id === menu.id);
                  if (t) {
                    onStartTimer(t);
                  }
                }
                setMenu(null);
              }
            : undefined
        }
      />

      <SectionsManagerSheet
        open={sectionsManagerOpen}
        onClose={() => setSectionsManagerOpen(false)}
        sections={sectionsSorted}
        taskCounts={sectionTaskCounts}
        tags={userTags}
        canCreate={!!onCreateSection && sections.length < 10}
        onEdit={(sectionId) => setSectionEditor({ mode: 'edit', sectionId })}
        onCreate={() => setSectionEditor({ mode: 'create' })}
      />

      {(() => {
        const editing =
          sectionEditor?.mode === 'edit'
            ? sections.find((s) => s.id === sectionEditor.sectionId) ?? null
            : null;
        return (
          <SectionEditorSheet
            open={!!sectionEditor}
            mode={sectionEditor?.mode === 'edit' ? 'edit' : 'create'}
            initialName={editing?.name ?? ''}
            initialTagIds={editing?.tagIds ?? []}
            tags={userTags}
            tagOwners={Object.fromEntries(
              sections
                .filter((sec) => sec.id !== editing?.id)
                .flatMap((sec) =>
                  (sec.tagIds ?? []).map((id) => [id, sec.name] as const),
                ),
            )}
            existingNames={sections.map((sec) => sec.name)}
            onClose={() => setSectionEditor(null)}
            onSave={(name, tagIds) => {
              for (const other of sections) {
                if (other.id === editing?.id) continue;
                const kept = (other.tagIds ?? []).filter(
                  (id) => !tagIds.includes(id),
                );
                if (kept.length !== (other.tagIds ?? []).length) {
                  onUpdateSection?.(other.id, { tagIds: kept });
                }
              }
              if (editing) onUpdateSection?.(editing.id, { name, tagIds });
              else onCreateSection?.(name, tagIds);
            }}
            onDelete={
              editing ? () => onDeleteSection?.(editing.id) : undefined
            }
          />
        );
      })()}

      <TagsPopup
        open={tagPopup.open}
        taskId={tagPopup.taskId}
        initialTags={tasks.find((t) => t.id === tagPopup.taskId)?.tags}
        onClose={() => setTagPopup({ open: false, taskId: null })}
        onSave={(taskId, newTags) => {
          const t = tasks.find((x) => x.id === taskId);
          const save = (scope: 'one' | 'all') =>
            onUpdateTags
              ? onUpdateTags(taskId, newTags, scope)
              : handleTagSave(taskId, newTags, scope);
          maybeScoped(!!t?.repeatGroupId, save);
        }}
      />

      {(() => {
        const sheetTask = actionSheetId
          ? tasks.find((t) => t.id === actionSheetId) ?? null
          : null;
        const close = () => setActionSheetId(null);
        if (!sheetTask) {
          return (
            <TaskDetailSheet
              open={false}
              onOpenChange={(o) => !o && close()}
              task={null}
              isCompleted={false}
              isWeekly={false}
            />
          );
        }
        const isWeekly =
          sheetTask.type === 'weekly' || weeklyIds.has(sheetTask.id);
        const isCompletedTask =
          !!sheetTask.completed || vSet.has(sheetTask.id);
        return (
          <TaskDetailSheet
            open={!!actionSheetId}
            onOpenChange={(o) => !o && close()}
            task={sheetTask as any}
            tags={userTags}
            isCompleted={isCompletedTask}
            isWeekly={isWeekly}
            onComplete={() => handleTaskToggle(sheetTask)}
            onStartTimer={
              onStartTimer ? () => onStartTimer(sheetTask as any) : undefined
            }
            onEdit={
              onEditTask
                ? () =>
                    setDialog({
                      task: sheetTask as any,
                      kind: 'edit',
                    })
                : undefined
            }
            onAddTags={
              !isGuest
                ? () => setTagPopup({ open: true, taskId: sheetTask.id })
                : undefined
            }
            onSchedule={
              onScheduleTask
                ? () => setScheduleDialog({ task: sheetTask as any })
                : undefined
            }
            onSetRepeat={
              onSetRepeat
                ? (mode, dayOfWeek, endDate, rule) =>
                    onSetRepeat(sheetTask.id, mode, dayOfWeek, endDate, rule)
                : undefined
            }
            onDoLater={
              onDoLater && !isCompletedTask
                ? () => {
                    setExitAction({ id: sheetTask.id, type: 'later' });
                    setTimeout(() => onDoLater(sheetTask.id), 0);
                    setTimeout(() => setExitAction(null), 800);
                  }
                : undefined
            }
            onSkipToday={
              (isWeekly ||
                (sheetTask.repeatMode && sheetTask.repeatMode !== 'none')) &&
              !isCompletedTask
                ? () => requestSkipToday(sheetTask.id)
                : undefined
            }
            onDelete={() =>
              setDialog({
                task: sheetTask as any,
                kind: taskKind(sheetTask as any) as
                  | 'regular'
                  | 'weekly'
                  | 'backlog',
              })
            }
            onUpdateDetails={
              onUpdateDetails
                ? (details) => onUpdateDetails(sheetTask.id, details)
                : undefined
            }
            onDuplicate={
              onDuplicate ? (when) => onDuplicate(sheetTask.id, when) : undefined
            }
          />
        );
      })()}

      {onEditTask && (
        <EditTaskDialog
          open={dialog?.kind === 'edit'}
          initialText={dialog?.task.text ?? ''}
          busy={busy}
          onClose={() => setDialog(null)}
          onSave={async (newText) => {
            if (!dialog) return;
            const t = dialog.task;
            setDialog(null);
            maybeScoped(!!t.repeatGroupId, (scope) =>
              onEditTask(t.id, newText, scope),
            );
          }}
        />
      )}

      {onScheduleTask && (
        <TimePopup
          open={!!scheduleDialog}
          taskName={scheduleDialog?.task.text ?? ''}
          initialStartTime={scheduleDialog?.task.startTime || ''}
          initialReminder={scheduleDialog?.task.reminder || ''}
          busy={busy}
          onClose={() => setScheduleDialog(null)}
          onSave={async (data) => {
            if (!scheduleDialog) return;
            const t = scheduleDialog.task;
            setScheduleDialog(null);
            maybeScoped(!!t.repeatGroupId, (scope) =>
              onScheduleTask(t.id, data, scope),
            );
          }}
        />
      )}

      <EditScopeDialog
        open={!!pendingScope}
        onClose={() => setPendingScope(null)}
        onChoose={(scope) => {
          pendingScope?.run(scope);
          setPendingScope(null);
        }}
      />

      <DeleteDialog
        open={!!dialog && dialog.kind !== 'edit'}
        variant={dialogVariant === 'edit' ? 'regular' : dialogVariant}
        itemLabel={dialog?.task.text}
        repeatMode={dialog?.task.repeatMode}
        busy={busy}
        onClose={() => setDialog(null)}
        onDeleteToday={
          dialogVariant !== 'backlog' && dialogVariant !== 'edit'
            ? confirmDeleteToday
            : undefined
        }
        onDeleteAll={
          dialogVariant === 'weekly'
            ? confirmDeleteWeek
            : dialogVariant === 'backlog'
              ? confirmDeleteToday
              : undefined
        }
      />

      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(15px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
