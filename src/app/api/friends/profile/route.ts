import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import { resolveEconomyTimezone } from '@/lib/economy/guards';
import { loadFrogProfile } from '@/lib/friends/profileServer';
import { getZonedToday } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  let me: string;
  try {
    me = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const userId = (req.nextUrl.searchParams.get('userId') ?? '').trim();
  if (!userId || userId === me) return NextResponse.json({ error: 'Choose a frog to visit.' }, { status: 400 });
  try {
    await connectMongo();
    const timezone = await resolveEconomyTimezone(me, req.nextUrl.searchParams.get('tz'));
    const profile = await loadFrogProfile(me, userId, getZonedToday(timezone));
    if (!profile) return NextResponse.json({ error: 'This frog has left the pond.' }, { status: 404 });
    return NextResponse.json(profile);
  } catch (error) {
    console.error('Frog profile could not load:', error);
    return NextResponse.json({ error: 'This frog could not load. Try again.' }, { status: 500 });
  }
}
