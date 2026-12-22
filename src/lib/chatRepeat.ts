export const repeatKeys = ['every_2_days', 'every_2_weeks', 'monthly', 'yearly'] as const;
export type RepeatKey = (typeof repeatKeys)[number];

export const repeatRules: Record<RepeatKey, { freq: 'daily' | 'weekly' | 'monthly'; interval: number }> = {
  every_2_days: { freq: 'daily', interval: 2 },
  every_2_weeks: { freq: 'weekly', interval: 2 },
  monthly: { freq: 'monthly', interval: 1 },
  yearly: { freq: 'monthly', interval: 12 },
};
