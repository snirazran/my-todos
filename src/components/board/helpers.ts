// components/board/helpers.ts

import { useUIStore } from '@/lib/uiStore';
import { normalizeWeekStart, type WeekStartDay } from '@/lib/weekStart';

export type Task = {
  id: string;
  text: string;
  order: number;
  /** provided by /api/tasks?view=board */
  type?: 'weekly' | 'regular' | 'backlog';
  completed?: boolean;
  tags?: string[];
  sectionId?: string | null;
  notes?: string;
  checklist?: { id: string; text: string; done: boolean }[];
  repeatMode?:
    | 'none'
    | 'daily'
    | 'weekdays'
    | 'weekend'
    | 'weekly'
    | 'monthly'
    | 'custom';
  repeatGroupId?: string;
  repeatStartDate?: string;
  repeatEndDate?: string;
  repeatDayOfMonth?: number;
  repeatRule?: {
    freq: 'daily' | 'weekly' | 'monthly';
    interval: number;
    byWeekday?: number[];
    byMonthday?: number[];
    nthWeekday?: { nth: number; weekday: number };
  };
  dayOfWeek?: number;
  completedDates?: string[];
  /** Rule date this occurrence was moved from, when it was moved to another day. */
  movedFrom?: string;
  /** Consecutive-completion streak for a repeating task, as of today. */
  streak?: number;
  /** Flies ticking this row would pay right now, streak rate included. */
  flyWorth?: number;
  frogodoroSession?: {
    date: string;
    focusTime: number;
    breakTime: number;
  } | null;
  calendarEventId?: string;
  startTime?: string;
  endTime?: string;
  reminder?: string;
  /** Practice card seeded by the planner tour. */
  isTutorial?: boolean;
  savedAt?: string;
};

// Display has 7 weekday columns + 1 “Later” column at index 7
export type DisplayDay = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
// API uses Sunday..Saturday (0..6) and -1 for “Later”
export type ApiDay = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DAYS = 8 as const;

// The user's own choice, from Settings. Read at call time so switching it
// takes effect without a reload; the env var is only the pre-login default.
export const WEEK_START = (): 'sunday' | 'monday' =>
  currentWeekStart() === 1 ? 'monday' : 'sunday';

// Labels for real days (0..6) in API order (Sun..Sat)
export const englishDays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

// UI order (display index -> api day 0..6)
const SUNDAY_FIRST: ReadonlyArray<Exclude<ApiDay, -1>> = [0, 1, 2, 3, 4, 5, 6];
const MONDAY_FIRST: ReadonlyArray<Exclude<ApiDay, -1>> = [1, 2, 3, 4, 5, 6, 0];

function currentWeekStart(): WeekStartDay {
  if (typeof window === 'undefined') {
    return normalizeWeekStart(
      process.env.NEXT_PUBLIC_WEEK_START === 'monday' ? 1 : 0,
    );
  }
  return normalizeWeekStart(useUIStore.getState().weekStartsOn);
}

/**
 * Weekday columns in the user's reading order. A function, not a constant —
 * a constant would freeze whichever value was live when the module first
 * loaded, so changing the setting would need a reload.
 */
export const weekOrder = (): ReadonlyArray<Exclude<ApiDay, -1>> =>
  currentWeekStart() === 1 ? MONDAY_FIRST : SUNDAY_FIRST;

/** @deprecated Call `weekOrder()` — this snapshots the value at import time. */
export const WEEK_ORDER = SUNDAY_FIRST;

// --- Mapping helpers ---

/** UI/display day index (0..6, 7=Later) -> API day (-1 for Later, else 0..6) */
export const apiDayFromDisplay = (
  displayDay: DisplayDay,
  order: ReadonlyArray<Exclude<ApiDay, -1>> = weekOrder(),
): ApiDay => (displayDay === 7 ? -1 : order[displayDay]);

/** API day (0..6, -1=Later) -> UI/display index (0..6, 7=Later) */
export const displayDayFromApi = (
  apiDay: ApiDay,
  order: ReadonlyArray<Exclude<ApiDay, -1>> = weekOrder(),
): DisplayDay => (apiDay === -1 ? 7 : (order.indexOf(apiDay) as DisplayDay));

/** Label for a weekday display index (0..6). For index 7, use your own EXTRA label. */
export const labelForDisplayDay = (
  displayDay: Exclude<DisplayDay, 7>,
  order: ReadonlyArray<Exclude<ApiDay, -1>> = weekOrder(),
): string => englishDays[order[displayDay]];

/** Today as UI/display index (0..6) using provided order */
export const todayDisplayIndex = (
  order: ReadonlyArray<Exclude<ApiDay, -1>> = weekOrder(),
): Exclude<DisplayDay, 7> => {
  const apiToday = new Date().getDay() as Exclude<ApiDay, -1>; // 0..6 Sun..Sat
  return order.indexOf(apiToday) as Exclude<DisplayDay, 7>;
};

// --- Date-keyed helpers (planner date slider) ---

const PAD = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in local time. */
export const ymd = (d: Date): string =>
  `${d.getFullYear()}-${PAD(d.getMonth() + 1)}-${PAD(d.getDate())}`;

/** Parse YYYY-MM-DD as local-midnight Date. */
export const parseYmd = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** Add `n` days to a YYYY-MM-DD. */
export const addDays = (s: string, n: number): string => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

/** Strict day-letter for a YYYY-MM-DD (M T W T F S S in week-start order). */
export const dayLetterFromYmd = (s: string): string => {
  const dow = parseYmd(s).getDay(); // 0=Sun..6=Sat
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dow];
};

/** Short month label e.g. "May". */
export const shortMonth = (s: string): string => {
  return parseYmd(s).toLocaleString('en-US', { month: 'short' });
};

/** Long month label e.g. "May 2026". */
export const longMonthYear = (s: string): string => {
  return parseYmd(s).toLocaleString('en-US', { month: 'long', year: 'numeric' });
};

/** Compare two YYYY-MM-DD lexically (works because zero-padded). */
export const cmpYmd = (a: string, b: string): number =>
  a < b ? -1 : a > b ? 1 : 0;

/** Today as YYYY-MM-DD (local). */
export const todayYmd = (): string => ymd(new Date());

/**
 * Friendly label for a date relative to today, e.g. "today", "tomorrow",
 * "yesterday", or "Fri, Jun 12" for anything further out.
 */
export const relativeDayLabel = (s: string): string => {
  const today = todayYmd();
  if (s === today) return 'today';
  if (s === addDays(today, 1)) return 'tomorrow';
  if (s === addDays(today, -1)) return 'yesterday';
  const d = parseYmd(s);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};

// DnD ids (use display day index)
export const draggableIdFor = (displayDay: DisplayDay, taskId: string) =>
  `${taskId}__d${displayDay}`;
