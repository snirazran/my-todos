import UserModel from '@/lib/models/User';
import { readLeapState } from './state';
import type { BonusRewards, LeapJoin } from './types';

type Inventory = Record<string, number | undefined> | null | undefined;

const isGiftBox = (id: string) => id.startsWith('gift_box');

export function splitJoinGifts(rewards: BonusRewards) {
  const giftIds: string[] = [];
  const instant: BonusRewards = [];
  for (const reward of rewards) {
    const itemId = 'itemId' in reward ? reward.itemId : undefined;
    if (!itemId || !isGiftBox(itemId)) {
      instant.push(reward);
      continue;
    }
    const copies = Math.max(1, Math.floor(('amount' in reward && reward.amount) || 1));
    for (let i = 0; i < copies; i += 1) giftIds.push(itemId);
  }
  return { giftIds, instant };
}

export function openableJoin(join: LeapJoin | null, inventory: Inventory): LeapJoin | null {
  if (!join || join.held) return join;
  const used: Record<string, number> = {};
  const giftIds = join.giftIds.filter((id) => {
    used[id] = (used[id] ?? 0) + 1;
    return used[id] <= (inventory?.[id] ?? 0);
  });
  return { ...join, giftIds };
}

export async function claimLeapJoin(userId: string): Promise<string[]> {
  const user = await UserModel.findById(userId)
    .select('quests wardrobe.inventory')
    .lean<any>();
  const join = openableJoin(
    readLeapState(user)?.pendingJoin ?? null,
    user?.wardrobe?.inventory,
  );
  if (!join) return [];

  const inc: Record<string, number> = {};
  if (join.held) {
    for (const id of join.giftIds) {
      const path = `wardrobe.inventory.${id}`;
      inc[path] = (inc[path] ?? 0) + 1;
    }
  }
  const granting = Object.keys(inc).length > 0;
  const taken = await UserModel.updateOne(
    {
      _id: userId,
      'quests.leap.v': 2,
      'quests.leap.pendingJoin.weekKey': join.weekKey,
    },
    {
      $set: { 'quests.leap.pendingJoin': null },
      ...(granting
        ? {
            $inc: inc,
            $addToSet: {
              'wardrobe.unseenItems': { $each: Array.from(new Set(join.giftIds)) },
            },
          }
        : {}),
    },
  );
  return taken.modifiedCount === 1 ? join.giftIds : [];
}
