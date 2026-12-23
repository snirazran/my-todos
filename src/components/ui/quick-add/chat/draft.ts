import { ymdLocal } from '@/components/ui/quick-add/utils';
import { reminderKey, reminderLabels } from '@/lib/chatReminder';
import { clock, dayName, detectCommand, type CommandContext, type Patch } from './commands';
import { repeatText, respond, weekdays, type ChatFacts, type Goal } from './conversation';
import { firstTaskDate } from './useBoardChat';

export type Draft = {
  art: string;
  title: string;
  detail: string;
  reminder?: string;
  hint?: string;
};

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const list = (names: string[]) =>
  names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];

function whenOf(goal: Goal, now: Date) {
  const day = goal.every
    ? repeatText(goal)
    : goal.days.length === 7
      ? 'Every day'
      : goal.days.length
        ? 'Every ' + list(goal.days.map((d) => weekdays[d].slice(0, 3)))
        : cap(dayName(firstTaskDate(goal), now));
  return day + (goal.time ? ' at ' + clock(goal.time) : '');
}

function changeOf(patch: Patch, now: Date) {
  if (patch.remove) return 'Delete';
  if (patch.date) return 'Move to ' + dayName(patch.date, now) + (patch.time ? ' at ' + clock(patch.time) : '');
  if (patch.note) return 'Add a note';
  if (patch.steps?.length) return patch.steps.length === 1 ? 'Add a step' : 'Add ' + patch.steps.length + ' steps';
  if (patch.reminder === 'none') return 'Remove the reminder';
  if (patch.reminder) return 'Add a reminder';
  return patch.time ? 'Set for ' + clock(patch.time) : '';
}

export function draftOf(
  value: string,
  date: string | undefined,
  facts: ChatFacts,
  board?: CommandContext,
): Draft | null {
  const text = value.trim();
  if (text.length < 2 || text.length > 300) return null;
  const now = new Date();
  const found = board && detectCommand(text, board);
  if (found) {
    if ('think' in found || !found.command || found.command.ask) return null;
    const { changes } = found.command;
    const detail = changes.length === 1 ? changeOf(changes[0].patch, now) : '';
    return detail ? { art: changes[0].task.title, title: changes[0].task.title, detail } : null;
  }
  const next = respond([], text, date, facts);
  const { goals, proposal, unsure, needs, clarification } = next[next.length - 1];
  if (!goals.length || proposal || unsure || needs || clarification) return null;
  if (goals.length > 1)
    return {
      art: goals[0].title,
      title: goals.length + ' goals',
      detail: goals.map((goal) => cap(goal.title)).join(' · '),
    };
  const [goal] = goals;
  const timed = !!goal.time || !!goal.days.length || !!goal.every || goal.date !== (date || ymdLocal(now));
  const reminder = goal.time ? reminderKey(goal.reminder) : undefined;
  return {
    art: goal.title,
    title: cap(goal.title),
    detail: whenOf(goal, now),
    reminder: reminder && (reminder === 'at_time' ? 'Reminder' : reminderLabels[reminder].replace(' before', '')),
    hint: timed ? undefined : 'Add a time, like “at 6pm”',
  };
}
