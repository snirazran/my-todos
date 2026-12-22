import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth';
import { chatJson } from '@/lib/chatLimits';
import connectMongo from '@/lib/mongoose';
import { syncQuestState } from '@/lib/quests/engine';
import { askSmartTags, autoTagTasks } from '@/lib/tags/autoTag';
import { notifyTaskChanged } from '@/lib/taskSync';

export const dynamic = 'force-dynamic';

const input = z.object({
  taskIds: z.array(z.string().min(1).max(64)).min(1).max(50),
  timezone: z.string().max(64).optional(),
});

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const parsed = input.safeParse(await chatJson(req));
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });

  try {
    await connectMongo();
    const result = await autoTagTasks(
      userId,
      parsed.data.taskIds,
      process.env.ANTHROPIC_API_KEY ? askSmartTags : null,
    );
    if (result.assigned.length || result.created.length) {
      await syncQuestState({
        userId,
        timezone: parsed.data.timezone || 'UTC',
        includePuzzle: false,
      }).catch((error) => console.error('Quest sync failed:', error));
      await notifyTaskChanged(userId);
    }
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Auto tag failed:', error instanceof Error ? error.name : 'unknown');
    return NextResponse.json({ assigned: [], created: [] });
  }
}
