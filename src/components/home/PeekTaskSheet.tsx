'use client';

import { useState } from 'react';
import { useSWRConfig } from 'swr';
import TaskDetailSheet from '@/components/board/TaskDetailSheet';
import { EditScopeDialog } from '@/components/board/EditScopeDialog';
import { EditTaskDialog } from '@/components/ui/EditTaskDialog';
import { TimePopup } from '@/components/ui/TimePopup';
import TagsPopup from '@/components/ui/TagsPopup';
import { DeleteDialog } from '@/components/ui/DeleteDialog';
import type { Task } from '@/components/board/helpers';
import type { TaskMetaTag } from '@/components/ui/TaskMeta';
import type { ChecklistItem } from '@/hooks/useTaskData';
import type { RepeatMode, RepeatRule } from '@/components/ui/quick-add/utils';
import { blockKey, blockOf, type RangeResponse } from '@/components/home/dayRange';
import { todayYmd } from '@/components/board/helpers';
import { useNotification } from '@/components/providers/NotificationProvider';
import { markFlyEarn } from '@/lib/flyEarn';
import { INVENTORY_KEY, INVENTORY_SUMMARY_KEY } from '@/hooks/useInventory';

type Popup = 'edit' | 'time' | 'tags' | 'delete' | null;

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function PeekTaskSheet({
  date,
  task,
  tags,
  isPast,
  dayLabel,
  onClose,
  onToggle,
}: {
  date: string;
  task: Task | null;
  tags: TaskMetaTag[];
  isPast: boolean;
  dayLabel: string;
  onClose: () => void;
  onToggle?: (task: Task) => void;
}) {
  const { mutate } = useSWRConfig();
  const { showNotification } = useNotification();
  const [popup, setPopup] = useState<Popup>(null);
  const [popupTask, setPopupTask] = useState<Task | null>(null);
  const [pendingScope, setPendingScope] = useState<((scope: 'one' | 'all') => void) | null>(null);
  const [busy, setBusy] = useState(false);

  const today = todayYmd();
  const key = blockKey(today, blockOf(today, date));

  const patch = (taskId: string, fn: (t: Task) => Task | null) =>
    mutate(
      key,
      (cur?: RangeResponse) =>
        cur?.byDate
          ? {
              ...cur,
              byDate: {
                ...cur.byDate,
                [date]: (cur.byDate[date] ?? []).flatMap((t) => {
                  if (t.id !== taskId) return [t];
                  const next = fn(t);
                  return next ? [next] : [];
                }),
              },
            }
          : cur,
      { revalidate: false },
    );

  const refresh = () => window.dispatchEvent(new Event('board-refresh'));

  const send = async (method: 'PUT' | 'DELETE', body: Record<string, unknown>) => {
    const res = await fetch('/api/tasks', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, timezone: tz() }),
    });
    return res;
  };

  const run = async (
    work: () => Promise<Response | void>,
    failMessage: string,
  ) => {
    try {
      const res = await work();
      if (res && !res.ok && res.status !== 409) throw new Error(String(res.status));
    } catch {
      showNotification(failMessage);
    } finally {
      refresh();
    }
  };

  const scoped = (grouped: boolean, fn: (scope: 'one' | 'all') => void) => {
    if (grouped) setPendingScope(() => fn);
    else fn('one');
  };

  const openPopup = (kind: Exclude<Popup, null>) => {
    if (!task) return;
    setPopupTask(task);
    setPopup(kind);
  };

  const closePopup = () => setPopup(null);

  const isWeekly = task?.type === 'weekly';
  const sheetTags = tags.map((t) => ({ id: t.id, name: t.name, color: t.color ?? '' }));

  return (
    <>
      <TaskDetailSheet
        open={!!task}
        onOpenChange={(o) => !o && onClose()}
        task={task as any}
        tags={sheetTags}
        isCompleted={!!task?.completed}
        isWeekly={isWeekly}
        monthlyAnchorYmd={date}
        onComplete={isPast && task && onToggle ? () => onToggle(task) : undefined}
        onEdit={() => openPopup('edit')}
        onAddTags={() => openPopup('tags')}
        onSchedule={() => openPopup('time')}
        onDelete={() => openPopup('delete')}
        onSetRepeat={
          task
            ? (mode: RepeatMode, dayOfWeek?: number, endDate?: string | null, rule?: RepeatRule | null) => {
                const id = task.id;
                const setRepeat = {
                  mode,
                  dayOfWeek,
                  endDate: endDate ?? null,
                  rule: rule ?? null,
                };
                void patch(id, (t) => ({
                  ...t,
                  repeatMode: mode,
                  type: mode === 'none' ? 'regular' : 'weekly',
                  repeatEndDate: mode === 'none' ? undefined : endDate ?? undefined,
                }));
                void run(async () => {
                  const res = await send('PUT', { taskId: id, date, setRepeat });
                  if (res.status === 409) {
                    const body = await res.json().catch(() => null);
                    if (body?.error === 'buddy_repeat_needs_approval' && body.bondId) {
                      await fetch(`/api/buddy/${body.bondId}/repeat-request`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ setRepeat, date, timezone: tz() }),
                      });
                      showNotification('Change requested — waiting for your buddy to approve');
                    }
                  }
                  return res;
                }, 'Couldn’t change the repeat. Try again.');
              }
            : undefined
        }
        onUpdateDetails={
          task
            ? (details: { notes?: string; checklist?: ChecklistItem[] }) => {
                const id = task.id;
                void patch(id, (t) => ({
                  ...t,
                  ...(details.notes !== undefined ? { notes: details.notes } : {}),
                  ...(details.checklist !== undefined ? { checklist: details.checklist } : {}),
                }));
                void run(async () => {
                  const res = await send('PUT', { taskId: id, details, date });
                  const json = await res.clone().json().catch(() => null);
                  const balance = json?.flyStatus?.balance;
                  if (typeof balance === 'number') {
                    markFlyEarn();
                    const patchFlies = (cur: any) =>
                      cur?.wardrobe && cur.wardrobe.flies !== balance
                        ? { ...cur, wardrobe: { ...cur.wardrobe, flies: balance } }
                        : cur;
                    void mutate(INVENTORY_KEY, patchFlies, { revalidate: false });
                    void mutate(INVENTORY_SUMMARY_KEY, patchFlies, { revalidate: false });
                  }
                  return res;
                }, 'Couldn’t save that. Try again.');
              }
            : undefined
        }
      />

      <EditTaskDialog
        open={popup === 'edit'}
        initialText={popupTask?.text ?? ''}
        onClose={closePopup}
        onSave={(text) => {
          const t = popupTask;
          closePopup();
          if (!t) return;
          scoped(!!t.repeatGroupId, (scope) => {
            void patch(t.id, (x) => ({ ...x, text }));
            void run(() => send('PUT', { taskId: t.id, text, scope }), 'Couldn’t rename that. Try again.');
          });
        }}
      />

      <TimePopup
        open={popup === 'time'}
        taskName={popupTask?.text ?? ''}
        initialStartTime={popupTask?.startTime || ''}
        initialReminder={popupTask?.reminder || ''}
        onClose={closePopup}
        onSave={(data) => {
          const t = popupTask;
          closePopup();
          if (!t) return;
          scoped(!!t.repeatGroupId, (scope) => {
            void patch(t.id, (x) => ({
              ...x,
              startTime: data.startTime || undefined,
              endTime: data.endTime || undefined,
              reminder: data.reminder || undefined,
            }));
            void run(
              () => send('PUT', { taskId: t.id, schedule: data, scope }),
              'Couldn’t save the time. Try again.',
            );
          });
        }}
      />

      <TagsPopup
        open={popup === 'tags'}
        taskId={popupTask?.id ?? null}
        initialTags={popupTask?.tags}
        onClose={closePopup}
        onSave={(taskId, newTags) => {
          const t = popupTask;
          closePopup();
          scoped(!!t?.repeatGroupId, (scope) => {
            void patch(taskId, (x) => ({ ...x, tags: newTags }));
            void run(
              () => send('PUT', { taskId, tags: newTags, scope, date }),
              'Couldn’t save the tags. Try again.',
            );
          });
        }}
      />

      <EditScopeDialog
        open={!!pendingScope}
        onClose={() => setPendingScope(null)}
        onChoose={(scope) => {
          pendingScope?.(scope);
          setPendingScope(null);
        }}
      />

      <DeleteDialog
        open={popup === 'delete'}
        variant={popupTask?.type === 'weekly' ? 'weekly' : 'regular'}
        itemLabel={popupTask?.text}
        repeatMode={popupTask?.repeatMode}
        dayLabel={dayLabel}
        busy={busy}
        onClose={closePopup}
        onDeleteToday={async () => {
          const t = popupTask;
          if (!t) return;
          setBusy(true);
          void patch(t.id, () => null);
          await run(() => send('DELETE', { taskId: t.id, date }), 'Couldn’t delete that. Try again.');
          setBusy(false);
          closePopup();
          onClose();
        }}
        onDeleteAll={
          popupTask?.type === 'weekly'
            ? async () => {
                const t = popupTask;
                if (!t) return;
                setBusy(true);
                void patch(t.id, () => null);
                await run(
                  () => send('DELETE', { taskId: t.id, deleteSeries: true }),
                  'Couldn’t delete that. Try again.',
                );
                setBusy(false);
                closePopup();
                onClose();
              }
            : undefined
        }
      />
    </>
  );
}
