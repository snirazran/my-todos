import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import { forgetBonuses } from '@/lib/bonus/inbox';

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const ids = Array.isArray(body?.ids)
    ? body.ids.filter((id: unknown): id is string => typeof id === 'string').slice(0, 20)
    : [];
  await forgetBonuses(userId, ids);
  return NextResponse.json({ ok: true });
}
