'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence } from 'framer-motion';
import { Check, ListChecks } from 'lucide-react';
import BulkActionBar, { type BulkAction } from '@/components/board/BulkActionBar';
import BulkOptionsSheet from '@/components/board/BulkOptionsSheet';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { NotifyView } from '@/components/ui/quick-add/NotifyView';
import { matchesTaskFilters, type TaskFilters } from '@/lib/taskFilters';
import type { TaskSection } from '@/hooks/useTaskData';
import { isCollapsedOn, useDayCollapse } from '@/components/home/daySections';
import BulkConfirmDialog from '@/components/board/BulkConfirmDialog';
import { EditScopeDialog } from '@/components/board/EditScopeDialog';
import MonthCalendar from '@/components/board/MonthCalendar';
import { addDays, parseYmd, relativeDayLabel, todayYmd } from '@/components/board/helpers';
import { monthlyRepeatLabel } from '@/components/ui/quick-add/utils';
import type { RepeatMode, RepeatRule } from '@/components/ui/quick-add/utils';
import { useNotification } from '@/components/providers/NotificationProvider';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { playDelete } from '@/lib/catchSounds';
import { cn } from '@/lib/utils';
import { deferred } from '@/lib/deferred';

const BulkTagsSheet = deferred(() => import('@/components/board/BulkTagsSheet').then((m) => m.default));
const TaskRepeatPopup = deferred(() => import('@/components/board/TaskRepeatPopup').then((m) => m.TaskRepeatPopup));

type BulkTask = {
  id: string;
  text: string;
  isStarter?: boolean;
  sectionId?: string | null;
  startTime?: string;
  endTime?: string;
  reminder?: string;
  completed?: boolean;
  type?: string;
  tags?: string[];
  repeatMode?: string;
  repeatEndDate?: string | null;
  repeatRule?: unknown;
  repeatGroupId?: string;
};

type HomeSelection = {
  active: boolean;
  count: number;
  busy: boolean;
  total: number;
  isSelected: (id: string) => boolean;
  toggle: (task: BulkTask) => void;
  enter: () => void;
  exit: () => void;
};

const SelectionContext = createContext<HomeSelection | null>(null);

export function useHomeSelection() {
  return useContext(SelectionContext);
}

const plural = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`;

const isRepeating = (task: BulkTask) =>
  task.type === 'weekly' || !!task.repeatGroupId || (!!task.repeatMode && task.repeatMode !== 'none');

type Change =
  | { op: 'move' | 'duplicate'; date: string }
  | { op: 'tags'; add: string[]; remove: string[] }
  | { op: 'reminder'; startTime?: string; reminder: string }
  | { op: 'section'; sectionId: string | null }
  | { op: 'repeat'; setRepeat: { mode: RepeatMode; endDate: string | null; rule: RepeatRule | null } }
  | { op: 'delete' | 'backlog' };

function resultLabel(change: Change, n: number) {
  const tasks = plural(n);
  switch (change.op) {
    case 'move': return `Moved ${tasks} to ${relativeDayLabel(change.date)}`;
    case 'duplicate': return `Duplicated ${tasks} to ${relativeDayLabel(change.date)}`;
    case 'tags': return `Updated tags on ${tasks}`;
    case 'section': return `Updated section for ${tasks}`;
    case 'reminder': return change.reminder ? `Set reminders for ${tasks}` : `Removed reminders from ${tasks}`;
    case 'repeat': return `Updated repeat schedule for ${tasks}`;
    case 'delete': return `Removed ${tasks} from the day`;
    case 'backlog': return `Saved ${tasks} for later`;
  }
}

export function HomeBulkProvider({
  tasks, day, filters, sections, children,
}: {
  tasks: BulkTask[];
  day?: string;
  filters: TaskFilters;
  sections: TaskSection[];
  children: React.ReactNode;
}) {
  const { showNotification } = useNotification();
  const [active, setActive] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [panel, setPanel] = useState<BulkAction | null>(null);
  const [pendingScope, setPendingScope] = useState<Change | null>(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const today = todayYmd();
  const viewDay = day ?? today;
  const dayCollapsed = useDayCollapse((s) => s.collapsed);
  const eligible = useMemo(() => {
    const collapsed = new Set(sections.filter((s) => day ? isCollapsedOn(dayCollapsed, day, s.id) : s.collapsed).map((s) => s.id));
    return tasks.filter((t) =>
      !t.completed && !t.isStarter && !(t.sectionId && collapsed.has(t.sectionId)) &&
      matchesTaskFilters(t, filters),
    );
  }, [tasks, filters, sections, day, dayCollapsed]);
  const pickedSet = useMemo(() => new Set(picked), [picked]);
  const selected = useMemo(() => eligible.filter((t) => pickedSet.has(t.id)), [eligible, pickedSet]);
  const count = selected.length;
  const repeating = selected.filter(isRepeating).length;
  const savable = count - repeating;
  const grouped = selected.some((t) => t.repeatGroupId);

  const exit = useCallback(() => {
    setActive(false);
    setPicked([]);
    setPanel(null);
    setPendingScope(null);
  }, []);

  useEffect(() => { exit(); }, [viewDay, exit]);

  useEffect(() => {
    if (!active || busy) return;
    if (picked.length !== count) {
      setPicked(selected.map((t) => t.id));
      setPanel(null);
      setPendingScope(null);
    }
    if (!eligible.length) exit();
  }, [active, busy, count, eligible.length, exit, picked, selected]);

  const enter = useCallback(() => {
    if (saving.current) return;
    setPicked([]);
    hapticSelect();
    setActive(true);
  }, []);

  const toggle = useCallback((task: BulkTask) => {
    if (saving.current) return;
    if (pickedSet.has(task.id)) {
      hapticTick();
      setPicked((prev) => prev.filter((id) => id !== task.id));
    } else {
      hapticSelect();
      setPicked((prev) => [...prev, task.id]);
    }
  }, [pickedSet]);

  const selectAll = useCallback(() => {
    hapticSelect();
    setPicked(count === eligible.length ? [] : eligible.map((t) => t.id));
  }, [count, eligible]);

  useEffect(() => {
    if (!active || busy) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') {
        if (pendingScope) setPendingScope(null);
        else if (panel) setPanel(null);
        else exit();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' &&
          !panel && !pendingScope && !(e.target as HTMLElement)?.closest?.('input,textarea,[contenteditable],[role="dialog"]')) {
        e.preventDefault();
        setPicked(eligible.map((t) => t.id));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, busy, eligible, exit, panel, pendingScope]);

  const run = async (change: Change, scope?: 'one' | 'all') => {
    if (!count || saving.current) return;
    setPanel(null);
    setPendingScope(null);
    if (count > 200) {
      showNotification('Select up to 200 tasks at a time.');
      return;
    }
    if (!scope && grouped && ['tags', 'reminder', 'section'].includes(change.op)) {
      setPendingScope(change);
      return;
    }
    saving.current = true;
    setBusy(true);
    try {
      const items = selected.map((t) => ({ taskId: t.id, fromDate: viewDay }));
      const res = await fetch('/api/tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bulk: { ...change, items, scope },
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (!res.ok) throw new Error();
      const result = await res.json();
      if (!result.ok || !Array.isArray(result.remainingIds)) throw new Error();
      const remaining: string[] = result.remainingIds;
      const applied = count - remaining.length;
      const message = applied ? resultLabel(change, applied) : '';
      if (applied && change.op === 'delete') playDelete();
      if (remaining.length) {
        setPicked(remaining);
        const reason = result.blockedRepeats
          ? 'That day already has the selected repeats.'
          : result.buddySkipped
            ? 'Buddy tasks need approval.'
            : change.op === 'backlog'
              ? 'Repeating tasks stayed in place.'
              : `${plural(remaining.length)} unchanged.`;
        showNotification([message, reason].filter(Boolean).join('. '));
      } else {
        exit();
        showNotification(message);
      }
    } catch {
      showNotification('Couldn’t confirm the edit. Check your tasks and try again.');
    } finally {
      saving.current = false;
      setBusy(false);
      window.dispatchEvent(new Event(change.op === 'tags' ? 'tags-updated' : 'board-refresh'));
    }
  };

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of selected) {
      for (const tag of t.tags ?? []) counts[tag] = (counts[tag] ?? 0) + 1;
    }
    return counts;
  }, [selected]);

  const sharedRepeat = useMemo(() => {
    const blank = { mixed: false, mode: 'none' as RepeatMode, endDate: null as string | null, rule: null as RepeatRule | null };
    if (!selected.length) return blank;
    const keyOf = (t: BulkTask) =>
      JSON.stringify([
        t.repeatMode ?? (t.type === 'weekly' ? 'weekly' : 'none'),
        t.repeatEndDate ?? null,
        t.repeatRule ?? null,
      ]);
    const first = keyOf(selected[0]);
    if (selected.some((t) => keyOf(t) !== first)) return { ...blank, mixed: true };
    const t = selected[0];
    return {
      mixed: false,
      mode: (t.repeatMode ?? (t.type === 'weekly' ? 'weekly' : 'none')) as RepeatMode,
      endDate: t.repeatEndDate ?? null,
      rule: (t.repeatRule ?? null) as RepeatRule | null,
    };
  }, [selected]);

  const value = useMemo<HomeSelection>(
    () => ({
      active, busy, count, total: eligible.length,
      isSelected: (id) => pickedSet.has(id), toggle, enter, exit,
    }),
    [active, busy, count, eligible.length, pickedSet, toggle, enter, exit],
  );

  const close = () => setPanel(null);
  const dateMode = panel === 'duplicate' || panel === 'move' ? panel : null;
  const chooseDay = (date: string) => {
    if (!dateMode || (dateMode === 'move' && date === viewDay)) return;
    void run({ op: dateMode, date });
  };
  const first = selected[0];
  const commonSection = selected.every((t) => (t.sectionId ?? null) === (first?.sectionId ?? null))
    ? first?.sectionId ?? null : undefined;
  const shortcuts = [
    { label: 'Today', date: today },
    { label: 'Tomorrow', date: addDays(today, 1) },
    { label: 'In a week', date: addDays(today, 7) },
  ].filter(({ date }) => dateMode === 'duplicate' || date !== viewDay);

  return (
    <SelectionContext.Provider value={value}>
      <div className="contents" inert={!!panel || !!pendingScope}>
        {children}
      </div>
      <AnimatePresence>
        {active && (
          <BulkActionBar
            key="home-bulk-bar"
            count={count}
            total={eligible.length}
            busy={busy}
            obscured={!!panel || !!pendingScope}
            onAction={setPanel}
            onSelectAll={selectAll}
            onExit={exit}
          />
        )}
      </AnimatePresence>
      <BulkOptionsSheet
        panel={panel === 'more' || panel === 'section' ? panel : null}
        count={count}
        sections={sections}
        savable={savable}
        currentSection={commonSection}
        onClose={close}
        onAction={(op) => op === 'backlog' ? void run({ op }) : setPanel(op)}
        onSection={(sectionId) => void run({ op: 'section', sectionId })}
      />
      <MonthCalendar
        open={!!dateMode}
        selectedDate={viewDay}
        minDate={today}
        fixed
        disabledDate={dateMode === 'move' ? viewDay : undefined}
        heading={`${dateMode === 'duplicate' ? 'Duplicate' : 'Move'} ${plural(count)} to…`}
        todayLabel=""
        footer={
          <div className="mt-3 flex gap-2">
            {shortcuts.map(({ label, date }) => (
              <button key={date} type="button" onClick={() => chooseDay(date)}
                className="min-h-11 flex-1 rounded-xl bg-primary/10 text-[13px] font-bold text-primary active:scale-95">
                {label}
              </button>
            ))}
          </div>
        }
        onSelect={chooseDay}
        onClose={close}
      />
      <BulkTagsSheet
        open={panel === 'tags'}
        onClose={close}
        taskCount={count}
        counts={tagCounts}
        onSave={(delta) => void run({ op: 'tags', ...delta })}
      />
      <BaseSheet open={panel === 'reminder'} onOpenChange={(v) => !v && close()}
        zIndex={1500} className="max-h-[92dvh] sm:max-w-[440px]">
        {({ bindScroll }) => (
          <div ref={bindScroll} className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-1 sm:pt-4">
            <NotifyView
              time={selected.every((t) => t.startTime === first?.startTime) ? first?.startTime ?? '' : ''}
              reminder={selected.every((t) => t.reminder === first?.reminder) ? first?.reminder ?? '' : ''}
              description={selected.some((t) => t.endTime)
                ? `Sets one start time for ${plural(count)} and clears their end times.`
                : `Replaces the time and reminder for ${plural(count)}.`}
              onSaveAtExistingTimes={selected.every((t) => !!t.startTime)
                ? (reminder) => void run({ op: 'reminder', reminder })
                : undefined}
              onSave={(startTime, reminder) => void run({ op: 'reminder', startTime, reminder })}
              canRemove={selected.some((t) => t.reminder)}
              onRemove={() => void run({ op: 'reminder', reminder: '' })}
            />
          </div>
        )}
      </BaseSheet>
      <TaskRepeatPopup
        open={panel === 'repeat'}
        onClose={close}
        currentMode={sharedRepeat.mode}
        repeatDayLabel={parseYmd(viewDay).toLocaleString('en-US', { weekday: 'long' })}
        monthlyLabel={monthlyRepeatLabel(viewDay)}
        currentEndDate={sharedRepeat.endDate}
        currentRule={sharedRepeat.rule}
        mixed={sharedRepeat.mixed}
        anchorYmd={viewDay}
        description={sharedRepeat.mixed
          ? `Choose a new schedule for all ${count} tasks.`
          : `Set the schedule for ${plural(count)}.`}
        doneLabel={`Apply to ${plural(count)}`}
        onChange={(mode, endDate, rule) => void run({ op: 'repeat', setRepeat: { mode, endDate, rule } })}
      />
      <BulkConfirmDialog
        open={panel === 'delete'}
        title={savable && repeating
          ? `Remove ${plural(count)}?`
          : savable ? `Delete ${plural(count)}?` : `Skip ${plural(count)}?`}
        description={[
          savable ? `${plural(savable)} will be permanently deleted.` : '',
          repeating ? `${plural(repeating)} will skip ${relativeDayLabel(viewDay)} and keep repeating.` : '',
        ].filter(Boolean).join(' ')}
        confirmLabel={savable && repeating ? 'Delete and skip' : savable ? 'Delete' : 'Skip'}
        onClose={close}
        onConfirm={() => void run({ op: 'delete' })}
      />
      <EditScopeDialog
        open={!!pendingScope}
        bulkCount={count}
        onClose={() => setPendingScope(null)}
        onChoose={(scope) => pendingScope && void run(pendingScope, scope)}
      />
    </SelectionContext.Provider>
  );
}

export function SelectTasksButton({
  size,
  disabled,
}: {
  size: 'md' | 'lg';
  disabled?: boolean;
}) {
  const sel = useHomeSelection();
  if (!sel) return null;
  const label = sel.active ? 'Done selecting' : 'Select tasks';
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={sel.active}
      title={label}
      disabled={sel.busy || ((!sel.total || disabled) && !sel.active)}
      onClick={() => (sel.active ? sel.exit() : sel.enter())}
      className={cn(
        'flex shrink-0 items-center justify-center transition-all active:scale-90 disabled:pointer-events-none disabled:opacity-40',
        size === 'lg' ? 'h-11 w-11 rounded-2xl' : 'h-9 w-9 rounded-xl',
        sel.active
          ? 'bg-primary text-primary-foreground dark:bg-[#4a8a44] dark:text-white'
          : 'text-muted-foreground [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground',
      )}
    >
      <ListChecks size={size === 'lg' ? 20 : 19} strokeWidth={2.5} />
    </button>
  );
}

export function SelectRowOverlay({
  task,
  radius,
  gap = 'bottom-3',
  alignTop = false,
  dragCheckedBox = false,
  onGrabStart,
  suppressClick,
}: {
  task: BulkTask;
  radius: string;
  gap?: string;
  alignTop?: boolean;
  dragCheckedBox?: boolean;
  onGrabStart?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  suppressClick?: () => boolean;
}) {
  const sel = useHomeSelection();
  if (!sel?.active || task.completed || task.isStarter) return null;
  const on = sel.isSelected(task.id);
  // A long press must never add an unchecked row to a drag implicitly.
  const canGrab = on && !sel.busy && !!onGrabStart;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={task.text}
      aria-description={canGrab && dragCheckedBox ? 'Drag the checkmark to reorder selected tasks' : undefined}
      disabled={sel.busy}
      onClick={(e) => {
        e.stopPropagation();
        if (suppressClick?.()) return;
        sel.toggle(task);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (canGrab) onGrabStart(e);
      }}
      onContextMenu={canGrab ? (e) => e.preventDefault() : undefined}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={cn(
        'absolute inset-x-0 top-0 z-30 select-none touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:transition-shadow',
        gap,
        radius,
        on && 'shadow-[inset_0_0_0_2px_hsl(var(--primary))]',
      )}
    >
      <span
        className={cn(
          'absolute inset-0 transition-colors duration-150 ease-out',
          radius,
          on ? 'bg-primary/[0.07]' : 'bg-transparent',
        )}
      />
      <span data-bulk-grip={canGrab && dragCheckedBox ? '' : undefined} className={cn(
        'absolute right-3 grid size-11 place-items-center narrow:right-2.5 md:size-12',
        canGrab && dragCheckedBox && 'touch-none cursor-grab active:cursor-grabbing',
        alignTop ? 'top-3 md:top-3.5' : 'top-1/2 -translate-y-1/2',
      )}>
        <span
          className={cn(
            'grid h-7 w-7 place-items-center rounded-[10px] border-2 motion-safe:transition-[background-color,border-color,transform] duration-150 ease-out',
            on
              ? 'scale-100 border-primary bg-primary text-primary-foreground shadow-[0_2px_0_rgba(35,75,30,0.25)]'
              : 'scale-95 border-muted-foreground/55 bg-card text-transparent',
          )}
        >
          <Check className="h-4 w-4" strokeWidth={3.5} />
        </span>
      </span>
    </button>
  );
}

export function useSelectModeActive() {
  return !!useHomeSelection()?.active;
}
