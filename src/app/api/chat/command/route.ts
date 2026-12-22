import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth';
import { byteLength, paidCall } from '@/lib/aiBudget';
import { loadBoardTasks, loadTaskDetails } from '@/lib/chatBoard';
import { chatJson } from '@/lib/chatLimits';
import {
  COMMAND_MODEL,
  COMMAND_TOKENS,
  COMMAND_TASKS,
  commandMessage,
  commandPromptText,
  commandRequest,
  noCommand,
  readCommandAnswer,
} from '@/lib/chatCommand';
import connectMongo from '@/lib/mongoose';
import { getZonedToday } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const noStore = { headers: { 'Cache-Control': 'no-store' } };

const input = z.object({
  text: z.string().trim().min(1).max(1500),
  dictated: z.boolean().optional(),
  timezone: z.string().max(64),
  localTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  viewed: z.iso.date().optional(),
  lastTask: z.string().max(128).optional(),
});

const zone = (value: string | null) => {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: value || 'UTC' }).resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
};
const unavailable = (reason: string) =>
  NextResponse.json({ ok: false, reason }, { status: reason === 'rate' ? 429 : 200, ...noStore });

async function signedIn() {
  try {
    return await requireUserId();
  } catch {
    return null;
  }
}
const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

export async function GET(req: NextRequest) {
  const userId = await signedIn();
  if (!userId) return unauthorized();
  await connectMongo();
  const taskId = req.nextUrl.searchParams.get('task');
  if (taskId) {
    const task = await loadTaskDetails(userId, taskId);
    return task
      ? NextResponse.json({ ok: true, task }, noStore)
      : NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }
  const tasks = await loadBoardTasks(userId, zone(req.nextUrl.searchParams.get('timezone')));
  return NextResponse.json({ ok: true, tasks }, noStore);
}

export async function POST(req: NextRequest) {
  const userId = await signedIn();
  if (!userId) return unauthorized();
  if (process.env.NEXT_PUBLIC_CHAT_AI === '0' || !process.env.ANTHROPIC_API_KEY)
    return unavailable('off');
  const parsed = input.safeParse(await chatJson(req));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  const { text, dictated, localTime, viewed, lastTask } = parsed.data;

  await connectMongo();
  const tz = zone(parsed.data.timezone);
  const today = getZonedToday(tz);
  const tasks = (await loadBoardTasks(userId, tz)).slice(0, COMMAND_TASKS);
  if (!tasks.length) return NextResponse.json({ ok: true, answer: noCommand }, noStore);
  const content = commandMessage({ text, dictated, localTime, viewed, lastTask, tasks, today });
  const result = await paidCall(
    {
      userId,
      feature: 'command',
      model: COMMAND_MODEL,
      inputBytes: byteLength(commandPromptText, content),
      maxOutputTokens: COMMAND_TOKENS,
      dailyLimit: 40,
    },
    () =>
      new Anthropic({ maxRetries: 0, timeout: 12_000 }).messages.create(commandRequest(content)),
  );
  if (!result.ok) return unavailable(result.reason);
  const answer = readCommandAnswer(result.value, tasks, today);
  return answer ? NextResponse.json({ ok: true, answer }, noStore) : unavailable('failed');
}
