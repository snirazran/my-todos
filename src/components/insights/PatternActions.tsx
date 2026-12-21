'use client';

import * as Dialog from '@radix-ui/react-dialog';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, CalendarPlus, Check, ChevronRight, Repeat2, Timer, X } from 'lucide-react';
import useSWR, { useSWRConfig } from 'swr';
import { useFrogodoroUiStore } from '@/lib/frogodoroUiStore';
import { customRepeatLabel, monthlyRepeatLabel } from '@/components/ui/quick-add/utils';
import { dateLabel, lightRepeats, type Step } from '@/lib/insights/patterns';
import { futureRule, previewDates, sameFrequency, type Schedule, type ScheduleChoice } from '@/lib/insights/frequency';
import type { InsightData } from '@/lib/insights/report';
import { dowFromYMD, shiftYMD } from '@/lib/weekStart';
import s from './Actions.module.css';

const RepeatPicker = dynamic(() => import('@/components/board/TaskRepeatPopup').then(m => m.TaskRepeatPopup), { ssr: false });
type Habit = InsightData['habits'][number];
type Edit = { title: string; schedule: Schedule };
type Plan = { date: string; limit: number };
type Action = { type: 'edit'; item: Edit } | { type: 'plan'; plan: Plan };
type Open = (action: Action) => void;

function label(choice: ScheduleChoice, from: string) {
  const rule = futureRule(choice, from);
  if (!rule) return 'Stop repeating';
  if (choice.mode === 'weekdays') return 'Weekdays';
  if (choice.mode === 'weekend') return 'Weekends';
  return customRepeatLabel(rule);
}

export function HabitEdit({ habit, open }: { habit: Habit; open: Open }) {
  const { status, title } = habit;
  if (!status) return null;
  if ('reason' in status) return <small className={s.reason}>{status.reason}</small>;
  const { schedule } = status;
  return <button className={s.edit} type="button" aria-label={'Change frequency for ' + title}
    onClick={() => open({ type: 'edit', item: { title, schedule } })}>
    <Repeat2 size={16} /><span>{label(schedule, schedule.from)}</span><b>Change</b><ChevronRight size={15} />
  </button>;
}

export function PatternAction({ step, data, today, open }: {
  step: Step; data: InsightData; today: string; open: Open;
}) {
  const [expanded, setExpanded] = useState(false);
  if (step.kind === 'frequency') {
    const suggestions = lightRepeats(data.habits);
    const low = suggestions.length ? suggestions : data.habits;
    return <div className={s.suggestions}>
      <h3>{suggestions.length ? 'Worth rescheduling' : 'Review your repeats'}</h3>
      {suggestions.length > 0 && <p>Checked off a third of the time or less.</p>}
      {low.slice(0, expanded ? undefined : 3).map(habit => <div className={s.row} key={habit.key}>
        <div><strong dir="auto">{habit.title}</strong><span>{habit.completed} of {habit.planned} done</span></div>
        <HabitEdit habit={habit} open={open} />
      </div>)}
      {low.length > 3 && <button className={s.more} type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show less' : 'See all ' + low.length}
      </button>}
    </div>;
  }
  if (step.kind === 'plan') {
    const offset = typeof step.day === 'number' ? (step.day - dowFromYMD(today) + 7) % 7 : step.day === 'tomorrow' ? 1 : 0;
    const date = shiftYMD(today, offset);
    const day = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : dateLabel(date, { weekday: 'long' });
    return <button className={s.primary} type="button" onClick={() => open({ type: 'plan', plan: { date, limit: step.limit } })}>
      <CalendarPlus size={18} />{step.limit > 1 ? 'Choose priorities for ' : 'Pick a first task for '}{day}
    </button>;
  }
  return <button className={s.primary} type="button" onClick={() => useFrogodoroUiStore.getState().openFocusLauncher()}>
    <Timer size={19} />Open focus timer
  </button>;
}

function Sheet({ title, children, busy, close }: {
  title: string; children: React.ReactNode; busy: boolean; close: () => void;
}) {
  return <Dialog.Root open onOpenChange={value => { if (!value && !busy) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className={s.shade} />
      <Dialog.Content className={s.sheet} aria-describedby={undefined}>
        <header><Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close disabled={busy} aria-label="Close"><X size={21} /></Dialog.Close>
        </header>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

type Controls = { uid: string; timezone: string; close: () => void; saved: (message: string) => void };

function ChangeFrequency({ item: { title, schedule }, timezone, close, saved }: Controls & { item: Edit }) {
  const committed = useRef(false);
  const [conflict, setConflict] = useState(false);
  const [draft, setDraft] = useState<ScheduleChoice>(schedule);
  const [choice, setChoice] = useState<ScheduleChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { from, taskId, revision } = schedule;
  const { mutate } = useSWRConfig();
  if (!choice) return <RepeatPicker open onClose={() => {
    // The picker calls onChange followed by onClose on commit.
    if (!committed.current) close();
  }} currentMode={draft.mode} currentRule={draft.rule} currentEndDate={draft.endDate}
    repeatDayLabel={dateLabel(from, { weekday: 'long' })} monthlyLabel={monthlyRepeatLabel(from)}
    anchorYmd={from} description={title} doneLabel="Review change"
    onChange={(mode, endDate, rule) => { committed.current = true; setChoice({ mode, endDate, rule }); }} />;
  const same = sameFrequency(choice, schedule);
  const dates = previewDates(choice, from, schedule.skipped, same ? schedule.anchor : from);
  const stop = choice.mode === 'none';
  const unchanged = same && schedule.endDate === choice.endDate;
  async function save() {
    if (busy || !choice) return;
    setBusy(true);
    try {
      const response = await fetch('/api/insights/frequency', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, revision, from, timezone, ...choice }),
      });
      if (response.status === 409) {
        setConflict(true);
        void mutate(key => Array.isArray(key) && key[0] === 'patterns');
        setError('This schedule changed. Close and review it again.');
      } else if (!response.ok) throw new Error();
      else saved(title + ' · ' + label(choice, from) + ' from ' + dateLabel(from));
    } catch { setError('Couldn’t save this change. Try again.'); }
    finally { setBusy(false); }
  }
  return <Sheet title="Review frequency" close={close} busy={busy}>
    <h3 dir="auto">{title}</h3>
    <dl>
      <div><dt>Current</dt><dd>{label(schedule, from)}</dd></div>
      <div><dt>From {dateLabel(from)}</dt><dd>{label(choice, from)}</dd></div>
      {choice.endDate && <div><dt>Ends</dt><dd>{dateLabel(choice.endDate, { year:'numeric', month:'short',day:'numeric' })}</dd></div>}
    </dl>
    <p>{stop ? 'No more occurrences starting tomorrow.' : dates.length
      ? 'Next up · ' + dates.map(d => dateLabel(d)).join(', ') : 'No dates fit. Pick another schedule.'}</p>
    <p>Today and past check-offs stay as they are.</p>
    {error && <p role="alert">{error}</p>}
    <button type="button" className={s.primary} disabled={busy || conflict || unchanged || (!stop && !dates.length)}
      onClick={save}>{busy ? 'Saving…' : unchanged ? 'No change' : stop ? 'Stop from tomorrow' : 'Save new frequency'}</button>
    <button type="button" className={s.more} disabled={busy || conflict} onClick={() => {
      setDraft(choice);
      committed.current = false; setChoice(null); setError('');
    }}>Edit schedule</button>
  </Sheet>;
}

type Task = { id: string; text: string; completed: boolean; sectionId?: string };

function ChooseTasks({ plan: { date, limit }, uid, timezone, close, saved }: Controls & { plan: Plan }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data, error, mutate } = useSWR<Task[]>(['patterns-day', uid, date, timezone], async () => {
    const response = await fetch('/api/tasks?' + new URLSearchParams({ date, timezone }));
    if (!response.ok) throw new Error();
    return (await response.json()).tasks;
  }, { revalidateOnFocus: false, shouldRetryOnError: false });
  const tasks = data?.filter(t => !t.completed);
  const adding = tasks?.length === 0;
  const name = dateLabel(date, { weekday: 'short', month: 'short', day: 'numeric' });
  async function save() {
    if (!data || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(adding ? '/api/tasks?view=board' : '/api/tasks', {
        method: adding ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adding ? { text: text.trim(), days: [], dates: [date], repeat: 'this-week', timezone }
          : { dateKey: date, timezone, reorderOnly: true, tasks: [...picked, ...data.map(t => t.id).filter(id => !picked.includes(id))].map(id => ({ id })) }),
      });
      if (!response.ok || !(await response.json()).ok) throw new Error();
      saved((adding ? 'Task added' : 'Priorities moved up') + ' · ' + name);
    } catch { setFailed(true); setPicked([]); void mutate(); }
    finally { setBusy(false); }
  }
  return <Sheet title={name} busy={busy} close={close}>
    {error ? <button className={s.more} onClick={() => void mutate()}>Couldn’t load this day. Retry</button>
      : !tasks ? <p role="status">Reading your list…</p>
      : adding ? <label>Add a small task<input value={text} onChange={e => setText(e.target.value)} maxLength={200} placeholder="What will you do first?" /></label>
      : <>
        <p>{limit === 1 ? 'Pick one task' : 'Pick up to ' + limit + ' tasks'} to move to the top of their section for this day.</p>
        <div className={s.list}>{tasks.map(t => {
          const order = picked.indexOf(t.id);
          return <button type="button" key={t.id} aria-pressed={order >= 0}
            disabled={busy || (limit > 1 && order < 0 && picked.length >= limit)} onClick={() =>
              setPicked(order >= 0 ? picked.filter(id => id !== t.id) : limit === 1 ? [t.id] : [...picked, t.id])}>
            <b>{order >= 0 ? order + 1 : ''}</b><span dir="auto">{t.text}</span>
          </button>;
        })}</div>
      </>}
    {failed && <p role="alert">Couldn’t save. Check the list and try again.</p>}
    {tasks && !error && <button className={s.primary} type="button" onClick={save}
      disabled={busy || (adding ? !text.trim() : !picked.length)}><ArrowUp size={18} />{busy ? 'Saving…' : adding ? 'Add task' : 'Move to top'}</button>}
  </Sheet>;
}

export function usePatternActions(uid: string, timezone: string) {
  const { mutate } = useSWRConfig();
  const [action, open] = useState<Action | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 4800);
    return () => window.clearTimeout(timer);
  }, [message]);
  const controls = { uid, timezone, close: () => open(null), saved: (text: string) => {
    open(null);
    setMessage(text);
    window.dispatchEvent(new Event('board-refresh'));
    void mutate(key => Array.isArray(key) && key[1] === uid && ['patterns','patterns-day'].includes(key[0]));
    void mutate(key => typeof key === 'string' && key.startsWith('/api/tasks?'));
  } };
  const overlay = action?.type === 'edit' ? <ChangeFrequency {...controls} item={action.item} />
    : action?.type === 'plan' ? <ChooseTasks {...controls} plan={action.plan} />
    : message ? <div className={s.success} role="status"><Check size={18} />{message}<button type="button" aria-label="Dismiss" onClick={() => setMessage('')}><X size={16} /></button></div> : null;
  return { open, overlay };
}
