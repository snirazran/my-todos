const DAY = 86_400_000;
// Two 30-day trend series plus a day to measure returns on the oldest date.
const HISTORY = 61;

export type ActivityDay = {
  date: string;
  active: number;
  returned: number;
  finishers: number;
  tasks: number;
  signups: number;
};

export type PlayerDay = { index: number; first: Date; tasks: number };

export function overviewStart(now: Date) {
  return new Date(Math.floor(now.getTime() / DAY) * DAY - HISTORY * DAY);
}

// One input row per account, with at most one entry per UTC day.
// Keep only counters in memory. No account identifiers leave the database.
export function overviewCounters(now: Date) {
  const start = overviewStart(now).getTime();
  const days: ActivityDay[] = Array.from({ length: HISTORY + 1 }, (_, index) => ({
    date: new Date(start + index * DAY).toISOString().slice(0, 10),
    active: 0, returned: 0, finishers: 0, tasks: 0, signups: 0,
  }));

  const periods = ([1, 7, 30] as const).map(length => {
    const end = length === 1 ? HISTORY : HISTORY - 1;
    const from = end - length + 1;
    return {
      length, from, end, previousFrom: from - length,
      active: 0, previous: 0, baseline: 0, returned: 0, finishers: 0,
    };
  });

  function addPlayer(entries: PlayerDay[]) {
    const seen = new Set(entries.map(entry => entry.index));
    for (const { index, tasks } of entries) {
      const day = days[index];
      day.active++;
      if (seen.has(index - 1)) day.returned++;
      if (tasks > 0) day.finishers++;
      day.tasks += tasks;
    }
    for (const period of periods) {
      let active = false, prior = false, finished = false, comparable = false;
      for (const { index, tasks, first } of entries) {
        if (index > period.end || index < period.previousFrom) continue;
        if (index < period.from) {
          prior = true;
          // Today is in progress. Compare to yesterday at this instant,
          // but allow anyone active yesterday to count as returning.
          if (period.length !== 1 || first.getTime() <= now.getTime() - DAY) comparable = true;
        } else {
          active = true;
          if (tasks > 0) finished = true;
        }
      }
      if (active) period.active++;
      if (prior) period.baseline++;
      if (comparable) period.previous++;
      if (active && prior) period.returned++;
      if (finished) period.finishers++;
    }
  }

  function snapshot(firstEvent: Date | null, registrations: { _id: number; count: number }[]) {
    for (const row of registrations) days[row._id].signups = row.count;
    const firstDate = firstEvent?.toISOString().slice(0, 10) ?? null;
    const covered = (index: number) => firstDate !== null && days[index].date >= firstDate;
    return {
      generatedAt: now.toISOString(),
      firstDate,
      periods: periods.map(({ from, end, previousFrom, length, active, previous, baseline, returned, finishers }) => {
        const range = days.slice(from, end + 1);
        return {
          length, active, finishers,
          start: days[from].date,
          end: days[end].date,
          partial: !covered(from),
          previous: covered(previousFrom) ? previous : null,
          baseline: covered(previousFrom) ? baseline : null,
          returned: covered(previousFrom) ? returned : null,
          tasks: range.reduce((sum, day) => sum + day.tasks, 0),
          signups: range.reduce((sum, day) => sum + day.signups, 0),
        };
      }),
      trend: days.slice(1, HISTORY),
    };
  }

  return { addPlayer, snapshot };
}

export type UsageOverview = ReturnType<ReturnType<typeof overviewCounters>['snapshot']>;
