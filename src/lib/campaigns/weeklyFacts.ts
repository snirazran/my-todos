import type { InsightData } from '@/lib/insights/report';
import { findings } from '@/lib/insights/patterns';
import { dowFromYMD } from '@/lib/weekStart';
import { weekdays } from '@/lib/insights/report';

// Whitelist only aggregates and generated observations. No task, tag, frog or journal text.
export function weeklyFacts(data: InsightData) {
  return {
    lastFullWeek: data.summary,
    precedingWeek: data.previous.planned || data.previous.activeDays ? data.previous : null,
    days: data.daily.map(({ date, planned, completed, focusSeconds }) => ({
      day: weekdays[dowFromYMD(date)], planned, completed, focusSeconds,
    })),
    observations: findings(data).map(f => f.evidence),
    recurring: data.habits.map(({ planned, completed }) => ({ planned, completed })).slice(0, 4),
  };
}
