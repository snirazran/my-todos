import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { isAdminEmail } from '@/lib/adminAuth';
import { resolveEconomyTimezone } from '@/lib/economy/guards';
import { isStoryChoiceId } from '@/lib/adventure/story';
import {
  adventureStatusFor,
  applyAdventureAction,
  type AdventureAction,
} from '@/lib/adventure/adventureServer';

export const dynamic = 'force-dynamic';

const ACTIONS: AdventureAction[] = [
  'start-seen',
  'send-off',
  'return-seen',
  'talk-answer',
  'debug-start',
  'debug-end',
  'debug-reset',
];

const noStore = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });

export async function GET(req: NextRequest) {
  let uid: string;
  try {
    uid = (await requireAuth()).uid;
  } catch {
    return noStore({ enabled: false });
  }
  try {
    const timezone = await resolveEconomyTimezone(
      uid,
      req.nextUrl.searchParams.get('timezone') || 'UTC',
    );
    return noStore(await adventureStatusFor(uid, timezone));
  } catch (error) {
    console.error('Adventure status failed:', error);
    return noStore({ error: 'Adventure status failed' }, 500);
  }
}

export async function POST(req: NextRequest) {
  let decoded: Awaited<ReturnType<typeof requireAuth>>;
  try {
    decoded = await requireAuth();
  } catch {
    return noStore({ error: 'Unauthorized' }, 401);
  }
  let body: { action?: string; timezone?: string; choice?: unknown; startedAt?: number };
  try {
    body = await req.json();
  } catch {
    return noStore({ error: 'Invalid JSON' }, 400);
  }
  const action = ACTIONS.find((candidate) => candidate === body.action);
  if (!action) return noStore({ error: 'Unknown action' }, 400);
  try {
    const timezone = await resolveEconomyTimezone(decoded.uid, body.timezone || 'UTC');
    return noStore(
      await applyAdventureAction({
        userId: decoded.uid,
        timezone,
        action,
        startedAt: typeof body.startedAt === 'number' ? body.startedAt : undefined,
        choice: isStoryChoiceId(body.choice) ? body.choice : null,
        isAdmin: isAdminEmail(decoded.email),
      }),
    );
  } catch (error) {
    console.error('Adventure action failed:', error);
    return noStore({ error: 'Adventure action failed' }, 500);
  }
}
