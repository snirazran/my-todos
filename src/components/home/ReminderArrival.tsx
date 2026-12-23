'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { FlyPad } from '@/components/ui/FlyPad';
import { taskFlyWorthNow } from '@/lib/flyValue';
import { greet, usePushGreeting, type Arrival } from '@/lib/notifications/pushGreeting';
import type { ChecklistItem } from '@/lib/checklist';
import { getZonedYMD } from '@/lib/utils';

type Props = {
  tasks: { id: string; text: string; completed?: boolean; checklist?: ChecklistItem[] }[];
  onDate: (date: string | null) => void;
  onDone: (id: string, completed: boolean) => Promise<void>;
  refresh: () => unknown;
};

export function ReminderArrival(props: Props) {
  const arrival = usePushGreeting(s => s.arrival);
  return arrival?.items?.length
    ? <ReminderList key={arrival.at} arrival={arrival} {...props} />
    : null;
}

function ReminderList({ arrival, tasks, onDate, onDone, refresh }: Props & { arrival: Arrival }) {
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [snoozed, setSnoozed] = useState<string[]>([]);
  useEffect(() => {
    onDate(null);
    void refresh();
    window.scrollTo({ top: 0 });
    const timeout = window.setTimeout(() => {
      if (usePushGreeting.getState().arrival === arrival) usePushGreeting.setState({ arrival: null, detail: null });
    }, Math.max(0, arrival.at + 15 * 60_000 - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [arrival, onDate, refresh]);

  const { items = [], type, visit } = arrival;
  const today = getZonedYMD(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  const alarm = type === 'scheduled_task_reminder';
  const reached = (type === 'train_ready' || type === 'leap_reminder') &&
    items.some(item => tasks.some(t => t.id === item.id && t.completed));
  const heading = reached ? 'Your tasks' : alarm ? (items.length === 1 ? 'Your reminder' : 'Your reminders')
    : type === 'buddy_completed' ? 'Shared tasks' : type === 'streak_saver' ? 'Today’s habits'
    : type === 'train_ready' ? 'One task to board the train' : 'One task to earn the gift';

  async function act(id: string, snooze: boolean) {
    setBusy(id);
    setFeedback('');
    try {
      if (!snooze) {
        await onDone(id, true);
        return;
      }
      const response = await fetch('/api/notifications/open', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visit, snooze: id }),
      });
      const result = await response.json();
      if (result.error === 'different_day') {
        setFeedback('A ten-minute snooze would fall on tomorrow’s list.');
        return;
      }
      if (!result.snoozed) throw new Error();
      setSnoozed(prev => [...prev, id]);
      greet('Ten minutes. I’ll keep an eye on the clock.');
    } catch {
      setFeedback('Couldn’t update that reminder. Check the task and try again.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section aria-label={heading} className="mx-2 mt-3 rounded-[20px] border border-primary/20 bg-card px-3 py-2 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="pl-1 text-sm font-black text-primary">{heading}</h2>
        <button type="button" aria-label="Close reminders" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted"
          onClick={() => usePushGreeting.setState({ arrival: null, detail: null })}><X size={17} /></button>
      </div>
      <ul className="max-h-[36dvh] divide-y divide-border overflow-y-auto">
        {items.map(item => {
          const current = item.date === today ? tasks.find(task => task.id === item.id) : undefined;
          const done = current?.completed ?? item.done;
          const name = current?.text ?? item.text;
          return (
            <li key={item.date + item.id} className="flex flex-wrap items-center gap-x-2 py-1">
              <button type="button" disabled={item.date === today && !current}
                className="flex min-h-11 min-w-28 flex-1 items-center gap-1 px-1 text-left text-sm font-bold"
                onClick={() => {
                  if (current) {
                    onDate(null);
                    usePushGreeting.setState({ detail: item.id });
                  } else onDate(item.date);
                }}>
                <span className="min-w-0 break-words"><span className="line-clamp-2">{name}</span>
                  {item.date !== today && <span className="block text-xs text-muted-foreground">{item.date}</span>}
                </span>
                <ChevronRight size={15} className="shrink-0 text-muted-foreground" />
              </button>
              {done ? <span role="img" aria-label="Done" className="grid size-12 shrink-0 place-items-center"><FlyPad done size={47} /></span>
                : current && <div className="ml-auto flex items-center gap-2">
                  {alarm && <button type="button" disabled={!!busy || snoozed.includes(item.id)}
                    className="min-h-11 px-1 text-xs font-bold text-muted-foreground" onClick={() => act(item.id, true)}>
                    {snoozed.includes(item.id) ? 'Snoozed' : 'Snooze 10m'}
                  </button>}
                  <button type="button" disabled={!!busy} aria-label={`Mark ${name} done`} onClick={() => act(item.id, false)}
                    className="grid size-12 shrink-0 touch-manipulation place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <FlyPad size={47} paused value={taskFlyWorthNow({ checklist: current.checklist })} />
                  </button>
                </div>}
            </li>
          );
        })}
      </ul>
      {feedback && <p role="status" className="py-1 text-xs">{feedback}</p>}
    </section>
  );
}
