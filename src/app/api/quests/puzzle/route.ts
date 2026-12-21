import { NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import connectMongo from '@/lib/mongoose';
import { puzzleAccount, syncPuzzle } from '@/lib/quests/puzzleServer';
import type { PuzzleAction } from '@/lib/quests/puzzle';

const actions: PuzzleAction[] = ['reveal', 'trade', 'buy1', 'buy5', 'dismiss', 'wear'];

export async function POST(req: Request) {
  const userId = await requireUserId().catch(() => null);
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const gap = typeof body?.action === 'string' && /^buyGap:[1-9]$/.test(body.action);
  if ((!gap && !actions.includes(body?.action)) || !Number.isSafeInteger(body?.revision)) {
    return NextResponse.json({ error: 'Invalid puzzle action' }, { status: 400 });
  }
  await connectMongo();
  const user = await puzzleAccount(userId);
  if (!user) return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  const result = await syncPuzzle({
    userId, user, timezone: 'UTC', action: body.action, revision: body.revision,
  });
  return NextResponse.json(result, { status: result.conflict ? 409 : 200 });
}
