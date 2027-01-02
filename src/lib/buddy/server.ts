import TaskBondModel, { type BuddyCreateParams } from '@/lib/models/TaskBond';
import TaskModel from '@/lib/models/Task';
import UserModel from '@/lib/models/User';
import { getZonedToday } from '@/lib/utils';
import { notifyFriendUpdate } from '@/lib/taskSync';

import { bumpQuestMetric } from '@/lib/quests/metrics';
import { loadFlyEconomyConfig, taskIncomeCap } from '@/lib/economy/config';
import {
  countPaidOccurrencesWhere,
  fliesGrantedOnDayWhere,
  paidOccurrencesOnDay,
  settleFlyGrant,
} from '@/lib/economy/ledger';
import { creditDuoWeek } from '@/lib/economy/socialRewards';
import { awardBuddyKeepsakes } from '@/lib/friends/pondServer';
import { forgetBonuses, rememberBonus } from '@/lib/bonus/inbox';
import type { Bonus } from '@/lib/bonus/types';
import { ONE_TIME_OCCURRENCE, isOneTimeParams } from '@/lib/buddy/bond';

const COMPLETION_PUSH_KEYS_KEPT = 60;

function dowYMD(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
function lastDayOfMonth(ymd: string): number {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
function addDaysYMD(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

/** Is `d` a scheduled occurrence for the shared repeat? (weekly + monthly exact; custom lenient.) */
function isScheduled(params: BuddyCreateParams, d: string): boolean {
  if (params.repeatRule) return true; // custom: lenient (any both-done day counts)
  if (params.repeat === 'monthly') {
    const anchorDom = params.dates?.[0] ? Number(params.dates[0].slice(8, 10)) : null;
    if (anchorDom == null) return false;
    const dom = Number(d.slice(8, 10));
    return dom === Math.min(anchorDom, lastDayOfMonth(d));
  }
  return (params.days ?? []).includes(dowYMD(d));
}

/**
 * Shared flame streak: consecutive scheduled occurrences since `activeSince`
 * (up to today) that BOTH completed. A missed *past* scheduled occurrence
 * resets it; today's not-yet-both-done occurrence doesn't break it.
 */
export function computeStreak(
  params: BuddyCreateParams,
  activeSince: string | null,
  today: string,
  both: Set<string>,
): { count: number; lastDate: string | null } {
  // A one-time goal has a single occurrence — there is no streak to keep.
  if (isOneTimeParams(params)) return { count: 0, lastDate: null };
  const start = activeSince ?? today;
  if (start > today) return { count: 0, lastDate: null };

  const occ: string[] = [];
  for (let d = start, i = 0; d <= today && i < 2000; d = addDaysYMD(d, 1), i++) {
    if (isScheduled(params, d)) occ.push(d);
  }

  let count = 0;
  let lastDate: string | null = null;
  for (let i = occ.length - 1; i >= 0; i--) {
    const d = occ[i];
    if (both.has(d)) {
      count++;
      if (!lastDate) lastDate = d;
    } else if (d < today) {
      break; // a past scheduled occurrence was missed
    }
  }
  return { count, lastDate };
}

/**
 * Pay one side of a shared completion, inside both buddy caps: what this pair
 * may pay in a day, and what all pairs together may pay in a day. Returns what
 * actually moved so the balance and the ledger can never disagree.
 */
async function settleBuddyBonus(args: {
  userId: string;
  bondId: string;
  date: string;
  today: string;
  amount: number;
}): Promise<number> {
  const config = await loadFlyEconomyConfig();
  const target = Math.max(0, Math.min(args.amount, config.buddy.bonusFlies));

  // Both caps count PAYOUTS, not flies: three a day across every pair, two a
  // day from any one pair. Counting flies would let a raised bonus quietly
  // raise the number of collusions a day too.
  const [dayPayouts, pairPayouts] = await Promise.all([
    paidOccurrencesOnDay(args.userId, args.today, 'buddy'),
    countPaidOccurrencesWhere(args.userId, args.today, 'buddy', {
      bondId: args.bondId,
    }),
  ]);
  const alreadyPaidThisOccurrence = await fliesGrantedOnDayWhere(
    args.userId,
    args.today,
    'buddy',
    { bondId: args.bondId, occurrenceDate: args.date },
  );
  const payoutAllowed =
    alreadyPaidThisOccurrence > 0 ||
    (dayPayouts < config.buddy.dailyPayouts &&
      pairPayouts < config.buddy.perPairDailyPayouts);

  // Whether the bonus also draws from the day's task-income budget is a config
  // call: task income is one shared wall when it's on, and buddy flies live
  // entirely outside it when it's off.
  const shared = config.buddy.countsTowardTaskIncome;
  const user = shared
    ? await UserModel.findById(args.userId)
        .select('wardrobe.flyDaily premiumUntil')
        .lean<{
          wardrobe?: { flyDaily?: { date?: string; earned?: number } };
          premiumUntil?: Date | string | null;
        } | null>()
    : null;
  const taskEarnedToday =
    user?.wardrobe?.flyDaily?.date === args.today
      ? user?.wardrobe?.flyDaily?.earned ?? 0
      : 0;
  const taskCap = shared
    ? taskIncomeCap(
        config,
        !!user?.premiumUntil && new Date(user.premiumUntil) > new Date(),
      )
    : Number.MAX_SAFE_INTEGER;

  const settlement = await settleFlyGrant({
    userId: args.userId,
    source: 'buddy',
    occurrenceKey: `${args.bondId}:${args.date}`,
    dayKey: args.today,
    targetAmount: payoutAllowed ? target : 0,
    capRemaining: shared ? Math.max(0, taskCap - taskEarnedToday) : undefined,
    skipBreaker: target === 0,
    meta: { bondId: args.bondId, occurrenceDate: args.date },
  });

  if (settlement.delta !== 0) {
    const update: Record<string, any> = {
      $inc: { 'wardrobe.flies': settlement.delta },
    };
    if (shared) {
      update.$inc['wardrobe.flyDaily.earned'] = settlement.delta;
      update.$set = { 'wardrobe.flyDaily.date': args.today };
    }
    await UserModel.updateOne({ _id: args.userId }, update);
  }
  return settlement.delta;
}

/**
 * Mirror a bonded task completion to the bond. When BOTH sides have completed
 * the same occurrence date, grant the shared bonus to both, inside the buddy
 * caps; reverse on uncomplete. Recomputes the shared streak and nudges the
 * partner's client.
 */
export async function handleBuddyCompletion(opts: {
  bondId: string;
  userId: string;
  date: string;
  completed: boolean;
  tz: string;
}): Promise<{ bonuses: Bonus[]; flies: number }> {
  const outcome: { bonuses: Bonus[]; flies: number } = { bonuses: [], flies: 0 };
  const { bondId, userId, date, completed, tz } = opts;
  const bond = await TaskBondModel.findOne({ bondId });
  if (!bond || bond.status !== 'active') return outcome;

  const isFrom = bond.fromUserId === userId;
  const partnerId = isFrom ? bond.toUserId : bond.fromUserId;

  // A one-time goal's two copies can sit on different days, so both sides book
  // the single shared occurrence under one key instead of their own date.
  const occurrence = isOneTimeParams(bond.createParams)
    ? ONE_TIME_OCCURRENCE
    : date;

  const mine = new Set(isFrom ? bond.completedFrom : bond.completedTo);
  if (completed) mine.add(occurrence);
  else mine.delete(occurrence);
  const mineList = Array.from(mine);
  if (isFrom) bond.completedFrom = mineList;
  else bond.completedTo = mineList;

  const fromSet = new Set(bond.completedFrom);
  const toSet = new Set(bond.completedTo);
  const bothNow = fromSet.has(occurrence) && toSet.has(occurrence);
  const alreadyBonused = bond.bonusAwardedDates.includes(occurrence);

  const loadBondTaskTags = () =>
    Promise.all([
      TaskModel.findOne({ userId, bondId })
        .select('id text tags')
        .lean<{ id: string; text?: string; tags?: string[] } | null>(),
      TaskModel.findOne({ userId: partnerId, bondId })
        .select('id text tags')
        .lean<{ id: string; text?: string; tags?: string[] } | null>(),
    ]);

  const bonusToday = getZonedToday(tz);

  if (completed && bothNow && !alreadyBonused) {
    const [myTask, partnerTask] = await loadBondTaskTags();
    const config = await loadFlyEconomyConfig();
    const [mineFlies, partnerFlies] = await Promise.all([
      settleBuddyBonus({
        userId,
        bondId,
        date: occurrence,
        today: bonusToday,
        amount: config.buddy.bonusFlies,
      }),
      settleBuddyBonus({
        userId: partnerId,
        bondId,
        date: occurrence,
        today: bonusToday,
        amount: config.buddy.bonusFlies,
      }),
      bumpQuestMetric({ userId, metric: 'buddy_task_completed', timezone: tz, tagIds: myTask?.tags ?? [] }),
      bumpQuestMetric({ userId: partnerId, metric: 'buddy_task_completed', timezone: tz, tagIds: partnerTask?.tags ?? [] }),
    ]);
    bond.bonusAwardedDates = [...bond.bonusAwardedDates, occurrence];
    const [mineDuo, partnerDuo] = await Promise.all([
      creditDuoWeek({ userId, bondId, dayKey: bonusToday }),
      creditDuoWeek({ userId: partnerId, bondId, dayKey: bonusToday }),
    ]).catch((error) => {
      console.error('Duo Week failed:', error);
      return [null, null];
    });
    outcome.flies = mineFlies;
    const remember = async (
      owner: string,
      task: { id: string; text?: string } | null,
      flies: number,
      duo: { weekKey: string; giftItemId: string } | null,
    ) => {
      const about = { taskId: task?.id, taskText: task?.text };
      const paid: Bonus[] = [];
      if (flies > 0) {
        paid.push(await rememberBonus(owner, { ...about, id: `buddy:${bondId}:${occurrence}`, kind: 'buddy', flies }));
      }
      if (duo) {
        paid.push(await rememberBonus(owner, {
          ...about, id: `duo:${bondId}:${duo.weekKey}`, kind: 'duo', flies: 0, giftItemId: duo.giftItemId,
        }));
      }
      return paid;
    };
    [outcome.bonuses] = await Promise.all([
      remember(userId, myTask, mineFlies, mineDuo),
      remember(partnerId, partnerTask, partnerFlies, partnerDuo),
    ]);
  } else if (!bothNow && alreadyBonused) {
    const [myTask, partnerTask] = await loadBondTaskTags();
    const [mineBack] = await Promise.all([
      settleBuddyBonus({
        userId,
        bondId,
        date: occurrence,
        today: bonusToday,
        amount: 0,
      }),
      settleBuddyBonus({
        userId: partnerId,
        bondId,
        date: occurrence,
        today: bonusToday,
        amount: 0,
      }),
      bumpQuestMetric({ userId, metric: 'buddy_task_completed', amount: -1, timezone: tz, tagIds: myTask?.tags ?? [] }),
      bumpQuestMetric({ userId: partnerId, metric: 'buddy_task_completed', amount: -1, timezone: tz, tagIds: partnerTask?.tags ?? [] }),
    ]);
    bond.bonusAwardedDates = bond.bonusAwardedDates.filter(
      (d) => d !== occurrence,
    );
    outcome.flies = mineBack;
    const taken = [`buddy:${bondId}:${occurrence}`];
    await Promise.all([forgetBonuses(userId, taken), forgetBonuses(partnerId, taken)]);
  }

  const both = new Set(Array.from(fromSet).filter((d) => toSet.has(d)));
  const today = getZonedToday(tz);
  bond.streak = computeStreak(bond.createParams, bond.activeSince ?? null, today, both);

  await bond.save();
  if (completed && bothNow) {
    await awardBuddyKeepsakes(bond).catch((error) => console.error('Buddy keepsake failed:', error));
  }
  void notifyFriendUpdate(partnerId);

  // Push the partner when I finish today's shared occurrence.
  if (completed && date === today) {
    void (async () => {
      const pushKey = `${occurrence}:${bothNow ? 'both' : userId}`;
      const claim = await TaskBondModel.updateOne(
        { bondId, completionPushKeys: { $ne: pushKey } },
        {
          $push: {
            completionPushKeys: { $each: [pushKey], $slice: -COMPLETION_PUSH_KEYS_KEPT },
          },
        },
      );
      if (claim.modifiedCount === 0) return;
      const partnerTask = await TaskModel.findOne({ userId: partnerId, bondId }).select('id').lean<{ id: string }>();
      if (!partnerTask) return;
      await UserModel.updateOne({
        _id: partnerId, 'notificationPrefs.enabled': true, 'notificationPrefs.buddyUpdates': { $ne: false },
      }, {
        $push: { 'notificationPrefs.buddyQueue': {
          $each: [{ id: partnerTask.id, date, at: new Date() }], $slice: -30,
        } },
      });
    })();
  }
  return outcome;
}

/**
 * Sever a buddy bond because `deleterId` deleted their copy of the shared task.
 * The partner keeps their task as a normal solo task (bond fields cleared).
 */
export async function severBond(bondId: string, deleterId: string) {
  const bond = await TaskBondModel.findOne({ bondId });
  if (!bond || bond.status === 'severed') return;
  const partnerId =
    bond.fromUserId === deleterId ? bond.toUserId : bond.fromUserId;
  bond.status = 'severed';
  bond.pendingRepeatChange = null;
  await bond.save();
  await TaskModel.updateMany(
    { bondId },
    { $unset: { bondId: '', buddyUserId: '' } },
  );
  void notifyFriendUpdate(partnerId);
}
