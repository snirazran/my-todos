import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import { loadPatterns, reportContext } from '@/lib/insights/server';
import UserModel from '@/lib/models/User';
import { shiftYMD } from '@/lib/weekStart';

export const dynamic = 'force-dynamic';

// Watching or dismissing before the morning sweep also silences this week's push.
export async function PATCH(req: NextRequest) {
  const userId = await requireUserId().catch(() => null);
  if (!userId) return new NextResponse(null, { status: 401 });
  await connectMongo();
  const { range } = await reportContext(userId, req.nextUrl.searchParams.get('timezone'), 7);
  if (req.nextUrl.searchParams.get('from') === range.from) {
    await UserModel.updateOne({ _id: userId, 'notificationPrefs.enabled': true }, {
      $set: { 'notificationPrefs.lastRecapDay': shiftYMD(range.to, 1) },
    });
  }
  return new NextResponse(null, { status: 204 });
}

export async function GET(req: NextRequest) {
  try {
    const userId = await requireUserId();
    await connectMongo();
    const params = req.nextUrl.searchParams;
    const days = Number(params.get('days'));
    const report = await loadPatterns(userId, params.get('timezone'), days === 30 || days === 90 ? days : 7);
    return NextResponse.json(report, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('User insights failed:', error);
    return NextResponse.json({ error: 'Insights could not be loaded' }, { status: 500 });
  }
}
