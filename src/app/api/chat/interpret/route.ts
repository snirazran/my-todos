import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { chatJson } from '@/lib/chatLimits';
import Anthropic from '@anthropic-ai/sdk';
import { chatInput, chatRequest, readAnswer } from '@/lib/chatInterpret';
import { requireUserId } from '@/lib/auth';
import { byteLength, paidCall } from '@/lib/aiBudget';

export const dynamic = 'force-dynamic';

const unavailable = (reason: string) =>
  NextResponse.json({ ok: false, reason }, {
    status: reason === 'rate' ? 429 : 200,
    headers: { 'Cache-Control': 'no-store', ...(reason === 'rate' ? { 'Retry-After': '60' } : {}) },
  });

// Share concurrent retries only within an account. Never cache completed messages.
const pending = new Map<string, ReturnType<typeof interpret>>();

export async function POST(req: NextRequest) {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (process.env.NEXT_PUBLIC_CHAT_AI === '0' || !process.env.ANTHROPIC_API_KEY)
    return unavailable('off');

  const parsed = chatInput.safeParse(await chatJson(req));
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  const { today, lastGoal, text } = parsed.data;
  const content = JSON.stringify(parsed.data);

  const key = createHash('sha256').update(JSON.stringify([userId, content])).digest('hex');
  let work = pending.get(key);
  if (!work) {
    work = interpret(userId, content).finally(() => pending.delete(key));
    pending.set(key, work);
  }
  const result = await work;
  if (!result.ok) return unavailable(result.reason);

  const answer = readAnswer(result.value, today, lastGoal, text);
  return answer
    ? NextResponse.json(answer, { headers: { 'Cache-Control': 'no-store' } })
    : unavailable('failed');
}

function interpret(userId: string, content: string) {
  const request = chatRequest(content);
  return paidCall(
    {
      userId,
      feature: 'chat',
      model: request.model,
      inputBytes: byteLength(request.system, content, JSON.stringify(request.output_config.format.schema)),
      maxOutputTokens: request.max_tokens,
      dailyLimit: 40,
    },
    () => new Anthropic({ maxRetries: 0, timeout: 12_000 }).messages.create(request),
  );
}
