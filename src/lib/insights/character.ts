import { count, dateLabel, duration } from './patterns';
import type { InsightData } from './report';
import type { RecapArt } from './rotation';
import { daysBetweenYMD } from '@/lib/weekStart';

export type WeekCharacter = {
  name: string;
  matches: RecapArt['name'][];
  punchline: string;
  proof: string;
  metric: 'focus' | 'tasks' | 'active' | 'cleared';
};

// A playful description of this week only. Every public line comes from a
// closed set and aggregate facts. Never pass a task name to the poster.
export function weekCharacter({ summary, daily, previous, habits, range }: InsightData, scenes: RecapArt[] = []): WeekCharacter {
  const { completed, activeDays, bestRun, focusSeconds } = summary;
  const clearDays = daily.filter(d => d.planned && d.completed === d.planned);
  const cleared = clearDays.length;
  const focused = daily.filter(d => d.focusSeconds > 0).length;
  const repeat = habits.reduce((max, h) => Math.max(max, h.completed), 0);
  const peak = daily.reduce((best, d) => d.completed > best.completed ? d : best);
  const weekday = dateLabel(peak.date, { weekday: 'long' });
  const candidates: WeekCharacter[] = [];
  if (activeDays === 7) candidates.push({
    name: 'Pond regular', matches: ['float', 'kayak', 'sailboat', 'rain'], punchline: 'I basically live here.',
    proof: 'You showed up all seven days, with a task or time in focus.', metric: 'active',
  });
  if (cleared >= 2) candidates.push({
    name: 'List chef', matches: ['baker', 'popcorn'], punchline: cleared + ' days. Zero leftovers.',
    proof: 'You cleared your whole list on ' + cleared + ' different days.', metric: 'cleared',
  });
  if (repeat >= 3) candidates.push({
    name: 'Encore artist', matches: ['dj', 'guitar', 'painter', 'pottery'], punchline: 'One habit. ' + repeat + ' encores.',
    proof: 'You checked off the same routine ' + repeat + ' times this week.', metric: 'tasks',
  });
  if (focused >= 2 && focusSeconds >= 3600) candidates.push({
    name: 'Deep diver', matches: ['snorkel', 'meditation', 'laptop'], punchline: 'I put the pond on mute.',
    proof: duration(focusSeconds) + ' in focus across ' + count(focused, 'day') + '.', metric: 'focus',
  });
  if (previous.activeDays && activeDays >= previous.activeDays + 2) candidates.push({
    name: 'Plot twister', matches: ['reader', 'wizard', 'popcorn'], punchline: 'The sequel had more hops.',
    proof: count(activeDays, 'active day') + ', up from ' + previous.activeDays + ' the week before.', metric: 'active',
  });
  if (peak.completed >= 3 && peak.completed * 2 >= completed) candidates.push({
    name: 'Power hopper', matches: ['tennis', 'pilot', 'train'], punchline: weekday + ' was my stage.',
    proof: 'You finished ' + peak.completed + ' of your ' + completed + ' tasks on ' + weekday + '.', metric: 'tasks',
  });
  if (bestRun >= 3) candidates.push({
    name: 'Hop star', matches: ['astronaut', 'skater', 'snowboard', 'bicycle'], punchline: bestRun + ' days on a roll.',
    proof: 'You checked off a task on ' + bestRun + ' days in a row.', metric: 'tasks',
  });
  if (candidates.length) {
    // When several roles are true, favor one illustrated by this week's art.
    for (const scene of scenes) {
      const match = candidates.find(candidate => candidate.matches.includes(scene.name));
      if (match) return match;
    }
    const week = Math.floor(daysBetweenYMD('2025-01-05', range.from) / 7);
    return candidates[Math.abs(week) % candidates.length];
  }
  if (focusSeconds && !completed) return {
    name: 'Time keeper', matches: ['laptop', 'meditation'], punchline: 'I caught a little quiet.',
    proof: 'You made room for ' + duration(focusSeconds) + ' of focus.', metric: 'focus',
  };
  if (cleared) return {
    name: 'The closer', matches: ['baker', 'pottery'], punchline: 'One very clean plate.',
    proof: 'You finished everything on your list on ' + dateLabel(clearDays[0].date, { weekday: 'long' }) + '.', metric: 'cleared',
  };
  if (activeDays >= 2) return {
    name: 'Skip & hop', matches: ['hiker', 'airplane', 'bicycle'], punchline: 'I came back for seconds.',
    proof: 'You made a little progress on ' + count(activeDays, 'day') + '.', metric: 'active',
  };
  return {
    name: 'Spark starter', matches: ['gardener', 'kite', 'camera'], punchline: 'Small hop. Big splash.',
    proof: 'You checked off ' + count(completed, 'task') + ' on ' + weekday + '.', metric: 'tasks',
  };
}
