import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import ReferralModel, { type InviterReward } from '@/lib/models/Referral';
import UserModel from '@/lib/models/User';
import InviteConfigModel from '@/lib/models/InviteConfig';
import TaskBondModel from '@/lib/models/TaskBond';
import TaskModel from '@/lib/models/Task';
import { ensureInviteConfig } from '@/lib/inviteConfig/defaults';
import { nextInviteTier, receivedInviteTiers, tierRewards } from '@/lib/inviteConfig/ladder';
import { getFullCatalog, buildById } from '@/lib/skins/getCatalog';
import { equippedToIndices } from '@/lib/friends/indices';
import { createFriendship } from '@/lib/friends/code';
import { notifyFriendsChanged, notifyFriendUpdate } from '@/lib/taskSync';
import { createTasksForUser } from '@/app/api/tasks/route';
import { buddyScheduleSummary, buildAcceptBody, repeatLabelFor } from '@/lib/buddy/bond';
import { getZonedToday } from '@/lib/utils';
import { sendBuddyPush } from '@/lib/buddy/push';
import { bumpQuestMetric } from '@/lib/quests/metrics';
import { recordAnalyticsEvent } from '@/lib/analytics/server';
import { loadFlyEconomyConfig } from '@/lib/economy/config';
import { settleFlyGrant } from '@/lib/economy/ledger';

export async function POST(req: NextRequest) {
  try {
    const userId = await requireUserId();

    let body: { code?: string; tz?: string; joinBuddy?: boolean };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }
    const code = (body.code || '').trim();
    const tz = body.tz || 'UTC';
    if (!code) return NextResponse.json({ error: 'Missing code' }, { status: 400 });

    await connectMongo();
    const referral = await ReferralModel.findOne({ code });
    if (!referral) {
      return NextResponse.json({ error: 'Invite not found' }, { status: 404 });
    }

    if (referral.inviterId === userId) {
      return NextResponse.json(
        { error: "You can't claim your own invite" },
        { status: 400 },
      );
    }

    if (referral.claimedByUserId) {
      const alreadyMine = referral.claimedByUserId === userId;
      return NextResponse.json(
        alreadyMine
          ? { ok: true, alreadyClaimed: true }
          : { error: 'Invite already claimed' },
        { status: alreadyMine ? 200 : 409 },
      );
    }

    const catalog = await getFullCatalog();
    const byId = buildById(catalog);
    const gift = byId[referral.giftItemId];
    if (!gift) {
      return NextResponse.json({ error: 'Gift item missing from catalog' }, { status: 500 });
    }

    const inviter = await UserModel.findById(referral.inviterId)
      .select('name frogName premiumUntil wardrobe.equipped wardrobe.inventory')
      .lean<{
        name?: string;
        frogName?: string;
        premiumUntil?: Date;
        wardrobe?: {
          equipped?: Partial<Record<string, string | null>>;
          inventory?: Record<string, number>;
        };
      }>();
    const inviterName = inviter?.name || inviter?.frogName || 'A friend';
    const inviterIndices = equippedToIndices(inviter?.wardrobe?.equipped, byId);
    // Following a link alone must not enroll someone in a shared goal.
    if (referral.buddyTask?.text && body.joinBuddy !== true) {
      return NextResponse.json({
        preview: {
          inviterName,
          text: referral.buddyTask.text,
          schedule: buddyScheduleSummary(referral.buddyTask),
          inviterIndices,
          giftRarity: gift.rarity,
        },
      });
    }

    const noReward: InviterReward = { tier: null, itemIds: [], flies: 0 };
    // Only the first confirmation can grant the gift and create the shared tasks.
    const claimed = await ReferralModel.updateOne(
      { _id: referral._id, claimedByUserId: null },
      { $set: { claimedByUserId: userId, claimedAt: new Date(), inviterReward: noReward } },
    );
    if (!claimed.modifiedCount) {
      return NextResponse.json({ error: 'Invite already claimed' }, { status: 409 });
    }
    await createFriendship(referral.inviterId, userId, 'invite');

    const inviterIsPlus =
      !!inviter?.premiumUntil && new Date(inviter.premiumUntil) > new Date();

    // Grant the gift to the new user
    const giftHistorySet =
      `wardrobe.inventoryHistory.${referral.giftItemId}` as const;
    await UserModel.updateOne(
      { _id: userId },
      {
        $inc: { [`wardrobe.inventory.${referral.giftItemId}`]: 1 },
        $addToSet: { 'wardrobe.unseenItems': referral.giftItemId },
        $setOnInsert: { [giftHistorySet]: new Date().toISOString() },
      },
      { upsert: false },
    );

    // Reward the inviter with the first prize they have reached but not received
    const claimedCount = await ReferralModel.countDocuments({
      inviterId: referral.inviterId,
      claimedByUserId: { $ne: null },
    });

    await ensureInviteConfig();
    const config = await InviteConfigModel.findOne({ key: 'singleton' }).lean();
    const tiers = config?.rewards ?? [];
    const received = await receivedInviteTiers(
      referral.inviterId,
      tiers,
      inviter?.wardrobe?.inventory,
    );
    const tier = nextInviteTier(tiers, received, claimedCount);

    // Only so many invites a month may pay flies. Items and the friendship are
    // unaffected — it is the currency faucet that needs the ceiling.
    const economyConfig = await loadFlyEconomyConfig();
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const claimedThisMonth = await ReferralModel.countDocuments({
      inviterId: referral.inviterId,
      claimedAt: { $gte: monthStart },
    });
    const invitesPayFlies = claimedThisMonth <= economyConfig.invites.monthlyCap;

    if (tier) {
      const inc: Record<string, number> = {};
      const addToSet: Record<string, string> = {};
      const granted: InviterReward = { tier: tier.tier, itemIds: [], flies: 0 };

      for (const reward of tierRewards(tier)) {
        if (reward.type === 'FLIES') {
          const amount =
            reward.amountMode === 'random'
              ? Math.floor(
                  Math.random() *
                    (Math.max(reward.minAmount ?? 1, reward.maxAmount ?? 1) -
                      Math.max(1, reward.minAmount ?? 1) +
                      1),
                ) + Math.max(1, reward.minAmount ?? 1)
              : reward.amount ?? 0;
          // An invite reward is one of the doubled sources, and the inviter is
          // not on screen to watch an ad for it, so Plus takes it here.
          const payout = amount * (inviterIsPlus ? 2 : 1);
          if (payout > 0 && invitesPayFlies) {
            const settlement = await settleFlyGrant({
              userId: referral.inviterId,
              source: 'invite',
              occurrenceKey: `${referral.code ?? referral._id}:tier${tier.tier}`,
              dayKey: getZonedToday('UTC'),
              targetAmount: payout,
              meta: { tier: tier.tier, doubled: inviterIsPlus },
            });
            if (settlement.delta > 0) {
              inc['wardrobe.flies'] =
                (inc['wardrobe.flies'] ?? 0) + settlement.delta;
              granted.flies += settlement.delta;
            }
          }
        }
        if ((reward.type === 'ITEM' || reward.type === 'BOX') && reward.itemId && byId[reward.itemId]) {
          const amount = reward.type === 'BOX' ? Math.max(1, reward.amount ?? 1) : 1;
          inc[`wardrobe.inventory.${reward.itemId}`] =
            (inc[`wardrobe.inventory.${reward.itemId}`] ?? 0) + amount;
          addToSet['wardrobe.unseenItems'] = reward.itemId;
          granted.itemIds.push(reward.itemId);
        }
      }
      await ReferralModel.updateOne(
        { _id: referral._id },
        { $set: { inviterReward: granted } },
      );
      if (Object.keys(inc).length > 0 || Object.keys(addToSet).length > 0) {
        await UserModel.updateOne({ _id: referral.inviterId }, {
          ...(Object.keys(inc).length ? { $inc: inc } : {}),
          ...(Object.keys(addToSet).length ? { $addToSet: addToSet } : {}),
        });
      }
    }

    await bumpQuestMetric({
      userId: referral.inviterId,
      metric: 'friend_invited',
      timezone: tz,
    });
    await recordAnalyticsEvent({
      userId: referral.inviterId,
      name: 'referral_invite_claimed',
      properties: {
        gift_option: referral.giftOptionId ?? 'unknown',
        has_buddy_task: !!referral.buddyTask?.text,
        milestone_tier: claimedCount,
      },
    });

    void notifyFriendsChanged(userId);

    let buddyTaskResult: { text: string; partnerName: string } | null = null;
    if (referral.buddyTask?.text) {
      try {
        const params = referral.buddyTask;
        const bondId = uuid();
        const acceptBody = buildAcceptBody(params, tz);

        // The inviter shared a task they already had — bond it in place.
        let fromTaskId: string | null = null;
        if (referral.buddyTaskFromId) {
          const stamped = await TaskModel.updateMany(
            {
              userId: referral.inviterId,
              bondId: null,
              $or: [
                { repeatGroupId: referral.buddyTaskFromId },
                { id: referral.buddyTaskFromId },
              ],
            },
            { $set: { bondId, buddyUserId: userId } },
          );
          if (stamped.modifiedCount > 0) fromTaskId = referral.buddyTaskFromId;
        }

        const fromResult = fromTaskId
          ? { ok: true as const, ids: [] as string[], repeatGroupId: undefined }
          : await createTasksForUser(
              referral.inviterId,
              referral.buddyTaskSectionId
                ? { ...acceptBody, sectionId: referral.buddyTaskSectionId }
                : acceptBody,
              tz,
              { bondId, buddyUserId: userId },
            );
        const toResult = await createTasksForUser(userId, acceptBody, tz, {
          bondId,
          buddyUserId: referral.inviterId,
        });

        if (fromResult.ok && toResult.ok) {
          await TaskBondModel.create({
            bondId,
            invitedBy: referral.inviterId,
            fromUserId: referral.inviterId,
            toUserId: userId,
            status: 'active',
            initialText: params.text,
            createParams: params,
            repeatLabel: repeatLabelFor(params),
            taskFromId: fromTaskId ?? fromResult.repeatGroupId ?? fromResult.ids[0],
            taskToId: toResult.repeatGroupId ?? toResult.ids[0],
            activeSince: getZonedToday(tz),
          });

          buddyTaskResult = { text: params.text, partnerName: inviterName };

          await recordAnalyticsEvent({
            userId: referral.inviterId,
            name: 'buddy_invite_accepted',
            properties: {
              source: 'referral',
              repeat_mode: repeatLabelFor(params),
            },
          });

          void notifyFriendUpdate(referral.inviterId);
          void sendBuddyPush(referral.inviterId, { path: '/', type: 'buddy_accepted' });
        }
      } catch {
        /* buddy task is best-effort; gift + friendship already succeeded */
      }
    }

    return NextResponse.json({
      ok: true,
      gift,
      inviterId: referral.inviterId,
      inviterName,
      inviterIndices,
      buddyTask: buddyTaskResult,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to claim' },
      { status: 500 },
    );
  }
}
