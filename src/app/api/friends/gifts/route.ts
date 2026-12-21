import { NextRequest, NextResponse } from 'next/server';
import { requireSessionAuth } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import { validGiftId } from '@/lib/friends/gifts';
import { cancelGiftLink, GiftError, giftInbox, loadGiftShop, openGift, pinSticker, sendGift, thankForGift } from '@/lib/friends/giftServer';

async function respond(run: (userId: string) => Promise<unknown>) {
  const session = await requireSessionAuth().catch(() => null);
  if (!session) return NextResponse.json({ error: 'Sign in to use gifts.' }, { status: 401 });
  try {
    await connectMongo();
    return NextResponse.json(await run(session.uid), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (error instanceof GiftError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Friend gift failed', error);
    return NextResponse.json({ error: 'Could not reach the pond. Try again.' }, { status: 500 });
  }
}

export function GET(req: NextRequest) {
  const tz = req.nextUrl.searchParams.get('shop');
  return respond(userId => tz ? loadGiftShop(userId, tz) : giftInbox(userId));
}

export function POST(req: NextRequest) {
  return respond(async userId => {
    const body = await req.json().catch(() => null);
    if (body?.action === 'send' && validGiftId(body.requestId) &&
        (body.to === null || typeof body.to === 'string')) {
      return sendGift(userId, { ...body, timezone: typeof body.timezone === 'string' ? body.timezone : 'UTC' });
    }
    if (validGiftId(body?.id)) {
      if (body.action === 'thanks') return thankForGift(userId, body.id, body.stickerId, body.note);
      if (body.action === 'cancel') return cancelGiftLink(userId, body.id);
      if (body.place !== undefined && body.place !== 'home' && body.place !== 'friends') {
        throw new GiftError('Invalid sticker placement.', 400);
      }
      if (body.action === 'pin' || body.action === 'unpin') {
        return pinSticker(userId, body.id, body.action === 'unpin', body.place);
      }
      if (body.action === 'open' || body.action === 'preview') return openGift(userId, body.id, body.action === 'preview', body.display === true, body.place);
    }
    throw new GiftError('Invalid gift.', 400);
  });
}
