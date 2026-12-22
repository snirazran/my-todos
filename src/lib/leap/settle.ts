import UserModel from '@/lib/models/User';
import LeapWeekModel, { type LeapWeekDoc } from '@/lib/models/LeapWeek';
import type { TaskDoc } from '@/lib/models/Task';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { readShieldState } from '@/lib/shields/engine';
import { shiftYMD, type WeekStartDay } from '@/lib/weekStart';
import { leapWeekPlace } from './board';
import { claimLeapChest } from './chest';
import { recordMark } from './marks';
import { placeFlies } from './place';
import { grantLeapRewards } from './rewards';
import { clampLeague, readLeapState, type LeapState } from './state';
import { readLeapWeek, weekKeyFor } from './week';
import { leagueAfterWeek, markTargets, marksMet } from './targets';
import type {
  LeapConfigView,
  LeapMarkId,
  LeapPlace,
  LeapWeekOutcome,
  LeapWeekResult,
} from './types';

const MAX_WEEKS_PER_SETTLE = 26;
const PLAYED_OUTCOMES: LeapWeekOutcome[] = ['up', 'top', 'stay', 'covered', 'down'];

async function payLeapPlace(args: {
  userId: string;
  weekKey: string;
  league: number;
  leagueLabel: string;
  hopKeys: string[];
  dayKey: string;
  isPremium: boolean;
}): Promise<LeapPlace | null> {
  const { userId, weekKey, league, leagueLabel, hopKeys, dayKey, isPremium } = args;
  const { rank, frogs } = await leapWeekPlace({ userId, weekKey, league, hopKeys });
  const amount = placeFlies(rank, frogs);
  if (!amount) return null;
  const granted = await grantLeapRewards({
    userId,
    rewards: [{ type: 'FLIES', amount }],
    occurrenceKey: `leap:place:${weekKey}`,
    dayKey,
    isPremium,
    meta: { place: true, rank, weekKey, league: leagueLabel },
  });
  return granted.fliesGranted > 0 ? { rank, flies: granted.fliesGranted } : null;
}

export async function settleLeapWeeks(args: {
  userId: string;
  config: LeapConfigView;
  state: LeapState;
  tasks: TaskDoc[];
  todayKey: string;
  currentWeek: string;
  weekStartsOn: WeekStartDay;
  timezone: string;
  isPremium: boolean;
}): Promise<LeapState> {
  const { userId, config, tasks, currentWeek, weekStartsOn, timezone, isPremium } =
    args;
  const original = args.state;
  const lastWeek = shiftYMD(currentWeek, -7);
  if (!original.settledThrough) return original;
  const anchor = weekKeyFor(original.settledThrough, weekStartsOn);
  if (anchor >= lastWeek) return original;

  let first = shiftYMD(anchor, 7);
  const span = Math.round(
    (Date.parse(`${lastWeek}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) /
      (7 * 86_400_000),
  );
  if (span >= MAX_WEEKS_PER_SETTLE) {
    first = shiftYMD(lastWeek, -7 * (MAX_WEEKS_PER_SETTLE - 1));
  }

  const claim = await UserModel.updateOne(
    { _id: userId, 'quests.leap.settledThrough': original.settledThrough },
    { $set: { 'quests.leap.settledThrough': lastWeek } },
  );
  if (claim.modifiedCount === 0) {
    const fresh = await UserModel.findById(userId).select('quests').lean();
    return readLeapState(fresh) ?? original;
  }

  const state: LeapState = { ...original, league: clampLeague(config, original.league), settledThrough: lastWeek };
  let result: LeapWeekResult | null = null;
  let weeksSettled = 0;
  const newItemIds: string[] = [];
  const newBackgroundIds: string[] = [];
  let newFlies = 0;
  const weekDocs = await LeapWeekModel.find({
    userId,
    weekKey: { $gte: first, $lte: lastWeek },
  }).lean<LeapWeekDoc[]>();
  const docByWeek = new Map(weekDocs.map((doc) => [doc.weekKey, doc]));
  let played = await LeapWeekModel.countDocuments({
    userId,
    weekKey: { $lt: first },
    outcome: { $in: PLAYED_OUTCOMES },
  });

  for (let week = first; week <= lastWeek; week = shiftYMD(week, 7)) {
    const settleDay = shiftYMD(week, 7);
    const existing = docByWeek.get(week) ?? null;
    const ledger = readLeapWeek({
      tasks,
      weekKey: week,
      weekStartsOn,
      todayKey: settleDay,
      timezone,
      bankedKeys: existing?.hopKeys ?? [],
    });
    if (ledger.scheduled === 0 && !existing) continue;

    const weekDoc =
      existing ??
      (await LeapWeekModel.findOneAndUpdate(
        { userId, weekKey: week },
        { $setOnInsert: { league: state.league } },
        { upsert: true, new: true },
      ).lean<LeapWeekDoc>());

    const settledItemIds: string[] = [];
    const settledBackgroundIds: string[] = [];
    let settledFlies = 0;
    const targets = markTargets(
      config,
      clampLeague(config, weekDoc?.league ?? state.league),
    );
    const met = marksMet(targets, ledger.hops);
    const paidMarks = new Set<LeapMarkId>(weekDoc?.marks ?? []);
    for (const id of met) {
      if (paidMarks.has(id) || !weekDoc?._id) continue;
      const recorded = await recordMark({
        userId,
        weekDocId: weekDoc._id,
        weekKey: week,
        id,
        league: weekDoc.league ?? state.league,
        hops: ledger.hops,
        scheduled: ledger.scheduled,
      });
      if (recorded && id === 'leap') weekDoc.landedAt = new Date();
    }
    if (weekDoc?._id && weekDoc.landedAt) {
      const chest = await claimLeapChest({
        userId,
        config,
        weekDoc,
        fallbackLeague: state.league,
        isPremium,
        dayKey: args.todayKey,
        auto: true,
      });
      settledFlies += chest.fliesGranted;
      settledItemIds.push(...chest.grantedItemIds);
      settledBackgroundIds.push(...chest.grantedBackgroundIds);
    }
    const leagueBefore = state.league;
    const bestBefore = state.bestLeague;

    const goalMet = paidMarks.has('leap') || met.includes('leap');
    const { progress, outcome, league, leagueWeeks } = leagueAfterWeek(
      config, leagueBefore, state.leagueWeeks, goalMet, ledger.hops,
    );
    if (goalMet) state.landed += 1;
    const boardLeague = weekDoc?.league ?? leagueBefore;
    const place = goalMet
      ? await payLeapPlace({
          userId,
          weekKey: week,
          league: boardLeague,
          leagueLabel: config.leagues[clampLeague(config, boardLeague)]?.label ?? '',
          hopKeys: ledger.hopKeys,
          dayKey: args.todayKey,
          isPremium,
        }).catch(() => null)
      : null;
    state.leagueWeeks = leagueWeeks;
    state.league = league;

    if (state.league > state.bestLeague) {
      state.bestLeague = state.league;
      void recordAnalyticsEvent({
        userId,
        name: 'leap_lily_reached',
        properties: {
          lily: config.leagues[state.league]?.label ?? '',
          league: state.league,
          is_premium: isPremium,
        },
      }).catch(() => {});
    }

    if (weekDoc?._id) {
      await LeapWeekModel.updateOne(
        { _id: weekDoc._id },
        {
          $set: {
            scheduled: ledger.scheduled,
            hops: ledger.hops,
            activeDays: ledger.activeDays,
            outcome,
            leagueAfter: state.league,
            settledAt: new Date(),
            place,
          },
          $addToSet: { hopKeys: { $each: ledger.hopKeys } },
        },
      );
    }

    if (ledger.scheduled > 0) {
      void recordAnalyticsEvent({
        userId,
        name: 'leap_week_settled',
        properties: {
          outcome,
          hops: ledger.hops,
          scheduled: ledger.scheduled,
          league_before: leagueBefore,
          league_after: state.league,
          place: place?.rank ?? 0,
          place_flies: place?.flies ?? 0,
          is_premium: isPremium,
        },
      }).catch(() => {});
    }

    weeksSettled += 1;
    newItemIds.push(...settledItemIds);
    newBackgroundIds.push(...settledBackgroundIds);
    newFlies += settledFlies;
    if (outcome === 'quiet') continue;
    const firstWeek = played === 0;
    played += 1;
    newFlies += result?.place?.flies ?? 0;
    const leapLine = targets.find((mark) => mark.id === 'leap');
    result = {
      weekKey: week,
      outcome,
      hops: ledger.hops,
      scheduled: ledger.scheduled,
      leagueBefore,
      leagueAfter: state.league,
      newBest: state.bestLeague > bestBefore,
      fliesGranted: weekDoc?.fliesGranted ?? 0,
      grantedItemIds: [...(weekDoc?.grantedItemIds ?? [])],
      shieldsLeft: 0,
      weeksSettled,
      firstWeek,
      moveUpAt: leapLine?.available ? leapLine.target : 0,
      stayAt: 0,
      goalMet,
      leagueWeeks: progress.earned,
      weeksToAdvance: progress.required,
      place,
    };
  }

  if (result) {
    result.weeksSettled = weeksSettled;
    result.newItemIds = newItemIds;
    result.newBackgroundIds = newBackgroundIds;
    result.newFlies = newFlies;
    result.shieldsLeft = readShieldState(
      await UserModel.findById(userId).select('quests').lean(),
    ).count;
    state.pendingResult = result;
  }

  await UserModel.updateOne(
    { _id: userId },
    {
      $set: {
        'quests.leap.league': state.league,
        'quests.leap.bestLeague': state.bestLeague,
        'quests.leap.landed': state.landed,
        'quests.leap.leagueWeeks': state.leagueWeeks,
        'quests.leap.pendingResult': state.pendingResult,
      },
    },
  );

  return state;
}
