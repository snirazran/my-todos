/**
 * Insights keys include the AI prompt version. A new version may invalidate
 * the cached text, but it must not make the same recap eligible again.
 * Older clients still send ISO week numbers instead of the local start date.
 */
export function recapWeek(key: unknown): string | undefined {
  if (typeof key !== 'string') return;
  const match = /^(\d{4}-(?:\d{2}-\d{2}|W(?:0[1-9]|[1-4]\d|5[0-3])))-v\d+$/.exec(key);
  if (!match) return;
  const week = match[1];
  if (week.includes('W')) return week;
  const date = new Date(week + 'T00:00:00Z');
  if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === week) return week;
}
