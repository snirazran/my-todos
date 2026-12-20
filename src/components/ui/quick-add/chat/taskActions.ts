import { reminderKey } from '@/lib/chatReminder';
import { randomUUID } from '@/lib/uuid';
import type { QuickAddSubmit, SavedTag } from '../types';
import { matchSuggestionBuckets, nameMatchesBucket } from '../utils';
import type { FrogAnswer, Goal, Turn } from './conversation';
import type { WardrobeSlot } from '@/components/ui/frog';

import type { BoardChat } from './useBoardChat';

export type ChatContext = {
  board?: BoardChat;
  practice?: boolean;
  accountId: string;
  tags: SavedTag[];
  indices?: Partial<Record<WardrobeSlot, number>>;
  tasks: { id: string; text: string; completed: boolean }[];
  onChange: (createdIds?: string[]) => void;
};

export function resolveTag(goal: Goal, tags: SavedTag[], eligible: string[]) {
  const buckets = matchSuggestionBuckets(goal.title);
  const match = tags.find(
    (t) =>
      !t.disabled &&
      eligible.includes(t.id) &&
      (goal.tag.toLowerCase() === t.name.toLowerCase() ||
        buckets.some((id) => nameMatchesBucket(id, t.name))),
  );
  return { ...goal, tagId: match?.id, tag: match?.name ?? '' };
}

function payload(goal: Goal): QuickAddSubmit {
  // One rule document keeps a single ID when the weekday selection changes.
  const rule = goal.every
    ? {
        ...goal.every,
        ...(goal.every.freq === 'weekly' && goal.days.length
          ? { byWeekday: goal.days }
          : {}),
      }
    : goal.days.length
      ? { freq: 'weekly' as const, interval: 1, byWeekday: goal.days }
      : null;
  return {
    text: goal.title,
    dates: [goal.date],
    days: [],
    repeat: rule ? 'custom' : 'this-week',
    repeatRule: rule,
    tags: goal.tagId ? [goal.tagId] : [],
    sectionId: goal.sectionId,
    startTime: goal.time || undefined,
    reminder: goal.time ? reminderKey(goal.reminder) : undefined,
    notes: goal.notes,
  };
}

export class ChatRateLimit extends Error {}

async function request(method: string, body: Record<string, unknown>) {
  const response = await fetch('/api/tasks?view=board', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...body,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
  });
  const data = await response.json();
  if (response.status === 429) throw new ChatRateLimit(data.error);
  if (!response.ok || !data.ok)
    throw new Error(data.error || 'Task request failed');
  return data;
}

export function createAction(turn: Turn, accountId: string) {
  const chatRequestId = randomUUID();
  const tasks = turn.goals.map(payload);
  return async () => {
    const { ids, batchId } = await request('POST', {
      accountId,
      chatRequestId,
      tasks,
    });
    if (!batchId || !Array.isArray(ids) || ids.length !== tasks.length)
      throw new Error('Check the tasks on your board');
    return {
      ...turn,
      batchId,
      proposal: false,
      reply: undefined,
      goals: turn.goals.map((goal, i) => ({ ...goal, id: ids[i] })),
    };
  };
}

export const frogThinks = process.env.NEXT_PUBLIC_CHAT_AI !== '0';

export async function askFrog(body: {
  text: string;
  dictated?: boolean;
  today: string;
  weekday: string;
  lastReply?: string;
  localTime: string;
  selectedDate?: string;
  weekend: number[];
  pending?: string;
  lastGoal?: Pick<Goal, 'title' | 'date' | 'time' | 'days' | 'reminder'>;
  multiple?: boolean;
  more?: boolean;
  offered?: string[];
}, retryAfter: { current: number }): Promise<FrogAnswer | null> {
  if (Date.now() < retryAfter.current) return null;
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 14000);
  try {
    const response = await fetch('/api/chat/interpret', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: control.signal,
    });
    const data = await response.json();
    if (response.status === 429 || ['off', 'unavailable', 'limit', 'ledger'].includes(data?.reason))
      retryAfter.current = Date.now() + 60_000;
    return response.ok && data?.ok ? (data as FrogAnswer) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function editGoal(batchId: string, before: Goal, after: Goal) {
  await request('PUT', {
    chatEdit: { taskId: before.id, batchId, before, after },
  });
}

export async function undoBatch(creationBatchId: string) {
  await request('DELETE', { creationBatchId });
}

export async function sendInvite(friendId: string, taskId: string) {
  const response = await fetch('/api/buddy/invite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      friendId,
      fromTaskId: taskId,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data?.bondId)
    return { bondId: String(data.bondId), status: 200 };
  if (response.status >= 500 || response.status === 401)
    throw new Error('Invite request failed');
  return { bondId: '', status: response.status };
}

export async function cancelInvite(bondId: string) {
  const response = await fetch('/api/buddy/' + bondId + '/cancel', {
    method: 'POST',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok && response.status !== 404)
    throw new Error('Invite request failed');
  return { accepted: !!data?.alreadyResolved };
}
