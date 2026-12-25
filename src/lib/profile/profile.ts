import type { FrogTraitId, FrogTraits } from '@/lib/frogTraits';
import { FROG_TRAITS } from '@/lib/frogTraits';
import type { ReceivedSticker, Sticker } from '@/lib/friends/gifts';
import { STICKERS } from '@/lib/friends/gifts';
import type { ShownBadge } from '@/lib/friends/badge';
import type { EarnedKeepsake, KeepsakeId } from '@/lib/friends/social';
import type { ItemDef } from '@/lib/skins/catalog';
import {
  daysBetweenYMD,
  dowFromYMD,
  shiftYMD,
  startOfWeekYMD,
  type WeekStartDay,
} from '@/lib/weekStart';

export type DayCount = { date: string; tasks: number; focusSeconds: number };

export type StickerRecord = { count: number; from: string; at: number };
export type StickerBook = Partial<Record<Sticker['id'], StickerRecord>>;
export type CollectedSticker = StickerRecord & { id: Sticker['id'] };

export type ShowcaseItem = Pick<ItemDef, 'id' | 'name' | 'slot' | 'rarity' | 'riveIndex'> & {
  favorite?: boolean;
};

export type PondCell = {
  date: string;
  week: number;
  day: number;
  tasks: number;
  size: 0 | 1 | 2 | 3;
  bloom: boolean;
};

export type PondStory = {
  daysTogether: number;
  daysShown: number;
  weeks: number;
  cells: PondCell[];
  months: { week: number; label: string }[];
  bestDay: { date: string; tasks: number } | null;
  bestWeekday: number | null;
  growth: { before: number; now: number } | null;
};

export type ProfileStory = {
  today: string;
  pond: PondStory;
  topTag: { name: string; color: string; tasks: number } | null;
  bestLeague: { index: number; label: string } | null;
  tickets: number;
  storiesHeard: number;
  stickers: CollectedSticker[];
  memories: EarnedKeepsake[];
  badge: ShownBadge | null;
  memoryId: KeepsakeId | null;
  traits: FrogTraits;
  closet: { owned: number; showcase: ShowcaseItem[] };
  plusEarned: { flies: number; rareItems: number } | null;
};

export const POND_MIN_WEEKS = 12;
export const POND_MAX_WEEKS = 17;
const GROWTH_WINDOW_DAYS = 28;
const GROWTH_MIN_RATIO = 1.15;
const WEEKDAY_MIN_DAYS = 28;
const WEEKDAY_MIN_TASKS = 20;
const BLOOM_MIN_TASKS = 3;

const perDay = (tasks: number) => Math.round((tasks / GROWTH_WINDOW_DAYS) * 10) / 10;

export function buildPondStory(args: {
  days: DayCount[];
  joined: string;
  today: string;
  weekStartsOn: WeekStartDay;
}): PondStory {
  const { today, weekStartsOn } = args;
  const active = args.days
    .filter((day) => day.date <= today && (day.tasks > 0 || day.focusSeconds > 0))
    .sort((a, b) => a.date.localeCompare(b.date));
  const joined = args.joined <= today ? args.joined : today;
  const start = active.length && active[0].date < joined ? active[0].date : joined;
  const daysTogether = daysBetweenYMD(joined, today) + 1;

  const currentWeek = startOfWeekYMD(today, weekStartsOn);
  const ageWeeks = daysBetweenYMD(startOfWeekYMD(start, weekStartsOn), currentWeek) / 7 + 1;
  const weeks = Math.min(POND_MAX_WEEKS, Math.max(POND_MIN_WEEKS, ageWeeks));
  const firstWeek = shiftYMD(currentWeek, -7 * (Math.min(weeks, ageWeeks) - 1));

  const byDate = new Map(active.map((day) => [day.date, day]));
  const counts = active.map((day) => day.tasks).filter((tasks) => tasks > 0).sort((a, b) => a - b);
  const bloomAt = Math.max(BLOOM_MIN_TASKS, counts[Math.floor(counts.length * 0.9)] ?? 0);

  const cells: PondCell[] = [];
  const months: PondStory['months'] = [];
  for (let week = 0; week < weeks; week += 1) {
    const weekStart = shiftYMD(firstWeek, week * 7);
    const label = new Date(`${weekStart}T12:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      timeZone: 'UTC',
    });
    if (weekStart <= today && label !== months[months.length - 1]?.label) {
      months.push({ week, label });
    }
    for (let day = 0; day < 7; day += 1) {
      const date = shiftYMD(weekStart, day);
      if (date < start || date > today) continue;
      const entry = byDate.get(date);
      const tasks = entry?.tasks ?? 0;
      cells.push({
        date,
        week,
        day,
        tasks,
        size: !entry ? 0 : tasks >= bloomAt || tasks >= 4 ? 3 : tasks >= 2 ? 2 : 1,
        bloom: tasks >= bloomAt,
      });
    }
  }
  if (months.length > 1 && months[1].week - months[0].week < 2) months.shift();

  const best = active.reduce<DayCount | null>(
    (top, day) => (day.tasks > (top?.tasks ?? 1) ? day : top),
    null,
  );

  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  active.forEach((day) => { weekdays[dowFromYMD(day.date)] += day.tasks; });
  const ranked = weekdays.map((tasks, index) => ({ tasks, index })).sort((a, b) => b.tasks - a.tasks);
  const total = weekdays.reduce((sum, tasks) => sum + tasks, 0);
  const bestWeekday =
    daysTogether >= WEEKDAY_MIN_DAYS && total >= WEEKDAY_MIN_TASKS && ranked[0].tasks > ranked[1].tasks
      ? ranked[0].index
      : null;

  const sumBetween = (from: string, to: string) =>
    active.reduce((sum, day) => (day.date >= from && day.date <= to ? sum + day.tasks : sum), 0);
  let growth: PondStory['growth'] = null;
  if (daysTogether >= GROWTH_WINDOW_DAYS * 2) {
    const before = perDay(sumBetween(joined, shiftYMD(joined, GROWTH_WINDOW_DAYS - 1)));
    const now = perDay(sumBetween(shiftYMD(today, 1 - GROWTH_WINDOW_DAYS), today));
    if (before > 0 && now >= before * GROWTH_MIN_RATIO) growth = { before, now };
  }

  return {
    daysTogether,
    daysShown: active.length,
    weeks,
    cells,
    months,
    bestDay: best ? { date: best.date, tasks: best.tasks } : null,
    bestWeekday,
    growth,
  };
}

export const ALBUM_DAYS = 7;
const DAY_MS = 86_400_000;

export function stickerDaysLeft(at: number, now: number) {
  return Math.min(ALBUM_DAYS, Math.max(0, Math.ceil((at + ALBUM_DAYS * DAY_MS - now) / DAY_MS)));
}

const STICKER_IDS = new Set<string>(STICKERS.map((sticker) => sticker.id));

export function readStickerBook(book: unknown): CollectedSticker[] {
  if (!book || typeof book !== 'object') return [];
  return Object.entries(book as Record<string, Partial<StickerRecord> | null>)
    .flatMap(([id, entry]) => {
      const count = Math.floor(Number(entry?.count) || 0);
      if (!STICKER_IDS.has(id) || count < 1) return [];
      return [{
        id: id as Sticker['id'],
        count,
        from: typeof entry?.from === 'string' ? entry.from : 'A friend',
        at: Number(entry?.at) || 0,
      }];
    })
    .sort((a, b) => b.at - a.at);
}

export function missingFromBook(
  live: Pick<ReceivedSticker, 'sticker' | 'from' | 'expiresAt'>[],
  book: unknown,
  lifetime: number,
): StickerBook {
  const known = new Set(readStickerBook(book).map((entry) => entry.id));
  const missing: StickerBook = {};
  live.forEach(({ sticker, from, expiresAt }) => {
    if (known.has(sticker) || !STICKER_IDS.has(sticker)) return;
    missing[sticker] = { count: (missing[sticker]?.count ?? 0) + 1, from, at: expiresAt - lifetime };
  });
  return missing;
}

export const TRAIT_WORD: Record<FrogTraitId, string> = {
  curiosity: 'Curious',
  resilience: 'Resilient',
  compassion: 'Kind',
  logic: 'Clever',
  confidence: 'Brave',
  security: 'Calm',
};

export function rankedTraits(traits: FrogTraits) {
  return FROG_TRAITS
    .map((trait) => ({ ...trait, value: Math.max(0, Number(traits[trait.id]) || 0) }))
    .filter((trait) => trait.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function characterTitle(traits: FrogTraits) {
  const [first, second] = rankedTraits(traits);
  if (!first) return null;
  if (!second) return TRAIT_WORD[first.id];
  return `${TRAIT_WORD[first.id]} & ${TRAIT_WORD[second.id].toLowerCase()}`;
}
