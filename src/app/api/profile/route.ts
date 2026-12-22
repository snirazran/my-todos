import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import { loadProfileStory } from '@/lib/profile/profileServer';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const timezone = req.nextUrl.searchParams.get('timezone') || 'UTC';
    const story = await loadProfileStory(userId, timezone);
    if (!story) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    return NextResponse.json(story, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    console.error('Error loading profile story:', error);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}
