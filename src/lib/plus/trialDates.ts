export type TrialPeriod = { unit: 'D' | 'W' | 'M' | 'Y'; count: number };

export const TRIAL_REMINDER_LEAD_MS = 48 * 60 * 60 * 1000;
const SHORTEST_NOTICE_MS = 12 * 60 * 60 * 1000;

export function trialEndsAt(trial: TrialPeriod, from: Date): Date {
  const end = new Date(from);
  if (trial.unit === 'D') end.setDate(end.getDate() + trial.count);
  else if (trial.unit === 'W') end.setDate(end.getDate() + trial.count * 7);
  else if (trial.unit === 'M') end.setMonth(end.getMonth() + trial.count);
  else end.setFullYear(end.getFullYear() + trial.count);
  return end;
}

export function trialReminderAt(end: Date): Date {
  return new Date(end.getTime() - TRIAL_REMINDER_LEAD_MS);
}

export function trialDates(trial: TrialPeriod, start: Date) {
  const end = trialEndsAt(trial, start);
  const reminder = trialReminderAt(end);
  return {
    end,
    reminder,
    hasReminder: reminder.getTime() - start.getTime() >= SHORTEST_NOTICE_MS,
  };
}
