'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { FrogHandle } from '@/components/ui/frog';
import { reminderKey, taskReminderMinutes } from '@/lib/chatReminder';
import { addDaysYMD, customOccursOn, normalizeRepeatRule } from '@/lib/taskOccurrence';
import { ymdLocal } from '../utils';
import type { Goal, Turn } from './conversation';
import { reduceMotion } from './useChatSheet';
import { revealBoardGoals } from './boardArrival';

export type BoardChat = {
  speak: (text: string | null) => void;
  reveal: (goals?: Goal[], created?: boolean, onLand?: () => void) => Promise<void>;
};

// A recurrence is stored with an anchor date that can precede its first task.
export function firstTaskDate(goal: Goal) {
  if (!goal.days.length && !goal.every) return goal.date;
  const rule = normalizeRepeatRule({
    ...(goal.every ?? { freq: 'weekly', interval: 1 }), byWeekday: goal.days,
  }, goal.date);
  if (!rule) return goal.date;
  const task = { repeatRule: rule, repeatStartDate: goal.date };
  for (let n = 0; n <= (rule.freq === 'monthly' ? 400 : 7 * rule.interval); n++) {
    const date = addDaysYMD(goal.date, n);
    if (customOccursOn(task, date)) return date;
  }
  return goal.date;
}

function clockAt(minutes: number) {
  return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit',
  });
}

// Keep the line stable across re-renders. The frog can riff on low-stakes
// chores, but the card and reminder time are always the source of truth.
export function boardReply(turn: Turn, now = new Date()) {
  const pick = (...lines: string[]) => lines[turn.at % lines.length];
  if (turn.invite?.step === 'sent') return 'Invite sent! Fingers crossed.';
  if (turn.reply) return turn.reply;
  if (turn.proposal) return 'What feels doable today?';
  const goal = turn.goals[0];
  if (!goal) return 'What’s next?';
  if (turn.goals.length > 1) {
    const dates = turn.goals.map(firstTaskDate);
    const days = new Set(dates).size;
    if (days === 1) return 'All ' + dates.length + ' are on the list.';
    const today = ymdLocal(now);
    const tomorrow = addDaysYMD(today, 1);
    if (days === 2 && dates.includes(today) && dates.includes(tomorrow)) {
      const count = dates.filter(date => date === today).length;
      return count + ' today, ' + (dates.length - count) + ' tomorrow. Got ’em!';
    }
    return dates.length + ' goals across ' + days + ' days. All set!';
  }
  const offset = taskReminderMinutes(reminderKey(goal.reminder));
  const [hour, minute] = goal.time.split(':').map(Number);
  const start = hour * 60 + minute;
  if (offset !== undefined && goal.time) {
    const alert = start - offset;
    return 'Reminder set for ' + clockAt(alert) + (alert < 0 ? ' the day before.' : alert >= 1440 ? ' the next day.' : '.');
  }
  if (turn.updated && turn.previous?.reminder && !goal.reminder) return 'Got it. Reminder’s off.';
  const today = ymdLocal(now);
  const date = firstTaskDate(goal);
  const day = date === today ? 'today' : date === addDaysYMD(today, 1) ? 'tomorrow'
    : new Date(date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const repeats = goal.days.length || goal.every;
  if (goal.time) {
    const when = day + ' at ' + clockAt(start);
    if (repeats) return 'We start ' + when + '.';
    return turn.updated ? 'Changed it to ' + when + '.' : 'You’re set for ' + when + '.';
  }
  if (repeats) return pick('We start ' + day + '. I’m in.', 'First one’s on the list for ' + day + '.');
  if (turn.updated) {
    if (turn.previous && turn.previous.date !== date) return 'Moved it to ' + day + '.';
    return pick('Changed it for you.', 'New plan it is.', 'All set.');
  }
  if (date !== today) return 'Saved for ' + day + '.';
  const title = goal.title.trim().replace(/[.!]$/, '');
  if (/^(?:do (?:the |my )?|fold (?:the |my )?)?laundry$/i.test(title))
    return pick('Added. I’ll look for the missing sock.', 'On the list. I own one shirt and still get it.');
  if (/^(?:buy|get|pick up|grab) (?:some |oat |almond )?milk$/i.test(title))
    return pick('Milk’s on the list. Cereal can relax.', 'Got it. Breakfast is looking up.');
  if (/^(?:grab |get |make )?(?:a )?(?:coffee|latte)(?: with [a-z -]+)?$/i.test(title))
    return pick('Added. Make mine a tiny iced one.', 'Coffee’s on the list. I’m already vibrating.');
  if (/^walk (?:my |the )?dog$/i.test(title))
    return pick('Added. Tell the dog I said hi.', 'On the list. I heard someone say walk.');
  if (/^(?:do|wash) (?:the |my )?dishes$/i.test(title))
    return 'Added. I’ll supervise from the sink.';
  if (/^(?:clean|tidy)(?: up)? (?:my |the )?room$/i.test(title))
    return 'Added. I’ll start with my lily pad.';
  if (/^water (?:my |the )?plants$/i.test(title))
    return 'Added. Big fan of water, personally.';
  if (/^(?:go to the gym|work out|go for a run|gym|leg day)$/i.test(title))
    return 'Added. I’ll warm up my legs.';
  return pick('On today’s list!', 'Got it. One less thing to remember.', 'It’s on the list.', 'Saved for today.');
}

// Questions and suggestions belong by the frog. Saved goals get their own
// scroll target so two independent animations never fight for the viewport.
function revealQuestion(main: HTMLElement, signal: AbortSignal) {
  requestAnimationFrame(() => {
    if (signal.aborted || !main.isConnected) return;
    const speech = main.querySelector('[data-fly-hero] .frog-bubble')?.getBoundingClientRect();
    const panel = document.querySelector('[data-board-composer]')?.getBoundingClientRect();
    const top = main.getBoundingClientRect().top;
    const shift = speech && panel
      ? Math.min(speech.top + main.scrollTop - top - 12, speech.bottom + main.scrollTop - panel.top + 108)
      : 0;
    main.scrollTo({ top: Math.max(0, shift), behavior: reduceMotion() ? 'instant' : 'smooth' });
  });
}

// Normally reveal the first day of a batch. When planning ahead, a new task
// for today should leave the planner in place, including its scroll position.
export function boardArrivalDate(firstDate: string, viewed: string | null, created: boolean, today: string) {
  return created && firstDate === today && viewed && viewed > today ? viewed : firstDate;
}

export function useBoardChat(
  open: boolean,
  frog: RefObject<FrogHandle | null>,
  viewedDate: string | null,
  selectDay: (day: string | null) => void,
) {
  const [speech, speak] = useState<string | null>(null);
  const current = useRef<AbortController | null>(null);
  // A save can finish after the user changes the visible day.
  const viewed = useRef(viewedDate);
  useLayoutEffect(() => { viewed.current = viewedDate; }, [viewedDate]);
  // A new goal lands on the board after the composer has closed.
  // Reopening, leaving Today or interacting with the board cancels the flight.
  useLayoutEffect(() => {
    if (open) current.current?.abort();
  }, [open]);
  useLayoutEffect(() => () => current.current?.abort(), []);
  const reveal = useCallback(async (goals: Goal[] = [], created = false, onLand?: () => void) => {
    const goal = goals[0];
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    for (const event of ['pointerdown', 'wheel', 'keydown', 'input'])
      window.addEventListener(event, () => controller.abort(), { capture: true, passive: true, signal });
    if (!reduceMotion()) frog.current?.fireEmote(goal ? 'hop' : 'question');
    const main = document.getElementById('main-scroll');
    if (!main) return;
    if (!goal?.id) return revealQuestion(main, signal);
    const today = ymdLocal(new Date());
    const date = boardArrivalDate(firstTaskDate(goal), viewed.current, created, today);
    const ids = goals.flatMap(g => g.id && firstTaskDate(g) === date ? [g.id] : []);
    if (!ids.length) return;
    const day = date === today ? null : date;
    if (day !== viewed.current) selectDay(day);
    await revealBoardGoals(main, ids, day ?? 'today', created, signal, onLand);
    // Let the impact sparks and reduced-motion focus ring finish, then
    // release listeners and temporary markers even if the board stays idle.
    const cleanup = window.setTimeout(() => controller.abort(), 1100);
    signal.addEventListener('abort', () => clearTimeout(cleanup), { once: true });
  }, [frog, selectDay]);
  const board = useMemo(() => ({ speak, reveal }), [reveal]);
  return { board, speech };
}
