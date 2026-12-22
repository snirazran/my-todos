'use client';

import type { ReactNode } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar1,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  ListChecks,
  Plus,
  Repeat,
  Repeat2,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { reminderLabels, type Reminder } from '@/lib/chatReminder';
import { Squircle, type Tint } from '@/components/ui/quick-add/kit';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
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

const ACTIONS: { kind: CommandKind; label: string; say: string; icon: LucideIcon; tint: Tint }[] = [
  { kind: 'move', label: 'Move', say: 'Move a goal', icon: CalendarDays, tint: 'sky' },
  { kind: 'reminder', label: 'Remind', say: 'Set a reminder', icon: Bell, tint: 'amber' },
  { kind: 'time', label: 'Time', say: 'Set a time', icon: Clock3, tint: 'violet' },
  { kind: 'steps', label: 'Steps', say: 'Add steps', icon: ListChecks, tint: 'teal' },
  { kind: 'note', label: 'Note', say: 'Add a note', icon: FileText, tint: 'green' },
  { kind: 'delete', label: 'Delete', say: 'Delete a goal', icon: Trash2, tint: 'rose' },
];
const REMINDERS: { value: Reminder; big: string; small: string }[] = [
  { value: 'at_time', big: 'On time', small: 'at start' },
  { value: '10m', big: '10 min', small: 'before' },
  { value: '30m', big: '30 min', small: 'before' },
  { value: '1h', big: '1 hour', small: 'before' },
];
const TIMES = [
  { value: '09:00', part: 'Morning' },
  { value: '13:00', part: 'Midday' },
  { value: '18:00', part: 'Evening' },
  { value: '20:00', part: 'Night' },
];

export function CommandBar({ onPick }: { onPick: (kind: CommandKind, say: string) => void }) {
  return (
    <div className={s.commandBar} role="group" aria-label="Change a goal">
      {ACTIONS.map(({ kind, label, say, icon: Icon, tint }) => (
        <button key={kind} type="button" aria-label={say}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onPick(kind, say)}>
          <Squircle tint={tint} size="lg"><Icon size={20} strokeWidth={2.4} aria-hidden /></Squircle>
          {label}
        </button>
      ))}
    </div>
  );
}

function Tag({ tint, icon: Icon, children }: { tint: string; icon: LucideIcon; children: ReactNode }) {
  return <span dir="ltr" className={s.changeTag} data-tint={tint}><Icon aria-hidden />{children}</span>;
}

function Row({ task, change, onClick, label, disabled, picking }: {
  task: BoardTask;
  change?: Change;
  onClick?: () => void;
  label?: string;
  disabled?: boolean;
  picking?: boolean;
}) {
  const now = new Date();
  const { day } = metaOf(task, now);
  const patch = change?.patch;
  const moved = patch?.date && patch.date !== task.date;
  const body = (
    <>
      <GoalArt text={task.title} taskRow />
      <span className={s.details}>
        <b><bdi>{task.title}</bdi></b>
        <span className={s.meta}>
          <span dir="ltr">{task.repeats ? <Repeat2 /> : <CalendarDays />}{day}</span>
          {task.time && <span dir="ltr"><Clock3 />{task.time}</span>}
        </span>
      </span>
      {patch?.remove ? <Tag tint="rose" icon={Trash2}>Delete</Tag>
        : moved ? <Tag tint="sky" icon={ArrowRight}>{capital(dayName(patch.date!, now))}</Tag>
        : patch?.time ? <Tag tint="violet" icon={Clock3}>{patch.time}</Tag>
        : picking ? <ChevronRight className={s.chevron} size={18} strokeWidth={2.5} aria-hidden /> : null}
    </>
  );
  return onClick ? (
    <button type="button" className={s.goalRow} disabled={disabled} aria-label={label} onClick={onClick}>
      {body}
    </button>
  ) : <div className={s.goalRow}>{body}</div>;
}

function Choice({ icon: Icon, tint, title, detail, disabled, onClick }: {
  icon: LucideIcon;
  tint: Tint;
  title: string;
  detail: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={s.choice} disabled={disabled} onClick={onClick}>
      <Squircle tint={tint} size="lg"><Icon size={18} strokeWidth={2.5} aria-hidden /></Squircle>
      <span><b>{title}</b><small>{detail}</small></span>
    </button>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const weekday = (date: string) =>
  new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });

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
  const removingAll = removing && changes.every((change) => change.patch.remove);
  const unsure = ask === 'which' || ask === 'same' || (ask === 'confirm' && !!task) || !!command.retried;
  const action = ACTIONS.find(({ kind }) => kind === command.kind)!;
  const mixed = changes.length > 1 && removing && !removingAll;
  const { icon: HeadIcon, tint } = mixed ? { icon: Check, tint: 'green' as Tint } : action;
  const title = changes.length > 1
    ? (removingAll ? 'Delete ' : mixed ? 'Change ' : action.label + ' ') + changes.length + ' goals'
    : action.say;
  return (
    <>
      <header className={s.cardsHead}>
        <Squircle tint={tint}><HeadIcon size={18} strokeWidth={2.4} aria-hidden /></Squircle>
        <b>{title}</b>
        {asNew && unsure && (
          <button type="button" aria-label="Add as a new goal" className={s.asNew} disabled={disabled} onClick={asNew}>
            <Plus size={15} strokeWidth={3} aria-hidden />Add as new
          </button>
        )}
      </header>
      {ask === 'which' ? (
        <div className={s.goalRows} role="group" aria-label="Choose a goal">
          {options.map((option) => (
            <Row key={option.id + option.date} task={option} disabled={disabled} picking onClick={() => choose(option)} />
          ))}
        </div>
      ) : (
        <div className={s.goalRows}>
          {changes.map((change) => (
            <Row key={change.task.id + change.task.date} task={change.task} change={changes.length > 1 || !change.patch.remove ? change : undefined}
              disabled={disabled}
              onClick={task && ask !== 'same' ? reopen : undefined}
              label={'“' + change.task.title + '”. Choose a different goal'} />
          ))}
        </div>
      )}
      {ask === 'date' && (
        <div className={s.tiles}>
          {quickDays(task, weekend).map(({ label, date }) => (
            <button key={date} type="button" disabled={disabled} aria-label={label} onClick={() => fill({ date }, label)}>
              <small>{weekday(date)}</small>
              <b data-day>{Number(date.slice(8))}</b>
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}
      {ask === 'time' && (
        <div className={s.tiles}>
          {TIMES.map(({ value, part }) => (
            <button key={value} type="button" disabled={disabled} onClick={() => fill({ time: value }, clock(value))}>
              <b>{value}</b>
              <span>{part}</span>
            </button>
          ))}
        </div>
      )}
      {ask === 'reminder' && (
        <div className={s.tiles}>
          {REMINDERS.map(({ value, big, small }) => (
            <button key={value} type="button" disabled={disabled} onClick={() => fill({ reminder: value }, reminderLabels[value])}>
              <b>{big}</b>
              <span>{small}</span>
            </button>
          ))}
        </div>
      )}
      {ask === 'scope' && (
        <div className={s.choices}>
          <Choice icon={Calendar1} tint="sky" disabled={disabled}
            title={(removing ? 'Skip ' : 'Just ') + dayName(task!.date!, new Date())}
            detail={removing ? 'Keep all the other days' : 'The other days stay as they are'}
            onClick={() => scope(false, 'Just this one')} />
          <Choice icon={removing ? Trash2 : Repeat} tint={removing ? 'rose' : 'violet'} disabled={disabled}
            title={removing ? 'Stop repeating' : 'Every time'}
            detail={removing ? 'Delete the whole goal' : 'Change the whole repeating goal'}
            onClick={() => scope(true, 'Every time')} />
        </div>
      )}
      {(ask === 'confirm' || ask === 'same') && (
        <div className={s.actions}>
          {ask === 'confirm' && (
            <button type="button" disabled={disabled} onClick={keep}>
              {removingAll ? 'Keep ' + (changes.length > 1 ? 'them' : 'it') : 'Never mind'}
            </button>
          )}
          <button type="button" className={removing ? s.danger : s.primary} disabled={disabled} onClick={agree}>
            {ask === 'same' ? <><Bell size={17} strokeWidth={2.5} />Yes, that one</>
              : removingAll
                ? <><Trash2 size={17} strokeWidth={2.5} />{changes.length > 2 ? 'Delete all ' + changes.length : changes.length > 1 ? 'Delete both' : 'Delete'}</>
                : changes.length > 2 ? (mixed ? 'Change' : action.label) + ' all ' + changes.length : changes.length > 1 ? 'Do both' : 'Do it'}
          </button>
        </div>
      )}
    </>
  );
}
