import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { overviewCounters, overviewStart, type PlayerDay } from '@/lib/analytics/overview';
import { ACTIVE_ACCOUNT_EVENTS } from '@/lib/analytics/report/context';
import { NOT_STATS_EXCLUDED, StatsEventModel } from '@/lib/analytics/statsExclusion';
import UserModel from '@/lib/models/User';
import connectMongo from '@/lib/mongoose';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    await connectMongo();
    const now = new Date();
    const window = { $gte: overviewStart(now), $lte: now };
    const dayIndex = (field: string) => ({
      $floor: { $divide: [{ $subtract: [field, window.$gte] }, 86_400_000] },
    });

    const counters = overviewCounters(now);
    const players = StatsEventModel.aggregate<{ days: PlayerDay[] }>([
      { $match: { occurredAt: window, ...ACTIVE_ACCOUNT_EVENTS } },
      { $group: {
        _id: { user: '$userId', day: dayIndex('$occurredAt') },
        first: { $min: '$occurredAt' },
        tasks: { $sum: { $cond: [{ $eq: ['$name', 'task_completed'] }, 1, 0] } },
      } },
      { $group: {
        _id: '$_id.user',
        days: { $push: { index: '$_id.day', first: '$first', tasks: '$tasks' } },
      } },
      { $project: { _id: 0, days: 1 } },
    ]).allowDiskUse(true).cursor({ batchSize: 500 });

    const [firstEvent, registrations] = await Promise.all([
      StatsEventModel.findOne({ ...ACTIVE_ACCOUNT_EVENTS, occurredAt: { $lte: now } })
        .sort({ occurredAt: 1 }).select('occurredAt').lean<{ occurredAt: Date } | null>(),
      UserModel.aggregate<{ _id: number; count: number }>([
        { $match: { createdAt: window, ...NOT_STATS_EXCLUDED } },
        { $group: { _id: dayIndex('$createdAt'), count: { $sum: 1 } } },
      ]),
      players.eachAsync(({ days }) => counters.addPlayer(days)),
    ]);

    return NextResponse.json(counters.snapshot(firstEvent?.occurredAt ?? null, registrations), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Admin overview failed', error);
    return NextResponse.json({ error: 'Could not load activity' }, { status: 500 });
  }
}
