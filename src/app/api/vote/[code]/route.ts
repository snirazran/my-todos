import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import { VOTER_COOKIE, castVote, readGuestId } from '@/lib/prompts/vote';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const [{ code }, body, userId] = await Promise.all([
    params,
    req.json().catch(() => ({})),
    requireUserId().catch(() => null),
  ]);
  const optionId = typeof body?.optionId === 'string' ? body.optionId : '';
  const known = readGuestId(req.cookies.get(VOTER_COOKIE)?.value);
  const fresh = known || userId ? null : randomUUID();

  try {
    const reveal = await castVote(code, optionId, { userId, guestId: known ?? readGuestId(fresh ?? undefined) });
    const res = NextResponse.json({ reveal });
    if (fresh) {
      res.cookies.set(VOTER_COOKIE, fresh, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 180,
      });
    }
    return res;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not save your vote' },
      { status: 400 },
    );
  }
}
