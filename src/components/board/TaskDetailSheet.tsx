'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  FileText,
  ListChecks,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  Pencil,
  Repeat,
  RotateCcw,
  SkipForward,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Icon as AppIcon } from '@/components/ui/Icon';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { TimerClockIcon } from '@/components/ui/TimerClockIcon';
import Fly from '@/components/ui/fly';
import type { ChecklistItem } from '@/hooks/useTaskData';
import type { RepeatMode, RepeatRule } from '@/components/ui/quick-add/utils';
import {
  monthlyRepeatLabel,
  customRepeatLabel,
  formatEndDateLabel,
} from '@/components/ui/quick-add/utils';
import { parseYmd, todayYmd } from '@/components/board/helpers';
import { useBuddyState, type BuddyTaskState } from '@/hooks/useBuddyState';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { REMINDER_OFFSET_OPTIONS } from '@/components/ui/quick-add/constants';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { BuddyTaskInvite } from '@/components/ui/buddy/BuddyTaskInvite';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { useUIStore } from '@/lib/uiStore';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { revealInScroller } from '@/lib/revealInScroller';
import { ChecklistEditor, checklistRewardHint } from './ChecklistEditor';
import { normalizeChecklistRewards } from '@/lib/checklist';
import {
  LeapStageMark,
  StreakFlame,
} from '@/components/ui/TaskAdornments';
import { useLeapView } from '@/components/leap/useLeapView';
import { leagueName, leagueTitle } from '@/components/leap/leapCopy';
import { taskFlyWorthNow } from '@/lib/flyValue';
import { TaskRepeatPopup } from './TaskRepeatPopup';
import RichNotesEditor, { NotesView } from './RichNotesEditor';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface TaskDetailTask {
  id: string;
  text: string;
  type?: string;
  isTutorial?: boolean;
  isStarter?: boolean;
  tags?: string[];
  notes?: string;
  checklist?: ChecklistItem[];
  repeatMode?: RepeatMode;
  repeatEndDate?: string;
  repeatRule?: RepeatRule;
  startTime?: string;
  endTime?: string;
  reminder?: string;
  dayOfWeek?: number;
  /** Consecutive-completion streak for a repeating task, as of today. */
  streak?: number;
}

interface TaskDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskDetailTask | null;
  isCompleted: boolean;
  isWeekly: boolean;
  tags?: { id: string; name: string; color: string }[];
  onComplete?: () => void;
  onStartTimer?: () => void;
  onDoLater?: () => void;
  onSkipToday?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onSetRepeat?: (
    mode: RepeatMode,
    dayOfWeek?: number,
    endDate?: string | null,
    rule?: RepeatRule | null,
  ) => void;
  onSchedule?: () => void;
  onAddTags?: () => void;
  onUpdateDetails?: (details: {
    notes?: string;
    checklist?: ChecklistItem[];
  }) => void;
  /** Duplicate a completed/past task onto a new day. */
  onDuplicate?: (when: 'today' | 'tomorrow') => void;
  /** Open a calendar to duplicate this task onto a specific picked date. */
  onPickDate?: () => void;
  /** True when the task sits on a past day. Past tasks get the minimal sheet. */
  isPast?: boolean;
  /** Date (YYYY-MM-DD) a new monthly repeat should anchor to. Defaults to today. */
  monthlyAnchorYmd?: string;
}

export default function TaskDetailSheet({
  open,
  onOpenChange,
  task,
  isCompleted,
  isWeekly,
  tags = [],
  onComplete,
  onStartTimer,
  onDoLater,
  onSkipToday,
  onEdit,
  onDelete,
  onSetRepeat,
  onSchedule,
  onAddTags,
  onUpdateDetails,
  onDuplicate,
  onPickDate,
  isPast = false,
  monthlyAnchorYmd,
}: TaskDetailSheetProps) {
  // Keep the last task around so the slide-down exit animation can still
  // render content after the parent clears `task` on close.
  const lastTaskRef = useRef<TaskDetailTask | null>(task);
  useEffect(() => {
    if (task) lastTaskRef.current = task;
  }, [task]);
  const displayTask = task ?? lastTaskRef.current;

  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [editingNotes, setEditingNotes] = useState(false);
  const [addingSteps, setAddingSteps] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const guidingRepeat = useUIStore((s) => s.activeHint?.guideId === 'streak');
  const [showRepeat, setShowRepeat] = useState(false);

  const { inset: kbInset, height: vvHeight } = useKeyboardInset(open);
  const [inputFocused, setInputFocused] = useState(false);
  const keyboardActive = inputFocused && kbInset > 0;

  // Seed local state only when a *different* task opens — not on every task
  // object change. Otherwise persisting a checklist edit re-runs this and snaps
  // the tab back to Notes.
  useEffect(() => {
    if (open && task) {
      setNotes(task.notes ?? '');
      setChecklist(task.checklist ?? []);
      setEditingNotes(false);
      setAddingSteps(false);
      setDetailsExpanded(false);
      setShowRepeat(false);
      setInputFocused(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const isEditableTarget = (el: EventTarget | null) => {
    const node = el as HTMLElement | null;
    if (!node) return false;
    return (
      node.tagName === 'INPUT' ||
      node.tagName === 'TEXTAREA' ||
      !!node.closest?.('[contenteditable="true"]')
    );
  };

  // Focus hopping between checklist rows fires blur→focus back-to-back; the
  // short delay keeps keyboardActive stable so the layout doesn't flash.
  const blurTimerRef = useRef<number | null>(null);
  const handleFocusCapture = (e: React.FocusEvent) => {
    if (!isEditableTarget(e.target)) return;
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    setInputFocused(true);
  };
  const handleBlurCapture = (e: React.FocusEvent) => {
    if (!isEditableTarget(e.target)) return;
    if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
    blurTimerRef.current = window.setTimeout(() => {
      blurTimerRef.current = null;
      setInputFocused(false);
    }, 120);
  };
  useEffect(
    () => () => {
      if (blurTimerRef.current !== null)
        window.clearTimeout(blurTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!keyboardActive) return;
    const timer = window.setTimeout(() => {
      const el = document.activeElement as HTMLElement | null;
      if (el && el.closest('[data-task-detail]') && isEditableTarget(el)) {
        revealInScroller(el);
      }
    }, 80);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyboardActive, kbInset, vvHeight]);

  const nestedOpenRef = useRef(false);
  const escapeRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || nestedOpenRef.current)
        return;
      e.preventDefault();
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable)
      ) {
        active.blur();
        return;
      }
      escapeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const tagDetails = useMemo(() => {
    const byId = new Map(tags.map((t) => [t.id, t] as const));
    const byName = new Map(tags.map((t) => [t.name, t] as const));
    return (id: string) => byId.get(id) ?? byName.get(id);
  }, [tags]);

  const buddyByTaskId = useBuddyState(open);
  const buddy = displayTask ? buddyByTaskId[displayTask.id] : undefined;
  const [showBuddyInvite, setShowBuddyInvite] = useState(false);
  nestedOpenRef.current = showRepeat || showBuddyInvite;
  const { data: leapView } = useLeapView(open);
  const router = useRouter();

  const notesText = useMemo(() => {
    if (!notes) return '';
    if (typeof window === 'undefined') return '';
    const doc = new DOMParser().parseFromString(notes, 'text/html');
    return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  }, [notes]);

  if (!displayTask) return null;

  const title = displayTask.text.trim();
  // Keep the edit icon attached to the last word when the title wraps.
  const lastWord = title.lastIndexOf(' ') + 1;

  // Past tasks (done or not) get the stripped-down sheet: a single primary
  // action (Undo when done, Complete otherwise) plus the duplicate options.
  // No notify/tags/notes/checklist/repeat editing on a past day.
  const minimal = isCompleted || isPast;

  const flushDetails = () => {
    commitNotes();
    const trimmed = checklist.filter((it) => it.text.trim());
    if (trimmed.length !== checklist.length) {
      setChecklist(trimmed);
      persist({ checklist: trimmed });
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) flushDetails();
    onOpenChange(next);
  };

  const close = () => handleOpenChange(false);
  escapeRef.current = close;
  const runAndClose = (fn?: () => void) => () => {
    flushDetails();
    fn?.();
    onOpenChange(false);
  };

  const persist = (next: { notes?: string; checklist?: ChecklistItem[] }) =>
    onUpdateDetails?.(next);

  const commitNotes = () => {
    if ((displayTask.notes ?? '') !== notes) persist({ notes });
  };

  const taskFlies = taskFlyWorthNow({
    checklist,
    streak: (displayTask.streak ?? 0) + (isCompleted ? 0 : 1),
  });
  // For weekly tasks use their stored weekday; otherwise anchor to the date the
  // task sits on (the column being edited), falling back to today.
  const repeatDay =
    displayTask.dayOfWeek ??
    (monthlyAnchorYmd
      ? parseYmd(monthlyAnchorYmd).getDay()
      : new Date().getDay());
  const repeatMode: RepeatMode = isWeekly && (!displayTask.repeatMode || displayTask.repeatMode === 'none')
    ? 'weekly'
    : displayTask.repeatMode ?? 'none';
  const repeatChipLabel = {
    daily: 'Daily',
    weekdays: 'Weekdays',
    weekend: 'Weekends',
    weekly: 'Every ' + DAY_NAMES[repeatDay],
    monthly: 'Monthly',
    custom: 'Custom',
    none: 'None',
  }[repeatMode];
  const repeatBaseLabel = repeatMode === 'custom' && displayTask.repeatRule
    ? customRepeatLabel(displayTask.repeatRule)
    : repeatMode === 'monthly'
      ? monthlyRepeatLabel(monthlyAnchorYmd ?? todayYmd())
      : repeatChipLabel;
  const repeatLabel =
    repeatMode !== 'none' && displayTask.repeatEndDate
      ? `${repeatBaseLabel} · until ${formatEndDateLabel(displayTask.repeatEndDate)}`
      : repeatBaseLabel;
  const isRepeating = repeatMode !== 'none';
  // A saved (backlog) task has no day yet, so there is no occurrence to share.
  const canShareWithBuddy = displayTask.type !== 'backlog';
  const streak = displayTask.streak ?? 0;

  const taskTags = displayTask.tags ?? [];
  const rewardItems = normalizeChecklistRewards(checklist);
  const stepsDone = rewardItems.filter((item) => item.done).length;
  const rewardHint = checklistRewardHint(rewardItems);
  const notesShown = editingNotes || !!notesText;
  const stepsShown = checklist.length > 0 || addingSteps;
  const shownTags = taskTags.map(tagDetails).filter((t): t is NonNullable<typeof t> => !!t);
  const hasSettings = !!(onSetRepeat || onSchedule || onAddTags || canShareWithBuddy);
  const compactSettings = hasSettings && (stepsShown || notesShown) && !guidingRepeat && !buddy;
  const settingsVisible = !keyboardActive && hasSettings && (!compactSettings || detailsExpanded);
  const summary = [
    isRepeating && repeatChipLabel,
    displayTask.startTime,
    shownTags[0]?.name,
  ].filter(Boolean).join(' · ');
  const showLeap = !!leapView?.enabled && !displayTask.isTutorial && !displayTask.isStarter &&
    (!displayTask.type || displayTask.type === 'regular' || displayTask.type === 'weekly');
  const showScheduleMeta = minimal || (!onSetRepeat && !onSchedule && !onAddTags);
  const hasMeta =
    isCompleted ||
    showLeap ||
    (isRepeating && streak > 0) ||
    (minimal && !!buddy) ||
    (showScheduleMeta && (isRepeating || !!displayTask.startTime || taskTags.length > 0));
  const reminderOffset = REMINDER_OFFSET_OPTIONS.find(option => option.value === displayTask.reminder);
  const buddyDoneToday =
    !!buddy &&
    buddy.status === 'active' &&
    (buddy.oneTime
      ? buddy.partnerCompletedDates.length > 0
      : buddy.partnerCompletedDates.includes(todayYmd()));

  return (
    <>
      <BaseSheet
        open={open}
        onOpenChange={handleOpenChange}
        className="max-h-[92dvh] bg-popover sm:max-w-[500px] sm:rounded-[26px]"
        zIndex={1400}
        showClose={false}
        bottomInset={keyboardActive ? kbInset : 0}
        panelStyle={{
          // A permanently composited sheet can land on a half pixel after sliding in.
          willChange: 'auto',
          maxHeight: keyboardActive && vvHeight ? Math.max(260, vvHeight - 8) : undefined,
        }}
      >
        {({ bindScroll }) => (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={displayTask.text}
            data-task-detail
            onFocusCapture={handleFocusCapture}
            onBlurCapture={handleBlurCapture}
            className="flex min-h-0 flex-col"
          >
            <div
              ref={bindScroll}
              className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-3 pt-1 [scrollbar-width:thin] narrow:px-4 sm:pt-5"
            >
              <div className="-mr-1.5 flex items-start">
                <div dir="auto" className="flex min-w-0 flex-1 items-start gap-2.5 pr-0.5 text-[clamp(18px,4.6vw,20px)] font-bold leading-[1.3] tracking-tight text-[#1e3928] [overflow-wrap:anywhere] dark:text-foreground">
                  {title.length <= 48 && (
                    <span className="shrink-0 narrow:hidden"><GoalArt text={title} /></span>
                  )}
                  {onEdit ? (
                    <button
                      type="button"
                      aria-label={`Edit task name, ${displayTask.text}`}
                      onClick={runAndClose(onEdit)}
                      className="group min-h-11 min-w-0 flex-1 rounded-lg py-2 text-balance text-start focus-visible:ring-2 focus-visible:ring-primary narrow:py-2.5"
                    >
                      {title.slice(0, lastWord)}
                      <span className="inline-flex max-w-full items-center gap-1.5 align-bottom">
                        <span className="min-w-0">{title.slice(lastWord)}</span>
                        <Pencil aria-hidden className="size-[15px] shrink-0 text-muted-foreground group-hover:text-primary" />
                      </span>
                    </button>
                  ) : (
                    <h2 className="min-w-0 py-2 text-balance narrow:py-2.5">{title}</h2>
                  )}
                </div>
                {onDelete && (
                  <button
                    type="button"
                    onClick={runAndClose(onDelete)}
                    aria-label="Delete task"
                    title="Delete"
                    className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-destructive active:bg-rose-500/10"
                  >
                    <Trash2 size={18} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="grid size-11 shrink-0 place-items-center rounded-full text-foreground/75"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-muted hover:bg-foreground/10">
                    <X size={17} strokeWidth={2.5} />
                  </span>
                </button>
              </div>
              <div>
                {hasMeta && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-semibold leading-5 narrow:text-xs">
                    {isCompleted && (
                      <span className="inline-flex min-h-7 max-w-full items-center [overflow-wrap:anywhere] gap-1 rounded-full bg-green-500/10 px-2.5 text-green-600 dark:text-green-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Completed
                      </span>
                    )}
                    {showLeap && leapView && (
                      <button
                        type="button"
                        onClick={runAndClose(() => router.push('/leap'))}
                        className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full bg-primary/10 px-2 text-[#34682f] transition-colors hover:bg-primary/15 active:bg-primary/20 dark:text-emerald-300"
                      >
                        <LeapStageMark />
                        <span className="truncate">{leagueTitle(leagueName(leapView))}</span>
                        <ChevronRight aria-hidden className="size-3.5 shrink-0" strokeWidth={2.75} />
                      </button>
                    )}
                    {isRepeating && streak > 0 && (
                      <span className="inline-flex h-8 items-center gap-1 rounded-full bg-orange-500/10 px-2.5 text-orange-800 dark:text-orange-300">
                        <StreakFlame />
                        <span className="tabular-nums">{streak} in a row</span>
                      </span>
                    )}
                    {minimal && buddy && (
                      <span className="inline-flex min-h-7 max-w-full items-center [overflow-wrap:anywhere] gap-1.5 rounded-full bg-[#447d3f]/10 pl-1 pr-2.5 text-[#3d7a38] dark:text-emerald-400">
                        <BuddyFrogFace indices={buddy.partnerIndices} size={20} />
                        {buddy.status === 'pending' ? (buddy.invitedByMe ? 'Waiting for' : 'Invite from') : 'With'} <bdi>{buddy.partnerName}</bdi>
                      </span>
                    )}
                    {showScheduleMeta && isRepeating && (
                      <span className="inline-flex min-h-7 max-w-full items-center [overflow-wrap:anywhere] gap-1 rounded-full bg-muted/70 px-2.5 text-muted-foreground">
                        <Repeat className="h-3.5 w-3.5" />
                        {repeatLabel}
                      </span>
                    )}
                    {showScheduleMeta && displayTask.startTime && (
                      <span className="inline-flex min-h-7 max-w-full items-center [overflow-wrap:anywhere] gap-1 rounded-full bg-muted/70 px-2.5 tabular-nums text-muted-foreground">
                        <Bell className="h-3.5 w-3.5" />
                        {displayTask.startTime}
                      </span>
                    )}
                    {showScheduleMeta &&
                      taskTags.map((tagId) => {
                        const t = tagDetails(tagId);
                        if (!t) return null;
                        return (
                          <span
                            key={tagId}
                            className="inline-flex min-h-7 max-w-full items-center [overflow-wrap:anywhere] gap-1.5 rounded-full bg-muted/70 px-2.5 text-muted-foreground"
                          >
                            <span
                              aria-hidden
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: t.color }}
                            />
                            {t.name}
                          </span>
                        );
                      })}
                  </div>
                )}

                {!minimal && (
                  <>
                    <div className="mt-4 flex flex-col gap-3 short:mt-3">
                      {stepsShown && (
                        <SectionCard
                          tint="teal"
                          icon={<ListChecks className="h-3.5 w-3.5" strokeWidth={2.75} />}
                          title="Steps"
                          aside={
                            checklist.length > 0 ? (
                              <span className="flex items-center gap-2 text-xs font-bold tabular-nums text-primary">
                                <span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-primary/15">
                                  <span
                                    className="block h-full origin-left rounded-full bg-primary motion-safe:transition-transform"
                                    style={{ transform: `scaleX(${stepsDone / rewardItems.length})` }}
                                  />
                                </span>
                                {stepsDone}/{rewardItems.length}
                              </span>
                            ) : null
                          }
                        >
                          <ChecklistEditor
                            hideRewardTrack
                            autoFocus={checklist.length === 0 ? 'new' : null}
                            items={checklist}
                            onChange={(next, { persist: persistNow }) => {
                              setChecklist(next);
                              if (persistNow) persist({ checklist: next });
                            }}
                          />
                          {rewardHint && (
                            <p className="mt-1 flex min-w-0 items-center gap-1.5 rounded-xl bg-primary/[0.08] px-2.5 py-2 text-[13px] font-medium leading-[18px] text-foreground/85">
                              <span className="grid h-4 w-4 shrink-0 place-items-center">
                                <Fly size={18} x={-1} y={-2} interactive={false} paused />
                              </span>
                              <span className="min-w-0">{rewardHint}</span>
                            </p>
                          )}
                        </SectionCard>
                      )}

                      {notesShown && (
                        <SectionCard
                          tint="sky"
                          icon={<FileText className="h-3.5 w-3.5" strokeWidth={2.75} />}
                          title="Notes"
                        >
                          {editingNotes ? (
                            <RichNotesEditor
                              value={notes}
                              onChange={setNotes}
                              autoFocus
                              onBlur={() => {
                                commitNotes();
                                setEditingNotes(false);
                              }}
                            />
                          ) : (
                            <NotesView
                              value={notes}
                              onEdit={() => setEditingNotes(true)}
                            />
                          )}
                        </SectionCard>
                      )}

                      {(!stepsShown || !notesShown || (compactSettings && !keyboardActive)) && (
                        <div className="flex gap-2.5">
                          {!stepsShown && (
                            <button
                              type="button"
                              className={DETAIL_ACTION_CLASS + ' bg-teal-500/10 text-teal-900 dark:text-teal-100'}
                              onClick={() => setAddingSteps(true)}
                            >
                              <ListChecks className="size-5 shrink-0 text-teal-700 dark:text-teal-300" strokeWidth={2.5} />
                              Add steps
                            </button>
                          )}
                          {!notesShown && (
                            <button
                              type="button"
                              className={DETAIL_ACTION_CLASS + ' bg-sky-500/10 text-sky-900 dark:text-sky-100'}
                              onClick={() => setEditingNotes(true)}
                            >
                              <FileText className="size-[18px] shrink-0 text-sky-700 dark:text-sky-300" strokeWidth={2.5} />
                              Add notes
                            </button>
                          )}
                          {compactSettings && !keyboardActive && (
                            <button
                              type="button"
                              aria-expanded={detailsExpanded}
                              onClick={() => {
                                setDetailsExpanded(!detailsExpanded);
                                if (!detailsExpanded) {
                                  requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ block: 'nearest' }));
                                }
                              }}
                              className={DETAIL_ACTION_CLASS + ' bg-muted px-2 py-1'}
                            >
                              <SlidersHorizontal className="size-4 shrink-0 text-foreground/60" />
                              <span className="min-w-0 text-left">
                                Details
                                {summary && !detailsExpanded && (
                                  <span className="block truncate text-xs font-medium text-foreground/65">{summary}</span>
                                )}
                              </span>
                              <ChevronDown className={'size-4 shrink-0 motion-safe:transition-transform ' + (detailsExpanded ? 'rotate-180' : '')} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {settingsVisible && (
                      <div ref={detailsRef} className="mt-3 short:mt-2">
                        {onSetRepeat && (
                          <PropertyRow
                            dataHint="repeat-button"
                            label="Repeat"
                            icon={<AppIcon name="repeat" className="size-6" />}
                            placeholder={!isRepeating}
                            onClick={() => setShowRepeat(true)}
                          >
                            {repeatLabel}
                          </PropertyRow>
                        )}
                        {onSchedule && (
                          <PropertyRow
                            label="Reminder"
                            icon={<Bell className="size-5 fill-amber-300 text-amber-700 dark:text-amber-400" />}
                            placeholder={!displayTask.startTime}
                            onClick={onSchedule}
                          >
                            {displayTask.startTime ? (
                              <span className="min-w-0 tabular-nums">
                                {displayTask.endTime &&
                                displayTask.endTime !== displayTask.startTime
                                  ? `${displayTask.startTime}–${displayTask.endTime}`
                                  : displayTask.startTime}
                                {reminderOffset && reminderOffset.minutes !== 0 && (
                                  <span className="block text-xs font-medium text-muted-foreground">{reminderOffset.label} {reminderOffset.minutes < 0 ? 'after' : 'before'}</span>
                                )}
                              </span>
                            ) : (
                              'Set time'
                            )}
                          </PropertyRow>
                        )}
                        {onAddTags && (
                          <PropertyRow
                            dataHint="task-tags-button"
                            dataTagIds={taskTags.join(',') || undefined}
                            label="Tags"
                            icon={<Tag className="size-5 fill-violet-200 text-violet-700 dark:fill-violet-900 dark:text-violet-300" />}
                            placeholder={shownTags.length === 0}
                            onClick={onAddTags}
                          >
                            {shownTags.length === 0 ? 'Add tag' : (
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span
                                  aria-hidden
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: shownTags[0].color }}
                                />
                                <span className="truncate">{shownTags[0].name}</span>
                                {shownTags.length > 1 && (
                                  <span className="shrink-0 text-muted-foreground">
                                    +{shownTags.length - 1}
                                  </span>
                                )}
                              </span>
                            )}
                          </PropertyRow>
                        )}
                        {canShareWithBuddy && (
                          <TaskBuddyRow
                            key={buddy?.bondId ?? displayTask.id}
                            buddy={buddy}
                            done={buddyDoneToday}
                            onInvite={() => setShowBuddyInvite(true)}
                          />
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {minimal && onDuplicate && (
                <div className="mt-4 border-t border-border/60 pt-3">
                  <p className="mb-2 text-center text-[13px] font-black text-muted-foreground">
                    Duplicate to
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={runAndClose(() => onDuplicate('today'))}
                      className="flex items-center justify-center gap-1.5 rounded-2xl border border-border/60 bg-muted/40 py-3 text-[14px] font-bold text-foreground transition-colors hover:bg-muted"
                    >
                      <CalendarPlus className="h-4 w-4 text-primary" /> Today
                    </button>
                    <button
                      onClick={runAndClose(() => onDuplicate('tomorrow'))}
                      className="flex items-center justify-center gap-1.5 rounded-2xl border border-border/60 bg-muted/40 py-3 text-[14px] font-bold text-foreground transition-colors hover:bg-muted"
                    >
                      <CalendarPlus className="h-4 w-4 text-primary" /> Tomorrow
                    </button>
                    {onPickDate && (
                      <button
                        onClick={runAndClose(onPickDate)}
                        className="col-span-2 flex items-center justify-center gap-1.5 rounded-2xl border border-border/60 bg-muted/40 py-3 text-[14px] font-bold text-foreground transition-colors hover:bg-muted"
                      >
                        <CalendarDays className="h-4 w-4 text-primary" /> Pick a date…
                      </button>
                    )}
                  </div>
                </div>
              )}

            </div>

            {!keyboardActive && (
              <div className="shrink-0 border-t border-border/70 px-5 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-3 narrow:px-4 sm:pb-5">
                {isCompleted ? (
                  onComplete && (
                    <button
                      onClick={runAndClose(onComplete)}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-muted font-bold hover:bg-foreground/10 active:bg-foreground/15"
                    >
                      <RotateCcw className="h-5 w-5 text-muted-foreground" />
                      Undo
                    </button>
                  )
                ) : (
                  <div className="relative flex shrink-0 flex-col gap-2.5">
                    {!minimal &&
                      (onStartTimer || (isRepeating && onSkipToday) || onDoLater) && (
                        <div className="relative flex overflow-hidden rounded-2xl bg-muted/70">
                          {onStartTimer && (
                            <TaskFocusButton
                              taskId={displayTask?.id ?? ''}
                              onClick={runAndClose(onStartTimer)}
                            />
                          )}
                          {onStartTimer &&
                            ((isRepeating && onSkipToday) || onDoLater) && (
                              <span
                                aria-hidden
                                className="my-3 w-px shrink-0 bg-foreground/15"
                              />
                            )}
                          {((isRepeating && onSkipToday) || onDoLater) && (
                            <button
                              type="button"
                              onClick={runAndClose(
                                isRepeating && onSkipToday ? onSkipToday : onDoLater,
                              )}
                              data-hint={
                                isRepeating && onSkipToday ? undefined : 'save-later-button'
                              }
                              aria-label={isRepeating && onSkipToday ? 'Skip today' : 'Save for later'}
                              className={SIDE_ACTION_CLASS}
                            >
                              {isRepeating && onSkipToday ? (
                                <SkipForward className="h-5 w-5 text-muted-foreground" strokeWidth={2.5} />
                              ) : (
                                <AppIcon name="saved" className="h-6 w-6" />
                              )}
                              {isRepeating && onSkipToday ? 'Skip today' : 'Later'}
                            </button>
                          )}
                        </div>
                      )}
                    <button
                      onClick={runAndClose(onComplete)}
                      disabled={!onComplete}
                      className={[
                        'group relative h-14 w-full overflow-hidden rounded-2xl text-[17px] font-bold transition-[transform,box-shadow] short:h-12 narrow:text-[15px] short:text-[15px]',
                        'bg-[#447d3f] text-white',
                        'shadow-[0_4px_0_0_#2c511a] ring-1 ring-[#2c511a]/40',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#447d3f]/40',
                        '[@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_5px_0_0_#2c511a] active:translate-y-1 active:shadow-none',
                        'disabled:pointer-events-none disabled:opacity-60 disabled:grayscale',
                      ].join(' ')}
                    >
                      <span className="relative z-10 flex items-center justify-center gap-2.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/90 shadow-sm short:h-8 short:w-8 narrow:h-8 narrow:w-8">
                          <Fly size={30} y={-2} interactive={false} />
                        </span>
                        <span>{onComplete ? 'Complete' : 'Upcoming'}</span>
                        {!!onComplete && taskFlies > 1 && (
                          <span
                            title={`Completing this now catches ${taskFlies} flies`}
                            className="rounded-full bg-white/25 px-2 py-1 text-[13px] font-black leading-none tabular-nums"
                          >
                            +{taskFlies}
                          </span>
                        )}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </BaseSheet>

      {displayTask && (
        <BuddyTaskInvite
          open={showBuddyInvite}
          taskId={displayTask.id}
          taskText={displayTask.text}
          schedule={isRepeating ? repeatLabel : 'Just once'}
          onClose={() => setShowBuddyInvite(false)}
        />
      )}

      <TaskRepeatPopup
        open={showRepeat}
        onClose={() => setShowRepeat(false)}
        currentMode={repeatMode}
        repeatDayLabel={DAY_NAMES[repeatDay]}
        monthlyLabel={monthlyRepeatLabel(monthlyAnchorYmd ?? todayYmd())}
        currentEndDate={displayTask?.repeatEndDate ?? null}
        currentRule={displayTask?.repeatRule ?? null}
        anchorYmd={monthlyAnchorYmd ?? todayYmd()}
        onChange={(mode, endDate, rule) => {
          onSetRepeat?.(mode, repeatDay, endDate, rule);
          setShowRepeat(false);
        }}
      />
    </>
  );
}

function SectionCard({
  icon,
  tint,
  title,
  aside,
  children,
}: {
  icon: React.ReactNode;
  tint: keyof typeof PROPERTY_TINT;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-muted/50 px-2 py-2">
      <div className="mb-1.5 flex h-9 items-center gap-2 border-b border-border/60 pb-1.5 pl-1 pr-2">
        <span
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${PROPERTY_TINT[tint]}`}
        >
          {icon}
        </span>
        <span className="text-[15px] font-bold text-foreground">{title}</span>
        {aside && <span className="ml-auto">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

const DETAIL_ACTION_CLASS =
  'flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-colors hover:bg-foreground/10 active:bg-foreground/15 narrow:gap-1.5 narrow:text-[13px]';

const SIDE_ACTION_CLASS =
  'flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 text-[15px] font-semibold leading-none text-foreground transition-colors hover:bg-foreground/5 active:bg-foreground/10 short:min-h-11 short:text-sm';

const PROPERTY_TINT = {
  sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
  teal: 'bg-teal-500/15 text-teal-700 dark:text-teal-400',
} as const;

function TaskBuddyRow({ buddy, done, onInvite }: {
  buddy?: BuddyTaskState;
  done: boolean;
  onInvite: () => void;
}) {
  const [cancel, setCancel] = useState<'idle' | 'confirm' | 'busy' | 'error'>('idle');
  const surface = 'mt-2 rounded-2xl bg-[#edf5e9] px-3 text-[#25462c] dark:bg-emerald-400/10 dark:text-emerald-100';
  if (!buddy) return (
    <button type="button" onClick={onInvite}
      className={surface + ' flex min-h-14 w-full items-center gap-2.5 text-sm font-bold transition-colors hover:bg-[#e2efd9] active:bg-[#d9eacd] dark:hover:bg-emerald-400/20'}>
      <AppIcon name="inviteFriends" className="size-8" />
      Goal buddy
      <span className="ml-auto flex items-center gap-1 text-[#387332] dark:text-emerald-300">
        Invite <ChevronRight aria-hidden className="size-4" strokeWidth={2.5} />
      </span>
    </button>
  );
  const pending = buddy.status === 'pending';
  const name = buddy.partnerName.trim().split(/\s+/)[0] || 'your buddy';
  const status = pending
    ? buddy.invitedByMe ? 'Waiting for ' : 'Invite from '
    : 'With ';
  const cancelInvite = async () => {
    if (cancel === 'busy') return;
    setCancel('busy');
    try {
      const response = await fetch(`/api/buddy/${buddy.bondId}/cancel`, { method: 'POST' });
      if (!response.ok) throw new Error();
      mutateFriendsCaches();
    } catch {
      setCancel('error');
    }
  };
  return (
    <div className={surface + ' py-2'}>
      <div className="flex min-h-11 items-center gap-2.5">
        <BuddyFrogFace indices={buddy.partnerIndices} size={38} zoom={1.9} centerY={0.54}
          className="shrink-0 bg-white/80 dark:bg-emerald-950" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold">Goal buddy</div>
          <div className="truncate text-[13px] font-medium" title={buddy.partnerName}>
            {status}<bdi>{name}</bdi>
          </div>
        </div>
        {done && <CheckCircle2 aria-label="Buddy completed this goal" className="size-6 shrink-0 text-primary" />}
        {pending && buddy.invitedByMe && cancel === 'idle' && (
          <button type="button" onClick={() => setCancel('confirm')}
            aria-label={`Cancel invite to ${buddy.partnerName}`}
            className="group -mr-1 flex min-h-11 shrink-0 items-center text-xs font-semibold">
            <span className="rounded-full bg-popover px-3 py-2 text-foreground/80 group-hover:text-rose-600 dark:group-hover:text-destructive">Cancel invite</span>
          </button>
        )}
      </div>
      {pending && buddy.invitedByMe && cancel !== 'idle' && (
        <div className="mt-2 border-t border-current/10 pt-2">
          {cancel === 'error' && <p role="alert" className="mb-1 text-sm">Couldn’t cancel the invite. Try again.</p>}
          <div className="flex gap-2 text-[13px] font-bold">
            <button type="button" disabled={cancel === 'busy'} onClick={() => setCancel('idle')}
              className="min-h-11 flex-1 rounded-xl bg-popover text-foreground">Keep invite</button>
            <button type="button" disabled={cancel === 'busy'} onClick={cancelInvite}
              className="min-h-11 flex-1 rounded-xl bg-rose-600 text-white disabled:opacity-70">
              {cancel === 'busy' ? 'Cancelling…' : 'Cancel invite'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PropertyRow({
  label,
  icon,
  onClick,
  dataHint,
  dataTagIds,
  placeholder = false,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  dataHint?: string;
  dataTagIds?: string;
  placeholder?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-hint={dataHint}
      data-tag-ids={dataTagIds}
      onClick={onClick}
      disabled={!onClick}
      className="flex min-h-12 w-full items-center gap-2.5 border-t border-border/60 py-2 text-left text-sm transition-colors first:border-0 disabled:cursor-default enabled:hover:bg-muted/60 enabled:active:bg-muted narrow:gap-2 narrow:text-[13px] short:min-h-11"
    >
      <span className="grid w-6 shrink-0 place-items-center">
        {icon}
      </span>
      <span className="shrink-0 font-semibold">{label}</span>
      <span className={`ml-auto flex min-w-0 items-center text-right tabular-nums ${placeholder ? 'font-medium text-foreground/60' : 'font-semibold text-foreground'}`}>
        {typeof children === 'string' ? <span className="break-words">{children}</span> : children}
      </span>
      {onClick && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" strokeWidth={2.5} />}
    </button>
  );
}

function formatTimer(seconds: number) {
  const safeSeconds = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function TaskFocusButton({
  taskId,
  onClick,
}: {
  taskId: string;
  onClick: () => void;
}) {
  const isFocusing = useFrogodoroStore(
    (state) => state.timerActive && state.selectedTaskId === taskId,
  );
  const timeLeft = useFrogodoroStore((state) =>
    state.timerActive && state.selectedTaskId === taskId ? state.timeLeft : 0,
  );
  const phase = useFrogodoroStore((state) => state.phase);
  const isRunning = useFrogodoroStore(
    (state) =>
      state.timerActive &&
      state.isRunning &&
      state.selectedTaskId === taskId,
  );

  return (
    <button
      type="button"
      onClick={onClick}
      data-hint="focus-button"
      aria-label={isFocusing ? 'Open focus timer' : 'Focus timer'}
      title="Focus timer"
      className={
        isFocusing
          ? `flex h-12 min-w-0 flex-1 items-center justify-center gap-2 text-[15px] font-black leading-none tabular-nums text-white transition-colors short:h-11 short:text-[14px] ${
              phase === 'focus'
                ? 'bg-[#447d3f] active:bg-[#3b6d37]'
                : 'bg-sky-500 active:bg-sky-600 dark:bg-sky-700'
            }`
          : SIDE_ACTION_CLASS
      }
    >
      {isFocusing ? (
        <TimerClockIcon running={isRunning} className="h-6 w-6" />
      ) : (
        <AppIcon name="clock" label="Focus timer" className="h-6 w-6" />
      )}
      {isFocusing ? formatTimer(timeLeft) : 'Focus'}
    </button>
  );
}
