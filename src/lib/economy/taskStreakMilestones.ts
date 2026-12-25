import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import { isPremiumUser } from '@/lib/quests/engine';
import {
  grantShields,
  loadShieldConfig,
  persistShieldState,
  readShieldState,
} from '@/lib/shields/engine';
import { milestonesUpTo, type StreakMilestone } from '@/lib/flyValue';
import { rememberBonus } from '@/lib/bonus/inbox';
import type { Bonus, StreakBonusAhead, StreakStop } from '@/lib/bonus/types';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { loadFlyEconomyConfig, type FlyEconomyConfig } from './config';
import { fliesGrantedOnDay, settleFlyGrant } from './ledger';
import FlyLedgerModel from '@/lib/models/FlyLedger';

export type QueuedMilestone = {
  key: string;
  groupKey: string;
  taskId: string;
  taskText: string;
  day: number;
  queuedAt: Date | string;
};

export type MilestoneResult = {
  paid: Bonus | null;
  /** Milestones that landed while the day's payout was already spent. */
  queued: StreakMilestone[];
};

/** Sibling docs of one repeat share a streak, so they share its milestones. */
export function streakGroupKey(task: {
  id: string;
  repeatGroupId?: string | null;
  habitKey?: string | null;
}) {
  return task.habitKey || task.repeatGroupId || `solo:${task.id}`;
}

const milestoneKey = (groupKey: string, day: number) =>
  `${groupKey}:day${day}`;

function repeatOf(config: FlyEconomyConfig) {
  return {
    everyDays: config.taskStreak.repeatEveryDays,
    flies: config.taskStreak.repeatFlies,
    giftItemId: config.taskStreak.repeatGiftItemId,
    shields: config.taskStreak.repeatShields,
  };
}

const STOPS_SHOWN = 4;

export function streakStops(day: number, config: FlyEconomyConfig): StreakStop[] {
  const repeat = repeatOf(config);
  const reach = day + Math.max(0, repeat.everyDays) * STOPS_SHOWN;
  const longest = Math.max(
    reach,
    ...config.taskStreak.milestones.map((milestone) => milestone.atDays),
  );
  const stops = milestonesUpTo(longest, config.taskStreak.milestones, repeat);
  const at = Math.max(0, stops.findIndex((stop) => stop.atDays >= day));
  const from = Math.max(0, Math.min(at - 2, stops.length - STOPS_SHOWN));
  return stops.slice(from, from + STOPS_SHOWN).map((stop) => ({
    day: stop.atDays,
    flies: stop.flies,
    gift: !!stop.giftItemId,
  }));
}

export async function streakBonusesAhead(args: {
  userId: string;
  dayKey: string;
  queue: QueuedMilestone[];
  rows: { taskId: string; groupKey: string; streak: number }[];
}): Promise<Map<string, StreakBonusAhead>> {
  const ahead = new Map<string, StreakBonusAhead>();
  const config = await loadFlyEconomyConfig();
  const candidates = args.rows.flatMap((row) => {
    const reached = milestonesUpTo(row.streak, config.taskStreak.milestones, repeatOf(config));
    const last = reached[reached.length - 1];
    return last?.atDays === row.streak ? [{ ...row, reached, last }] : [];
  });
  if (!candidates.length) return ahead;

  const queued = new Set(args.queue.map(({ key }) => key));
  if (queued.size) return ahead;
  const [paid, paidToday] = await Promise.all([
    paidMilestoneKeys(
      args.userId,
      candidates.flatMap(({ groupKey, reached }) =>
        reached.map(({ atDays }) => milestoneKey(groupKey, atDays)),
      ),
    ),
    milestonesPaidToday(args.userId, args.dayKey),
  ]);
  if (paidToday >= config.taskStreak.milestonesPerDay) return ahead;

  for (const { taskId, groupKey, reached, last } of candidates) {
    const next = reached.find(({ atDays }) => !paid.has(milestoneKey(groupKey, atDays)));
    if (next !== last) continue;
    ahead.set(taskId, { day: last.atDays, flies: last.flies, gift: !!last.giftItemId });
  }
  return ahead;
}

async function paidMilestoneKeys(
  userId: string,
  keys: string[],
): Promise<Set<string>> {
  if (keys.length === 0) return new Set();
  await connectMongo();
  const rows = await FlyLedgerModel.find(
    { userId, source: 'task_streak', occurrenceKey: { $in: keys } },
    { occurrenceKey: 1 },
  ).lean<{ occurrenceKey: string }[]>();
  return new Set(rows.map((row) => row.occurrenceKey));
}

async function milestonesPaidToday(userId: string, dayKey: string) {
  await connectMongo();
  return FlyLedgerModel.countDocuments({
    userId,
    source: 'task_streak',
    dayKey,
    amount: { $gt: 0 },
  });
}

/**
 * Hand over one milestone: its flies, its gift and any Lily Pads. The ledger
 * row is the record that this task has had this milestone, so a streak that
 * breaks and climbs back to 30 never sells the same milestone twice.
 */
async function payMilestone(args: {
  userId: string;
  groupKey: string;
  taskId: string;
  taskText: string;
  milestone: StreakMilestone;
  dayKey: string;
  config: FlyEconomyConfig;
}): Promise<Bonus | null> {
  const { userId, groupKey, taskId, taskText, milestone, dayKey, config } = args;

  const settlement = await settleFlyGrant({
    userId,
    source: 'task_streak',
    occurrenceKey: milestoneKey(groupKey, milestone.atDays),
    dayKey,
    targetAmount: Math.max(0, milestone.flies),
    meta: {
      taskId,
      groupKey,
      milestoneDay: milestone.atDays,
      giftItemId: milestone.giftItemId,
      shields: milestone.shields ?? 0,
    },
  });
  if (settlement.delta <= 0 && settlement.paidBefore > 0) return null;

  const update: Record<string, any> = {};
  if (settlement.delta > 0) {
    update.$inc = { 'wardrobe.flies': settlement.delta };
  }
  if (milestone.giftItemId) {
    update.$inc = {
      ...(update.$inc ?? {}),
      [`wardrobe.inventory.${milestone.giftItemId}`]: 1,
    };
    update.$addToSet = { 'wardrobe.unseenItems': milestone.giftItemId };
  }
  if (Object.keys(update).length > 0) {
    await UserModel.updateOne({ _id: userId }, update);
  }

  const shields = Math.max(0, Math.floor(milestone.shields ?? 0));
  if (shields > 0) {
    const [user, shieldConfig] = await Promise.all([
      UserModel.findById(userId).select('quests premiumUntil').lean(),
      loadShieldConfig(),
    ]);
    if (user) {
      await persistShieldState(
        userId,
        grantShields(
          readShieldState(user),
          shieldConfig,
          isPremiumUser(user as any),
          shields,
        ),
      );
    }
  }

  void recordAnalyticsEvent({
    userId,
    name: 'fly_earned',
    properties: {
      source: 'task_streak_milestone',
      fly_amount: settlement.delta,
      streak_length: milestone.atDays,
    },
  }).catch(() => {});

  return rememberBonus(userId, {
    id: `streak:${milestoneKey(groupKey, milestone.atDays)}`,
    kind: 'streak',
    taskId,
    taskText,
    day: milestone.atDays,
    flies: settlement.delta,
    giftItemId: milestone.giftItemId,
    shields,
    stops: streakStops(milestone.atDays, config),
  });
}

async function readQueue(userId: string): Promise<QueuedMilestone[]> {
  await connectMongo();
  const user = await UserModel.findById(userId)
    .select('taskStreakQueue')
    .lean<{ taskStreakQueue?: QueuedMilestone[] } | null>();
  return user?.taskStreakQueue ?? [];
}

/**
 * Pay the oldest queued milestone, if the day still has a payout to give.
 * Called on every completion and on the day's first task fetch, so a queue
 * built up on a busy Sunday drains itself one day at a time without a cron.
 */
export async function drainTaskStreakQueue(args: {
  userId: string;
  dayKey: string;
  queue?: QueuedMilestone[];
}): Promise<Bonus | null> {
  const config = await loadFlyEconomyConfig();
  const queue = args.queue ?? (await readQueue(args.userId));
  if (queue.length === 0) return null;
  if ((await milestonesPaidToday(args.userId, args.dayKey)) >= config.taskStreak.milestonesPerDay) {
    return null;
  }

  const [next, ...rest] = [...queue].sort(
    (a, b) =>
      new Date(a.queuedAt).getTime() - new Date(b.queuedAt).getTime() ||
      a.day - b.day,
  );

  // Drop it from the queue first: a payout that fails is better lost than paid
  // twice, and the ledger would refuse the second attempt anyway.
  const removed = await UserModel.updateOne(
    { _id: args.userId, 'taskStreakQueue.key': next.key },
    { $pull: { taskStreakQueue: { key: next.key } } },
  );
  if (removed.modifiedCount === 0) return null;
  void rest;

  const milestone =
    config.taskStreak.milestones.find((m) => m.atDays === next.day) ??
    milestonesUpTo(next.day, config.taskStreak.milestones, repeatOf(config)).find(
      (m) => m.atDays === next.day,
    );
  if (!milestone) return null;

  return payMilestone({
    userId: args.userId,
    groupKey: next.groupKey,
    taskId: next.taskId,
    taskText: next.taskText,
    milestone,
    dayKey: args.dayKey,
    config,
  });
}

/**
 * Settle the milestones a task's streak has reached. At most one is paid a day
 * across every task; the rest queue for tomorrow. The cap is the anti-farm
 * guard and is invisible to anyone completing a normal number of habits.
 */
export async function creditTaskStreakMilestones(args: {
  userId: string;
  groupKey: string;
  taskId: string;
  taskText: string;
  streak: number;
  dayKey: string;
}): Promise<MilestoneResult> {
  const config = await loadFlyEconomyConfig();
  const reached = milestonesUpTo(
    args.streak,
    config.taskStreak.milestones,
    repeatOf(config),
  );
  if (reached.length === 0) {
    return { paid: await drainTaskStreakQueue(args), queued: [] };
  }

  const queue = await readQueue(args.userId);
  const queuedKeys = new Set(queue.map((entry) => entry.key));
  const paidKeys = await paidMilestoneKeys(
    args.userId,
    reached.map((milestone) => milestoneKey(args.groupKey, milestone.atDays)),
  );

  const outstanding = reached.filter((milestone) => {
    const key = milestoneKey(args.groupKey, milestone.atDays);
    return !paidKeys.has(key) && !queuedKeys.has(key);
  });

  if (outstanding.length === 0) {
    return { paid: await drainTaskStreakQueue({ ...args, queue }), queued: [] };
  }

  const alreadyPaidToday = await milestonesPaidToday(args.userId, args.dayKey);
  let payoutsLeft = Math.max(
    0,
    config.taskStreak.milestonesPerDay - alreadyPaidToday,
  );

  let paid: Bonus | null = null;
  const toQueue: QueuedMilestone[] = [];
  const queued: StreakMilestone[] = [];

  for (const milestone of outstanding) {
    if (payoutsLeft > 0) {
      paid = await payMilestone({
        userId: args.userId,
        groupKey: args.groupKey,
        taskId: args.taskId,
        taskText: args.taskText,
        milestone,
        dayKey: args.dayKey,
        config,
      });
      if (paid) payoutsLeft -= 1;
      continue;
    }
    queued.push(milestone);
    toQueue.push({
      key: milestoneKey(args.groupKey, milestone.atDays),
      groupKey: args.groupKey,
      taskId: args.taskId,
      taskText: args.taskText,
      day: milestone.atDays,
      queuedAt: new Date(),
    });
  }

  if (toQueue.length > 0) {
    await UserModel.updateOne(
      { _id: args.userId },
      { $push: { taskStreakQueue: { $each: toQueue, $slice: -200 } } },
    );
  }

  return { paid, queued };
}
