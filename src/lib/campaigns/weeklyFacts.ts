import type { InsightData } from '@/components/insights/InsightsView';
import type { WeeklyFacts } from '@/components/insights/WeeklyCoachCard';

/** Numbers only — the coach never sees task titles beyond the recurring ones
 *  the user already sees on this page, and never sees notes or checklists. */
export function weeklyFacts(data: InsightData): WeeklyFacts {
  const ranked = [...data.weekdayPatterns].filter((day) => day.planned >= 2);
  const best = [...ranked].sort((a, b) => b.rate - a.rate)[0] ?? null;
  const hardest = [...ranked].sort((a, b) => a.rate - b.rate)[0] ?? null;
  return {
    thisWeek: {
      completionRate: data.summary.completionRate,
      completionDelta: data.summary.completionDelta,
      planned: data.summary.planned,
      completed: data.summary.completed,
      focusMinutes: Math.round(data.summary.focusSeconds / 60),
      activeDays: data.summary.activeDays,
      bestRun: data.summary.bestRun,
    },
    // Weekday rhythm, areas, habits and load are all computed over the longer
    // pattern window — sending them alongside the weekly numbers unlabelled is
    // what produced "0 completed" and "57% completion" in the same note.
    longerTerm: {
      windowDays: data.patternDays,
      bestDay: best?.name ?? null,
      hardestDay: hardest && best && hardest.day !== best.day ? hardest.name : null,
      topAreas: data.tags.slice(0, 4).map((tag) => ({
        name: tag.name,
        rate: tag.rate,
        planned: tag.planned,
      })),
      slippingHabits: data.habits
        .filter((habit) => habit.rate < 70)
        .slice(0, 3)
        .map((habit) => ({ title: habit.title, rate: habit.rate })),
      finishWindow: data.timePattern?.label ?? null,
      typicalTasks: data.loadPattern?.typicalTasks ?? 0,
      lighterRate: data.loadPattern?.lighterRate ?? 0,
      heavierRate: data.loadPattern?.heavierRate ?? 0,
    },
  };
}
