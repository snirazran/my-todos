'use client';

import {
  Bell,
  CalendarDays,
  Clock3,
  ListChecks,
  MoveRight,
  NotebookPen,
  Repeat2,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { reminderLabels, type Reminder } from '@/lib/chatReminder';
import { quickDays } from './commandActions';
import {
  clock,
  dayName,
  metaOf,
  type BoardTask,
  type Change,
  type Command,
  type CommandKind,
  type Patch,
} from './commands';
import s from './chat.module.css';

const ACTIONS: { kind: CommandKind; label: string; say: string; icon: LucideIcon }[] = [
  { kind: 'move', label: 'Move', say: 'Move a goal', icon: CalendarDays },
  { kind: 'reminder', label: 'Remind', say: 'Set a reminder', icon: Bell },
  { kind: 'time', label: 'Time', say: 'Set a time', icon: Clock3 },
  { kind: 'steps', label: 'Steps', say: 'Add steps', icon: ListChecks },
  { kind: 'note', label: 'Note', say: 'Add a note', icon: NotebookPen },
  { kind: 'delete', label: 'Delete', say: 'Delete a goal', icon: Trash2 },
];
const REMINDERS: Reminder[] = ['at_time', '10m', '30m', '1h'];
const TIMES = ['09:00', '13:00', '18:00', '20:00'];

export function CommandBar({ onPick }: { onPick: (kind: CommandKind, say: string) => void }) {
  return (
    <div className={s.commandBar} role="group" aria-label="Change a goal">
      {ACTIONS.map(({ kind, label, say, icon: Icon }) => (
        <button key={kind} type="button" data-kind={kind} aria-label={say}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onPick(kind, say)}>
          <Icon size={19} strokeWidth={2.4} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

function Row({ task, change, onClick, label, disabled }: {
  task: BoardTask;
  change?: Change;
  onClick?: () => void;
  label?: string;
  disabled?: boolean;
}) {
  const now = new Date();
  const { day, time } = metaOf(task, now);
  const patch = change?.patch;
  const body = (
    <span className={s.details} dir="auto">
      <b className={patch?.remove ? s.goneTitle : undefined}>{task.title}</b>
      <span className={s.meta}>
        <span dir="ltr">{task.repeats ? <Repeat2 /> : <CalendarDays />}{day}</span>
        {time && <span dir="ltr"><Clock3 />{time}</span>}
        {patch?.date && patch.date !== task.date && (
          <span dir="ltr" className={s.nextValue}><MoveRight />{dayName(patch.date, now)}</span>
        )}
        {patch?.time && <span dir="ltr" className={s.nextValue}><Clock3 />{clock(patch.time)}</span>}
      </span>
    </span>
  );
  return onClick ? (
    <button type="button" className={s.card + ' ' + s.taskRow} disabled={disabled} aria-label={label} onClick={onClick}>
      {body}
    </button>
  ) : <div className={s.card + ' ' + s.taskRow}>{body}</div>;
}

export function CommandCards({ command, weekend, disabled, choose, fill, scope, agree, keep, reopen, asNew }: {
  command: Command;
  weekend: number[];
  disabled: boolean;
  choose: (task: BoardTask) => void;
  fill: (patch: Patch, said: string) => void;
  scope: (every: boolean, said: string) => void;
  agree: () => void;
  keep: () => void;
  reopen?: () => void;
  asNew?: () => void;
}) {
  const { ask, changes, options = [] } = command;
  const task = changes.length === 1 ? changes[0].task : undefined;
  const removing = changes.some((change) => change.patch.remove);
  const unsure = ask === 'which' || ask === 'same' || (ask === 'confirm' && !!task) || !!command.retried;
  const fresh = asNew && unsure && (
    <button type="button" disabled={disabled} onClick={asNew}>Add as a new goal</button>
  );
  if (ask === 'which')
    return (
      <>
        <div className={s.taskRows} role="group" aria-label="Choose a goal">
          {options.map((option) => (
            <Row key={option.id + option.date} task={option} disabled={disabled} onClick={() => choose(option)} />
          ))}
        </div>
        {fresh && <div className={s.actions}>{fresh}</div>}
      </>
    );
  return (
    <>
      <div className={s.taskRows}>
        {changes.map((change) => (
          <Row key={change.task.id + change.task.date} task={change.task} change={change} disabled={disabled}
            onClick={task && ask !== 'same' ? reopen : undefined}
            label={'“' + change.task.title + '”. Choose a different goal'} />
        ))}
      </div>
      <div className={s.actions}>
        {ask === 'date' && quickDays(task, weekend).map(({ label, date }) => (
          <button key={date} type="button" disabled={disabled} onClick={() => fill({ date }, label)}>{label}</button>
        ))}
        {ask === 'time' && TIMES.map((time) => (
          <button key={time} type="button" disabled={disabled} onClick={() => fill({ time }, clock(time))}>{clock(time)}</button>
        ))}
        {ask === 'reminder' && REMINDERS.map((reminder) => (
          <button key={reminder} type="button" disabled={disabled}
            onClick={() => fill({ reminder }, reminderLabels[reminder])}>
            {reminderLabels[reminder].replace(' before', '')}
          </button>
        ))}
        {ask === 'scope' && (
          <>
            <button type="button" className={s.primary} disabled={disabled}
              onClick={() => scope(false, 'Just this one')}>
              {removing ? 'Skip ' : 'Just '}{dayName(task!.date!, new Date())}
            </button>
            <button type="button" disabled={disabled} onClick={() => scope(true, 'Every time')}>
              {removing ? 'Stop repeating' : 'Every time'}
            </button>
          </>
        )}
        {ask === 'confirm' && (
          <>
            <button type="button" className={removing ? s.danger : s.primary} disabled={disabled} onClick={agree}>
              {removing && changes.every((change) => change.patch.remove)
                ? <><Trash2 size={16} />{changes.length > 2 ? 'Delete all ' + changes.length : changes.length > 1 ? 'Delete both' : 'Delete'}</>
                : changes.length > 2 ? 'Change all ' + changes.length : changes.length > 1 ? 'Do both' : 'Do it'}
            </button>
            <button type="button" disabled={disabled} onClick={keep}>
              {removing ? 'Keep ' + (changes.length > 1 ? 'them' : 'it') : 'Never mind'}
            </button>
          </>
        )}
        {ask === 'same' && (
          <button type="button" className={s.primary} disabled={disabled} onClick={agree}>
            <Bell size={16} />Yes, that one
          </button>
        )}
        {fresh}
      </div>
    </>
  );
}
