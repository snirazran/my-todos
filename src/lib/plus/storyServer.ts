import TaskModel from '@/lib/models/Task';
import { getZonedYMD } from '@/lib/utils';
import { loadEarnedPrizes, readPlusEarned } from './earned';
import { PLUS_PREVIEW_DAYS, type PlusPreviewState } from './preview';
import type { PlusStory } from './story';

const DAY_MS = 86_400_000;

type StoryUser = {
  _id?: unknown;
  plusEarned?: unknown;
  plusSubscription?: unknown;
  wardrobe?: { inventory?: Record<string, number> };
};
type Span = { from: number; to: number; days: number; since: string };

function storySpan(user: StoryUser, preview: PlusPreviewState, now: number): Span | null {
  if (preview.offer && preview.startedAt && preview.endsAt) {
    return {
      from: Date.parse(preview.startedAt), to: Math.min(now, Date.parse(preview.endsAt)),
      days: PLUS_PREVIEW_DAYS, since: `preview:${preview.startedAt}`,
    };
  }
  const sub = (user.plusSubscription ?? null) as { periodType?: string; startedAt?: string | null; expiresAt?: string | null } | null;
  if (sub?.periodType !== 'trial' || !sub.startedAt || !sub.expiresAt) return null;
  const from = Date.parse(sub.startedAt);
  const to = Date.parse(sub.expiresAt);
  if (!(to > from) || to > now) return null;
  return { from, to, days: Math.max(1, Math.round((to - from) / DAY_MS)), since: sub.startedAt };
}

async function goalsFinished(userId: string, { from, to }: Span, timezone: string) {
  const days = new Set<string>();
  for (let at = from; at < to; at += DAY_MS) days.add(getZonedYMD(new Date(at), timezone));
  days.add(getZonedYMD(new Date(to), timezone));
  const tasks = await TaskModel.find(
    { userId, isTutorial: { $ne: true }, completedDates: { $in: Array.from(days) } },
    { completedDates: 1, completedAtByDate: 1, _id: 0 },
  ).lean<Array<{ completedDates?: string[]; completedAtByDate?: Record<string, Date | string> }>>();
  return tasks.reduce((sum, { completedDates = [], completedAtByDate }) => sum + completedDates.filter((day) => {
    if (!days.has(day)) return false;
    const at = completedAtByDate?.[day];
    if (!at) return true;
    const time = new Date(at).getTime();
    return time >= from && time <= to;
  }).length, 0);
}

export async function loadPlusStory(user: StoryUser | null, preview: PlusPreviewState, timezone: string, now = Date.now()): Promise<PlusStory | null> {
  const span = user && storySpan(user, preview, now);
  if (!user || !span) return null;
  const earned = readPlusEarned(user.plusEarned);
  const mine = earned.since === span.since;
  const [goals, prizes] = await Promise.all([
    goalsFinished(String(user._id), span, timezone).catch(() => 0),
    mine ? loadEarnedPrizes(earned, user.wardrobe?.inventory) : [],
  ]);
  return {
    days: span.days, goals, prizes,
    flies: mine ? earned.flies : 0,
    prizeCount: mine ? (earned.tracked ? earned.prizes : earned.rareItems) : 0,
    saved: mine ? earned.saved : 0,
    uses: mine && earned.tracked ? earned.uses : [],
  };
}
