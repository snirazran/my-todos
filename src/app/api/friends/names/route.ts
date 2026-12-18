export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import FriendshipModel from '@/lib/models/Friendship';
import UserModel from '@/lib/models/User';

export async function GET() {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectMongo();
    const edges = await FriendshipModel.find({
      $or: [{ userA: userId }, { userB: userId }],
    })
      .select('userA userB')
      .lean();
    const ids = edges.map((edge) =>
      edge.userA === userId ? edge.userB : edge.userA,
    );
    const users = ids.length
      ? await UserModel.find({ _id: { $in: ids } })
          .select('name frogName')
          .lean<{ _id: string; name?: string; frogName?: string }[]>()
      : [];
    return NextResponse.json({
      friends: users.map((user) => ({
        id: String(user._id),
        name: user.name ?? '',
        frogName: user.frogName ?? '',
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load friends' },
      { status: 500 },
    );
  }
}
