'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AnimatePresence } from 'framer-motion';
import { Check, ListChecks } from 'lucide-react';
import BulkActionBar, { type BulkAction } from '@/components/board/BulkActionBar';
import BulkTagsSheet from '@/components/board/BulkTagsSheet';
import BulkConfirmDialog from '@/components/board/BulkConfirmDialog';
import { EditScopeDialog } from '@/components/board/EditScopeDialog';
import { TaskRepeatPopup } from '@/components/board/TaskRepeatPopup';
import MonthCalendar from '@/components/board/MonthCalendar';
import { parseYmd, relativeDayLabel, todayYmd } from '@/components/board/helpers';
import { monthlyRepeatLabel } from '@/components/ui/quick-add/utils';
import type { RepeatMode, RepeatRule } from '@/components/ui/quick-add/utils';
import { useNotification } from '@/components/providers/NotificationProvider';
import { hapticSelect, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';

type BulkTask = {
  id: string;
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
  ids: string[];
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

export function HomeBulkProvider({
  tasks,
  day,
  children,
}: {
  tasks: BulkTask[];
  day?: string;
  children: React.ReactNode;
}) {
  const { showNotification } = useNotification();
  const [active, setActive] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dateMode, setDateMode] = useState<'move' | 'duplicate' | null>(null);
  const [pendingScope, setPendingScope] = useState<{
    run: (scope: 'one' | 'all') => void;
  } | null>(null);

  const byId = useMemo(() => {
    const m: Record<string, BulkTask> = {};
    for (const t of tasks) m[t.id] = t;
    return m;
  }, [tasks]);

  const selected = useMemo(
    () => picked.map((id) => byId[id]).filter((t): t is BulkTask => !!t),
    [picked, byId],
  );

  useEffect(() => {
    if (picked.length && selected.length !== picked.length) {
      setPicked(selected.map((t) => t.id));
    }
  }, [picked, selected]);

  const exit = useCallback(() => {
    setActive(false);
    setPicked([]);
  }, []);

  const enter = useCallback(() => {
    hapticSelect();
    setActive(true);
  }, []);

  const toggle = useCallback((task: BulkTask) => {
    setPicked((prev) => {
      if (prev.indexOf(task.id) !== -1) {
        hapticTick();
        return prev.filter((id) => id !== task.id);
      }
      hapticSelect();
      return [...prev, task.id];
    });
  }, []);

  const isSelected = useCallback((id: string) => picked.indexOf(id) !== -1, [picked]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !tagsOpen && !repeatOpen && !deleteOpen && !dateMode) exit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, exit, tagsOpen, repeatOpen, deleteOpen, dateMode]);

  const today = todayYmd();
  const viewDay = day ?? today;
  const items = useMemo(
    () => selected.map((t) => ({ taskId: t.id, fromDate: viewDay })),
    [selected, viewDay],
  );

  useEffect(() => {
    exit();
  }, [viewDay, exit]);
  const count = selected.length;
  const hasRepeating = selected.some((t) => t.type === 'weekly');

  const runBulk = useCallback(
    async (payload: Record<string, unknown>, snapshot: typeof items) => {
      if (!snapshot.length) return null;
      try {
        const res = await fetch('/api/tasks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bulk: { ...payload, items: snapshot },
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        });
        return await res.json().catch(() => ({}));
      } catch {
        return null;
      } finally {
        window.dispatchEvent(new Event('board-refresh'));
      }
    },
    [],
  );

  const applyScoped = useCallback(
    (run: (scope: 'one' | 'all') => void) => {
      if (hasRepeating) setPendingScope({ run });
      else run('one');
    },
    [hasRepeating],
  );

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of selected) {
      for (const tag of t.tags ?? []) counts[tag] = (counts[tag] ?? 0) + 1;
    }
    return counts;
  }, [selected]);

  const sharedRepeat = useMemo(() => {
    const blank = { mode: 'none' as RepeatMode, endDate: null as string | null, rule: null as RepeatRule | null };
    if (!selected.length) return blank;
    const keyOf = (t: BulkTask) =>
      JSON.stringify([
        t.repeatMode ?? (t.type === 'weekly' ? 'weekly' : 'none'),
        t.repeatEndDate ?? null,
        t.repeatRule ?? null,
      ]);
    const first = keyOf(selected[0]);
    if (selected.some((t) => keyOf(t) !== first)) return blank;
    const t = selected[0];
    return {
      mode: (t.repeatMode ?? (t.type === 'weekly' ? 'weekly' : 'none')) as RepeatMode,
      endDate: t.repeatEndDate ?? null,
      rule: (t.repeatRule ?? null) as RepeatRule | null,
    };
  }, [selected]);

  const onAction = useCallback(
    (action: BulkAction) => {
      switch (action) {
        case 'move':
          setDateMode('move');
          break;
        case 'duplicate':
          setDateMode('duplicate');
          break;
        case 'tags':
          setTagsOpen(true);
          break;
        case 'repeat':
          setRepeatOpen(true);
          break;
        case 'delete':
          setDeleteOpen(true);
          break;
        case 'backlog': {
          const snapshot = items.slice();
          exit();
          void runBulk({ op: 'backlog' }, snapshot).then(() =>
            showNotification(`Saved ${plural(snapshot.length)} for later`),
          );
          break;
        }
        case 'selectAll':
          hapticSelect();
          setPicked(tasks.filter((t) => !t.completed).map((t) => t.id));
          break;
      }
    },
    [items, exit, runBulk, showNotification, tasks],
  );

  const value = useMemo<HomeSelection>(
    () => ({ active, count, ids: picked, isSelected, toggle, enter, exit }),
    [active, count, picked, isSelected, toggle, enter, exit],
  );

  return (
    <SelectionContext.Provider value={value}>
      {children}

      <AnimatePresence>
        {active && (
          <BulkActionBar
            key="home-bulk-bar"
            count={count}
            bottomOffset={0}
            onAction={onAction}
            onClear={exit}
          />
        )}
      </AnimatePresence>

      <MonthCalendar
        open={!!dateMode}
        selectedDate={viewDay}
        minDate={today}
        heading={
          dateMode === 'duplicate'
            ? `Duplicate ${plural(count)} to which day?`
            : `Pick a day to move ${plural(count)}`
        }
        todayLabel={dateMode === 'duplicate' ? 'Duplicate to today' : 'Jump back to today'}
        onSelect={(d) => {
          const snapshot = items.slice();
          const mode = dateMode;
          setDateMode(null);
          exit();
          if (mode === 'duplicate') {
            void runBulk({ op: 'duplicate', date: d }, snapshot).then(() =>
              showNotification(`Duplicated ${plural(snapshot.length)} to ${relativeDayLabel(d)}`),
            );
            return;
          }
          if (d === viewDay) return;
          void runBulk({ op: 'move', date: d }, snapshot).then((json) => {
            const blocked = Number(json?.blockedRepeats ?? 0);
            const day = relativeDayLabel(d);
            const Day = `${day.charAt(0).toUpperCase()}${day.slice(1)}`;
            const moved = snapshot.length - blocked;
            if (blocked > 0) {
              showNotification(
                blocked === 1
                  ? `Kept 1 repeating task in place. ${Day} already has it.`
                  : `Kept ${blocked} repeating tasks in place. ${Day} already has them.`,
              );
            } else if (moved > 0) {
              showNotification(`Moved ${plural(moved)} to ${day}`);
            }
          });
        }}
        onClose={() => setDateMode(null)}
      />

      <BulkTagsSheet
        open={tagsOpen}
        onClose={() => setTagsOpen(false)}
        taskCount={count}
        counts={tagCounts}
        onSave={(delta) => {
          const snapshot = items.slice();
          applyScoped((scope) => {
            exit();
            void runBulk({ op: 'tags', ...delta, scope }, snapshot).then(() => {
              window.dispatchEvent(new Event('tags-updated'));
              showNotification(`Updated tags on ${plural(snapshot.length)}`);
            });
          });
        }}
      />

      <TaskRepeatPopup
        open={repeatOpen}
        onClose={() => setRepeatOpen(false)}
        currentMode={sharedRepeat.mode}
        repeatDayLabel={parseYmd(viewDay).toLocaleString('en-US', { weekday: 'long' })}
        monthlyLabel={monthlyRepeatLabel(viewDay)}
        currentEndDate={sharedRepeat.endDate}
        currentRule={sharedRepeat.rule}
        anchorYmd={viewDay}
        description={`Editing ${plural(count)}. This replaces whatever they repeat on now.`}
        doneLabel={`Apply to ${plural(count)}`}
        onChange={(mode: RepeatMode, endDate: string | null, rule: RepeatRule | null) => {
          const snapshot = items.slice();
          setRepeatOpen(false);
          exit();
          void runBulk(
            { op: 'repeat', setRepeat: { mode, endDate: endDate ?? null, rule: rule ?? null } },
            snapshot,
          ).then(() => showNotification(`Repeat updated on ${plural(snapshot.length)}`));
        }}
      />

      <BulkConfirmDialog
        open={deleteOpen}
        title={`Delete ${plural(count)}?`}
        description={
          hasRepeating
            ? `One-off tasks are removed for good. Repeating ones just skip ${viewDay === today ? 'today' : 'that day'}. The series keeps going.`
            : 'This removes them for good and can’t be undone.'
        }
        confirmLabel="Delete"
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          const snapshot = items.slice();
          exit();
          void runBulk({ op: 'delete' }, snapshot).then(() =>
            showNotification(`Deleted ${plural(snapshot.length)}`),
          );
        }}
      />

      <EditScopeDialog
        open={!!pendingScope}
        onClose={() => setPendingScope(null)}
        onChoose={(scope) => {
          pendingScope?.run(scope);
          setPendingScope(null);
        }}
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
      disabled={disabled && !sel.active}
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
  onGrabStart,
  suppressClick,
}: {
  task: BulkTask;
  radius: string;
  onGrabStart?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  suppressClick?: () => boolean;
}) {
  const sel = useHomeSelection();
  if (!sel?.active || task.completed) return null;
  const on = sel.isSelected(task.id);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={on ? 'Unselect task' : 'Select task'}
      onClick={(e) => {
        e.stopPropagation();
        if (suppressClick?.()) return;
        sel.toggle(task);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onGrabStart?.(e);
      }}
      onContextMenu={onGrabStart ? (e) => e.preventDefault() : undefined}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={cn(
        'absolute inset-x-0 bottom-3 top-0 z-30 transition-shadow duration-150 ease-out',
        radius,
        on && 'shadow-[inset_0_0_0_2px_hsl(var(--primary))]',
      )}
    >
      <span className="absolute right-3 top-1/2 h-11 w-11 -translate-y-1/2 scale-[1.15] rounded-full bg-card md:right-4 md:h-12 md:w-12" />
      <span
        className={cn(
          'absolute inset-0 transition-colors duration-150 ease-out',
          radius,
          on ? 'bg-primary/[0.07]' : 'bg-transparent',
        )}
      />
      <span className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center md:right-4 md:h-12 md:w-12">
        <span
          className={cn(
            'grid h-7 w-7 place-items-center rounded-full border-2 transition-[background-color,border-color,transform] duration-150 ease-out',
            on
              ? 'scale-100 border-primary bg-primary text-primary-foreground'
              : 'scale-95 border-muted-foreground/35 bg-transparent text-transparent',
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
