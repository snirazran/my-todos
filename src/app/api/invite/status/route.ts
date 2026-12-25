import { NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import ReferralModel from '@/lib/models/Referral';
import UserModel from '@/lib/models/User';
import { ensureInviteConfig } from '@/lib/inviteConfig/defaults';
import { receivedInviteTiers } from '@/lib/inviteConfig/ladder';

export async function GET() {
  try {
    const userId = await requireUserId();
    await connectMongo();
    const claimedCount = await ReferralModel.countDocuments({
      inviterId: userId,
      claimedByUserId: { $ne: null },
    });
    const pendingCount = await ReferralModel.countDocuments({
      inviterId: userId,
      claimedByUserId: null,
    });
    const [config, user] = await Promise.all([
      ensureInviteConfig(),
      UserModel.findById(userId)
        .select('wardrobe.inventory')
        .lean<{ wardrobe?: { inventory?: Record<string, number> } }>(),
    ]);
    const received = await receivedInviteTiers(
      userId,
      config.rewards,
      user?.wardrobe?.inventory,
    );
    return NextResponse.json({ claimedCount, pendingCount, received });
  } catch {
    return NextResponse.json({ claimedCount: 0, pendingCount: 0, received: [] });
  }
}
