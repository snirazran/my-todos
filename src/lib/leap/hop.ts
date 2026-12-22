import UserModel from '@/lib/models/User';
import LeapWeekModel from '@/lib/models/LeapWeek';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { bumpQuestMetric } from '@/lib/quests/metrics';
import { buildRewardCatalog } from '@/lib/quests/engine';
import { getFullCatalog } from '@/lib/skins/getCatalog';
import { grantLeapRewards } from './rewards';
import { splitJoinGifts } from './join';
import { recordMark } from './marks';
import { clampLeague } from './state';
import type { LeapContext } from './sync';
import { hopKeyDate } from './week';
import { markTargets, marksMet, promotionProgress } from './targets';
import type {
  LeapGrantSummary,
  LeapHopResult,
  LeapJoin,
  LeapMarkId,
} from './types';

export function weekTargets(
  ctx: Pick<LeapContext, 'config' | 'weekDoc' | 'state'>,
) {
  return markTargets(
    ctx.config,
    clampLeague(ctx.config, ctx.weekDoc.league ?? ctx.state.league),
  );
}

export function meterFor(
  ctx: Pick<LeapContext, 'config' | 'ledger' | 'weekDoc' | 'state'>,
  reached: LeapMarkId[],
): LeapHopResult['meter'] {
  const targets = weekTargets(ctx);
  const leap = targets.find((mark) => mark.id === 'leap');
  const hold = targets.find((mark) => mark.id === 'hold');
  return {
    hops: ctx.ledger.hops,
    target: leap?.target ?? 0,
    holdTarget: hold?.available ? hold.target : 0,
    reached,
  };
}

export async function creditHops(
  ctx: LeapContext,
): Promise<LeapHopResult | null> {
  const { userId, config, isPremium, todayKey, currentWeek, weekDoc, ledger } =
    ctx;
  const known = new Set(weekDoc.hopKeys ?? []);
  const fresh = ledger.doneKeys
    .filter((key) => !known.has(key))
    .sort((a, b) => hopKeyDate(a).localeCompare(hopKeyDate(b)));

  const league = clampLeague(config, weekDoc.league ?? ctx.state.league);
  let hopCount = 0;
  let firstGift: LeapGrantSummary | null = null;
  let join: LeapJoin | null = null;

  if (fresh.length) {
    // The first visit can pick up a whole week of one-offs. Bank them in one
    // write and count only keys absent immediately before this atomic update.
    const before = await LeapWeekModel.findOneAndUpdate(
      { _id: weekDoc._id },
      { $addToSet: { hopKeys: { $each: fresh } } },
      { new: false, projection: { hopKeys: 1 } },
    ).lean<{ hopKeys: string[] }>();
    if (!before) return null;
    for (const key of before.hopKeys ?? []) known.add(key);
    for (const key of fresh) {
      if (!known.has(key)) hopCount++;
      known.add(key);
    }

    const joining = hopCount > 0 && ctx.state.hopsTotal === 0;
    if (hopCount > 0 && !ctx.state.firstGiftDone && config.firstHopRewards.length) {
      const { giftIds, instant } = joining
        ? splitJoinGifts(config.firstHopRewards)
        : { giftIds: [], instant: config.firstHopRewards };
      const firstJoin = joining ? { weekKey: currentWeek, giftIds, held: true } : null;
      const flipped = await UserModel.updateOne(
        { _id: userId, 'quests.leap.luck.firstDone': { $ne: true } },
        {
          $set: {
            'quests.leap.luck.firstDone': true,
            ...(firstJoin ? { 'quests.leap.pendingJoin': firstJoin } : {}),
          },
        },
      );
      ctx.state.firstGiftDone = true;
      if (flipped.modifiedCount === 1) {
        join = firstJoin;
        firstGift = await grantLeapRewards({
          userId,
          rewards: instant,
          occurrenceKey: `leap:first:${userId}`,
          dayKey: todayKey,
          isPremium,
          meta: { first: true },
        });
        void recordAnalyticsEvent({
          userId,
          name: 'leap_first_gift',
          properties: {
            fly_amount: firstGift.fliesGranted,
            items: firstGift.grantedItemIds.length + giftIds.length,
          },
        }).catch(() => {});
      }
    } else if (joining) {
      const bare = { weekKey: currentWeek, giftIds: [], held: true };
      const stored = await UserModel.updateOne(
        { _id: userId, 'quests.leap.pendingJoin': null },
        { $set: { 'quests.leap.pendingJoin': bare } },
      );
      if (stored.modifiedCount === 1) join = bare;
    }
  }

  const reached = new Set<LeapMarkId>(weekDoc.marks ?? []);
  const newMarks: LeapMarkId[] = [];
  const met = marksMet(weekTargets(ctx), ledger.hops);
  for (const id of met) {
    if (reached.has(id)) continue;
    const recorded = await recordMark({
      userId,
      weekDocId: weekDoc._id,
      weekKey: currentWeek,
      id,
      league,
      hops: ledger.hops,
      scheduled: ledger.scheduled,
    });
    reached.add(id);
    if (recorded) {
      newMarks.push(id);
      if (id === 'leap') weekDoc.landedAt = new Date();
    }
  }

  if (hopCount === 0 && newMarks.length === 0) return null;

  weekDoc.hopKeys = Array.from(known);
  weekDoc.marks = Array.from(reached);

  const firstItems = firstGift?.grantedItemIds ?? [];
  const weekItems = [...firstItems, ...(join?.giftIds ?? [])];
  if (firstGift && (firstGift.fliesGranted > 0 || weekItems.length)) {
    await LeapWeekModel.updateOne(
      { _id: weekDoc._id },
      {
        $inc: { fliesGranted: firstGift.fliesGranted },
        ...(weekItems.length
          ? { $push: { grantedItemIds: { $each: weekItems } } }
          : {}),
      },
    );
  }

  if (hopCount > 0) {
    await UserModel.updateOne(
      { _id: userId },
      { $inc: { 'quests.leap.hopsTotal': hopCount } },
    );
  }
  ctx.state.hopsTotal += hopCount;
  if (join) ctx.state.pendingJoin = join;

  if (hopCount > 0) {
    await bumpQuestMetric({
      userId,
      metric: 'focus_tag_linked',
      amount: hopCount,
      timezone: ctx.timezone,
    }).catch(() => {});
  }

  const catalog = firstItems.length
    ? buildRewardCatalog(await getFullCatalog(), [
        firstItems.map((itemId) => ({ type: 'ITEM' as const, itemId })),
      ])
    : {};

  return {
    hops: hopCount,
    landed: newMarks.includes('leap'),
    marks: newMarks,
    firstGift,
    grantedItemIds: firstItems,
    meter: meterFor(ctx, Array.from(reached)),
    league: ctx.state.league,
    leagueLabel: config.leagues[clampLeague(config, ctx.state.league)]?.label ?? 'Lily',
    nextLeagueLabel: promotionProgress(
      config.leagues[league].weeksToAdvance, ctx.state.leagueWeeks, reached.has('leap'),
    ).finalWeek ? config.leagues[league + 1]?.label ?? null : null,
    weekKey: currentWeek,
    joined: !!join,
    isPremium,
    catalog,
  };
}
