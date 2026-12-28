import { NextResponse } from 'next/server';
import { requireAdminUserId } from '@/lib/adminAuth';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';

export async function POST() {
  try {
    const userId = await requireAdminUserId();
    await connectMongo();

    const result = await UserModel.updateOne(
      { _id: userId },
      {
        $set: {
          'wardrobe.equipped': {},
          'wardrobe.inventory': {},
          'wardrobe.inventoryHistory': {},
          'wardrobe.unseenItems': [],
          'wardrobe.looks': [],
          'wardrobe.backgrounds': { equipped: null, inventory: {} },
        },
        $unset: {
          'room.inventory': 1,
          'room.owned': 1,
          'room.history': 1,
          'room.unseen': 1,
          'room.look': 1,
          'styleShuffle.previous': 1,
          'styleShuffle.equipCounts': 1,
          giftDoubleClaim: 1,
          adDoubleClaim: 1,
          tradeRerollClaim: 1,
        },
      },
    );
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not reset items' },
      { status: 400 },
    );
  }
}
