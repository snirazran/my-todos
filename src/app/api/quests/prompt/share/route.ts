import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/lib/auth';
import { ensureVoteCode } from '@/lib/prompts/vote';

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const promptId = typeof body?.promptId === 'string' ? body.promptId : '';
  if (!promptId) return NextResponse.json({ error: 'Missing question' }, { status: 400 });

  try {
    const code = await ensureVoteCode(userId, promptId);
    if (!code) return NextResponse.json({ error: 'Answer the question first' }, { status: 404 });
    return NextResponse.json({ code });
  } catch {
    return NextResponse.json({ error: 'Could not create a link' }, { status: 500 });
  }
}
