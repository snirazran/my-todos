import type { InsightData } from './report';

export function count(n: number, noun: string) {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

export function duration(seconds: number) {
  if (seconds && seconds < 60) return '<1m';
  const m = Math.round(seconds / 60);
  return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + m % 60 + 'm' : '');
}

export function dateLabel(date: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

export function period(from: string, to: string) {
  if (from === to) return dateLabel(from);
  return dateLabel(from) + ' – ' + (from.slice(0, 7) === to.slice(0, 7) ? Number(to.slice(-2)) : dateLabel(to));
}

type Sample = InsightData['patterns']['short'];
type Visual =
  | { kind: 'comparison'; rows: { label: string; sample: Sample }[]; detail?: string }
  | { kind: 'repeats'; count: number; total: number }
  | { kind: 'clock'; count: number; total: number; when: string }
  | { kind: 'calendar'; metric: 'full' | 'focus' | 'active' | 'tasks' };

export type Step =
  | { kind: 'frequency' | 'timer' }
  | { kind: 'plan'; day: 'today' | 'tomorrow' | number; limit: number };
export type Finding = { title: string; evidence: string; action: string; visual: Visual; step: Step };

export function lightRepeats(habits: InsightData['habits']) {
  return habits.filter(h => h.planned >= 3 && h.completed * 3 <= h.planned && h.status && 'schedule' in h.status)
    .sort((a, b) => a.completed / a.planned - b.completed / b.planned || b.planned - a.planned);
}
function compare(a: string, first: Sample, b: string, second: Sample, detail?: string): Visual {
  return { kind: 'comparison', rows: [{ label: a, sample: first }, { label: b, sample: second }], detail };
}

export function findings({ patterns: p, range, summary, previous, daily, habits }: InsightData): Finding[] {
  const result: Finding[] = [];
  const window = range.patternDays === 56 ? 'Over 8 weeks' : 'Over ' + range.patternDays + ' days';
  const { short, long, typical, focus, other, time } = p;
  if (short.days >= 4 && long.days >= 4 && short.rate - long.rate >= 15) {
    const moreDone = long.completed / long.days > short.completed / short.days;
    result.push({
      step: { kind: 'plan', day: 'today', limit: Math.min(typical, 3) },
      visual: compare(count(typical, 'task') + ' or fewer', short, 'More than ' + typical, long,
        moreDone ? 'You finished more tasks per day on longer lists, even though you cleared a smaller share.' : undefined),
      title: moreDone ? 'More done, more left over' : 'Shorter lists were easier to finish',
      evidence: moreDone
        ? `${window}, you averaged ${(long.completed / long.days).toFixed(1)} tasks done on longer lists vs. ${(short.completed / short.days).toFixed(1)} on shorter ones. You finished a larger share on lists of ${count(typical, 'task')} or fewer (${short.rate}% vs. ${long.rate}%).`
        : `${window}, you finished ${short.rate}% of tasks on ${short.days} days with ${count(typical, 'task')} or fewer, and ${long.rate}% on ${long.days} busier days.`,
      action: `When I plan my day, I’ll put ${count(Math.min(typical, 3), 'task')} first and leave the rest optional.`,
    });
  }
  if (focus.days >= 4 && other.days >= 4 && focus.rate - other.rate >= 15) {
    result.push({
      step: { kind: 'timer' },
      visual: compare('With a timer', focus, 'Without a timer', other),
      title: 'A bigger share got done on focus days',
      evidence: `${window}, you finished ${focus.rate}% of tasks on ${focus.days} days with a timer, compared with ${other.rate}% on ${other.days} days without one.`,
      action: 'When I open my first task, I’ll start a focus timer before switching to anything else.',
    });
  }
  const ranked = p.weekdays.filter(d => d.days >= 3 && d.planned >= 5).sort((a, b) => b.rate - a.rate);
  const best = ranked[0];
  const low = ranked[ranked.length - 1];
  if (ranked.length > 1 && best.rate - low.rate >= 20 && best.rate > ranked[1].rate) {
    result.push({
      step: { kind: 'plan', day: p.weekdays.indexOf(best), limit: 1 },
      title: best.name + 's stood out',
      visual: compare(best.name + 's', best, low.name + 's', low),
      evidence: `${window}, you finished ${best.completed} of ${best.planned} tasks across ${best.days} ${best.name}s, compared with ${low.completed} of ${low.planned} across ${low.days} ${low.name}s.`,
      action: `When I plan ${best.name}, I’ll leave the first spot for something that needs my attention.`,
    });
  }
  if (time) {
    const when = time.label === 'night' ? 'at night' : 'in the ' + time.label;
    result.push({
      step: { kind: 'plan', day: 'tomorrow', limit: 1 },
      title: 'You often checked things off ' + when,
      visual: { kind: 'clock', count: time.count, total: time.timed, when },
      evidence: `${window}, ${time.count} of ${time.timed} check-offs with a recorded time happened ${when}.`,
      action: `When I check my list ${when}, I’ll pick the first task for tomorrow.`,
    });
  }
  if (summary.focusSeconds > 0 && !summary.completed) {
    result.unshift({
      step: { kind: 'timer' },
      title: 'You made time for focus',
      visual: { kind: 'calendar', metric: 'focus' },
      evidence: `You logged ${duration(summary.focusSeconds)} across ${count(summary.activeDays, 'day')}. What would make the next session easier to start?`,
      action: 'When my timer ends, I’ll write down where I want to pick up next time.',
    });
  }
  const full = daily.filter(d => d.planned && d.planned === d.completed);
  if (full.length) result.push({
    step: { kind: 'plan', day: 'tomorrow', limit: 1 },
    visual: { kind: 'calendar', metric: 'full' },
    title: full.length === 1 ? 'You cleared a whole day' : 'You cleared your list more than once',
    evidence: full.length === 1 ? `You finished all you planned on ${dateLabel(full[0].date)}.`
      : `You finished everything you planned on ${count(full.length, 'day')}, including ${dateLabel(full[0].date)}.`,
    action: 'When I plan tomorrow, I’ll start with one task I can finish.',
  });
  if (previous.activeDays && summary.activeDays > previous.activeDays) result.push({
    step: { kind: 'plan', day: 'today', limit: 1 },
    title: 'You came back more often',
    visual: { kind: 'calendar', metric: 'active' },
    evidence: `You finished a task or logged focus on ${count(summary.activeDays, 'day')}, up from ${previous.activeDays} in the previous ${range.days} days.`,
    action: 'When I open Today, I’ll do the smallest task before adding another.',
  });
  const recurring = habits.reduce((total, habit) => total + habit.planned, 0);
  const heavy = recurring > summary.planned / 2 && summary.planned >= 10 && summary.completed < summary.planned / 2;
  const lowRepeats = lightRepeats(habits);
  if (heavy || lowRepeats.length) {
    const suggestion: Finding = {
      step: { kind: 'frequency' },
      title: heavy ? 'Most of your list repeats' : 'Could a lighter schedule fit better?',
      visual: { kind: 'repeats', count: recurring, total: summary.planned },
      evidence: `${recurring} of ${summary.planned} planned tasks were repeat occurrences over ${range.days} days.`,
      action: 'When I plan my week, I’ll check which recurring task could happen less often.',
    };
    if (heavy && lowRepeats.length) result.unshift(suggestion);
    else result.push(suggestion);
  }
  if (!result.length) {
    const plannedDays = daily.filter(d => d.planned).length;
    result.push({
      step: { kind: 'plan', day: 'today', limit: 1 },
      visual: { kind: 'calendar', metric: 'tasks' },
      title: summary.bestRun >= 2 ? 'You kept coming back' : 'Give one task a clear starting point',
      evidence: summary.bestRun >= 2 ? `You checked off a task on ${summary.bestRun} days in a row.`
        : plannedDays ? `You scheduled ${count(summary.planned, 'task')} across ${count(plannedDays, 'day')}. A longer track record will help us spot a pattern.`
        : 'Try a small first step while we gather more history.',
      action: 'When I open Today, I’ll pick one task and do just the first step.',
    });
  }
  return result;
}

export function achievement({ summary: s, daily, previous: prev }: InsightData): string {
  if (!s.activeDays) return 'A fresh start is always an option.';
  if (prev.completed > 0 && s.completed > prev.completed) return `You finished ${s.completed - prev.completed} more than the week before.`;
  if (s.bestRun >= 3) return `You checked things off ${s.bestRun} days in a row.`;
  const peak = [...daily].sort((a, b) => b.completed - a.completed)[0];
  if (peak.completed >= 2) return `You finished ${count(peak.completed, 'task')} on ${dateLabel(peak.date, { weekday: 'long' })} alone.`;
  if (s.focusSeconds && s.completed) return `You also made room for ${duration(s.focusSeconds)} of focus.`;
  return s.completed ? 'A check mark starts with showing up.' : 'You set time aside for focused work.';
}
