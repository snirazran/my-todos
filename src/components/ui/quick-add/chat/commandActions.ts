import { addDaysYMD } from '@/lib/taskOccurrence';
import { randomUUID } from '@/lib/uuid';
import { ymdLocal } from '../utils';
import { summary, type BoardTask, type Change, type Command, type CommandAnswer, type Request } from './commands';

type Details = {
  type: string;
  date?: string;
  notes: string;
  checklist: { id: string; text: string; done: boolean }[];
  startTime: string;
  endTime: string;
  reminder: string;
};

export class CommandError extends Error {}

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const PATH = '/api/chat/command';

export async function fetchBoardTasks(): Promise<BoardTask[]> {
  const response = await fetch(PATH + '?timezone=' + encodeURIComponent(timezone()), { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok || !Array.isArray(data?.tasks)) throw new Error('Couldn’t load your goals');
  return data.tasks;
}

async function details(id: string): Promise<Details> {
  const response = await fetch(PATH + '?task=' + encodeURIComponent(id), { cache: 'no-store' });
  if (response.status === 404) throw new CommandError('That goal isn’t on your list anymore.');
  const data = await response.json();
  if (!response.ok || !data?.task) throw new Error('Couldn’t load this goal');
  return data.task;
}

const failures: Record<string, string> = {
  occupied: 'It already repeats on that day.',
  completed: 'That one is already done.',
  no_rule: 'I can’t move every repeat of this goal. Open it to change when it repeats.',
  not_found: 'That goal isn’t on your list anymore.',
  'Task not found': 'That goal isn’t on your list anymore.',
};

async function send({ method, body }: Request) {
  const response = await fetch('/api/tasks', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, timezone: timezone() }),
  });
  const data = await response.json().catch(() => null);
  if (response.ok) return data;
  const known = failures[data?.error];
  if (known) throw new CommandError(known);
  throw new Error(data?.error || 'Task request failed');
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const toClock = (total: number) =>
  String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');

function endFor(before: Details, start: string) {
  if (!before.endTime || !before.startTime) return before.endTime;
  const end = toMinutes(start) + toMinutes(before.endTime) - toMinutes(before.startTime);
  return end > toMinutes(start) && end < 1440 ? toClock(end) : '';
}

async function applyChange({ task, patch, every }: Change, aloneId: string, again: boolean): Promise<Request[]> {
  const { id, date: from } = task;
  const day = from ?? ymdLocal(new Date());
  if (patch.remove) {
    if (task.repeats && every) {
      await send({ method: 'DELETE', body: { deleteSeries: true, taskId: id } });
      return [];
    }
    await send({ method: 'DELETE', body: task.saved ? { day: -1, taskId: id } : { dateKey: day, taskId: id } });
    return task.repeats ? [{ method: 'PUT', body: { taskId: id, date: day, unskip: true } }] : [];
  }

  const before = await details(id);
  const undo: Request[] = [];
  let target = id;
  const alone = !!task.repeats && every === false;

  if (alone && patch.time) {
    target = aloneId;
    await send({
      method: 'PUT',
      body: { moveInstance: { taskId: id, newId: target, fromDate: day, toDate: patch.date ?? day } },
    });
    undo.push(
      { method: 'DELETE', body: { dateKey: patch.date ?? day, taskId: target } },
      { method: 'PUT', body: { taskId: id, date: day, unskip: true } },
    );
  } else if (patch.date && patch.date !== from) {
    if (task.repeats) {
      const scope = every ? 'future' : 'one';
      const moved = await send({
        method: 'PUT', body: { moveOccurrence: { taskId: id, from: day, to: patch.date, scope } },
      });
      if (every && moved?.taskId) target = moved.taskId;
      undo.push({ method: 'PUT', body: { moveOccurrence: { taskId: target, from: patch.date, to: day, scope } } });
    } else {
      await send({ method: 'PUT', body: { taskId: id, move: { type: 'regular', date: patch.date } } });
      undo.push({
        method: 'PUT', body: { taskId: id, move: from ? { type: 'regular', date: from } : { type: 'backlog' } },
      });
    }
  }

  if (patch.time || patch.reminder) {
    const startTime = patch.time ?? before.startTime;
    const reminder = patch.reminder === 'none' ? '' : (patch.reminder ?? before.reminder);
    const scope = task.repeats && !alone ? 'all' : 'one';
    await send({
      method: 'PUT',
      body: {
        taskId: target, scope,
        schedule: { startTime, endTime: patch.time ? endFor(before, patch.time) : before.endTime, reminder },
      },
    });
    if (target === id || every)
      undo.unshift({
        method: 'PUT',
        body: {
          taskId: target, scope,
          schedule: { startTime: before.startTime, endTime: before.endTime, reminder: before.reminder },
        },
      });
  }

  const written = again && (!patch.note || before.notes.endsWith(patch.note)) &&
    (patch.steps ?? []).every((text) => before.checklist.some((item) => item.text === text));
  if ((patch.note || patch.steps?.length) && !written) {
    const steps = (patch.steps ?? []).map((text) => ({ id: randomUUID(), text, done: false }));
    await send({
      method: 'PUT',
      body: {
        taskId: target, date: patch.date ?? day,
        details: {
          ...(patch.note ? { notes: [before.notes.trimEnd(), patch.note].filter(Boolean).join('\n') } : {}),
          ...(steps.length ? { checklist: [...before.checklist, ...steps] } : {}),
        },
      },
    });
    if (target === id || every)
      undo.unshift({
        method: 'PUT',
        body: {
          taskId: target, date: patch.date ?? day,
          details: {
            ...(patch.note ? { notes: before.notes } : {}),
            ...(steps.length ? { checklist: before.checklist } : {}),
          },
        },
      });
  }
  return undo;
}

export function commandAction(command: Command) {
  const undo: Request[] = [];
  const ids = command.changes.map(() => randomUUID());
  let next = 0;
  let tried = -1;
  return async (): Promise<Command> => {
    while (next < command.changes.length) {
      const again = tried === next;
      tried = next;
      try {
        undo.unshift(...(await applyChange(command.changes[next], ids[next], again)));
      } catch (error) {
        if (!(error instanceof CommandError) || !next) throw error;
        const partial = { ...command, changes: command.changes.slice(0, next), rest: undefined };
        return { ...partial, done: summary(partial), undo: undo.length ? undo : undefined, problem: error.message };
      }
      next += 1;
    }
    const removed = command.changes.some((change) => change.patch.remove && (!change.task.repeats || change.every));
    return { ...command, undo: removed ? undefined : undo };
  };
}

export function revertAction(requests: Request[]) {
  let next = 0;
  return async () => {
    while (next < requests.length) {
      await send(requests[next]);
      next += 1;
    }
  };
}

export async function askAboutBoard(
  body: { text: string; dictated?: boolean; viewed?: string; lastTask?: string },
  retryAfter: { current: number },
): Promise<CommandAnswer | null> {
  if (Date.now() < retryAfter.current) return null;
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 14000);
  const now = new Date();
  try {
    const response = await fetch(PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...body,
        timezone: timezone(),
        localTime: toClock(now.getHours() * 60 + now.getMinutes()),
      }),
      signal: control.signal,
    });
    const data = await response.json();
    if (response.status === 429 || ['off', 'unavailable', 'limit', 'ledger'].includes(data?.reason))
      retryAfter.current = Date.now() + 60_000;
    return response.ok && data?.ok ? (data.answer as CommandAnswer) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function afterChange(tasks: BoardTask[] | undefined, command: Command) {
  if (!tasks) return tasks;
  return tasks.flatMap((task) => {
    const change = command.changes.find((item) => item.task.id === task.id);
    if (!change) return [task];
    if (change.patch.remove && (!task.repeats || change.every)) return [];
    return task.repeats ? [task] : [settled(change)];
  });
}

export function settled({ task, patch }: Change): BoardTask {
  return {
    ...task,
    ...(patch.date ? { date: patch.date, saved: undefined } : {}),
    ...(patch.time ? { time: patch.time } : {}),
    ...(patch.reminder ? { reminder: patch.reminder === 'none' ? undefined : patch.reminder } : {}),
    ...(patch.steps ? { steps: (task.steps ?? 0) + patch.steps.length } : {}),
  };
}

export const quickDays = (task: BoardTask | undefined, weekend: number[]) => {
  const today = ymdLocal(new Date());
  const dow = new Date(today + 'T12:00:00').getDay();
  const until = (day: number) => (day - dow + 7) % 7 || 7;
  const start = weekend.includes(6) && weekend.includes(5) ? 0 : 1;
  const days = [
    { label: 'Today', date: today },
    { label: 'Tomorrow', date: addDaysYMD(today, 1) },
    { label: 'Weekend', date: addDaysYMD(today, until(weekend[0] === 0 ? 6 : (weekend[0] ?? 6))) },
    { label: 'Next week', date: addDaysYMD(today, until(start)) },
  ];
  return days.filter(
    (day, i) => day.date !== task?.date && days.findIndex((other) => other.date === day.date) === i,
  );
};
