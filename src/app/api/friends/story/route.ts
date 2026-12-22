import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import { resolveEconomyTimezone } from '@/lib/economy/guards';
import { loadFriendStory } from '@/lib/friends/storyServer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const friendId = (req.nextUrl.searchParams.get('friendId') ?? '').trim();
  if (!friendId) return NextResponse.json({ error: 'Missing friendId' }, { status: 400 });
  try {
    await connectMongo();
    const timezone = await resolveEconomyTimezone(userId, req.nextUrl.searchParams.get('tz'));
    const story = await loadFriendStory(userId, friendId, timezone);
    if (!story) return NextResponse.json({ error: 'You are not friends yet.' }, { status: 404 });
    return NextResponse.json(story);
  } catch (error) {
    console.error('Friend story could not load:', error);
    return NextResponse.json({ error: 'Your story could not load. Try again.' }, { status: 500 });
  }
}
