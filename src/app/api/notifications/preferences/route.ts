import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import UserModel from '@/lib/models/User';
import type { NotificationPrefs } from '@/lib/types/UserDoc';
import { preferenceChange, publicPreferences } from '@/lib/notifications/preferences';

async function preferences(req?: NextRequest) {
  const userId = await requireUserId().catch(() => null);
  if (!userId) return NextResponse.json({}, { status: 401 });
  await connectMongo();
  if (req) {
    const body = await req.json().catch(() => null);
    const changes = typeof body?.key === 'string' && preferenceChange(body.key, body.value);
    if (!changes) return NextResponse.json({}, { status: 400 });
    await UserModel.updateOne({ _id: userId }, { $set: changes });
  }
  const user = await UserModel.findById(userId).select('notificationPrefs').lean<{ notificationPrefs?: NotificationPrefs }>();
  return NextResponse.json(publicPreferences(user?.notificationPrefs ?? {}, Date.now()), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function GET() { return preferences(); }
export async function PATCH(req: NextRequest) { return preferences(req); }
