import { NextResponse } from 'next/server';
import { takeSlots } from './requestWindow';

// Bound input even for chunked uploads without a Content-Length.
export async function chatJson(request: Request) {
  const max = 32 * 1024;
  if (!request.body || Number(request.headers.get('content-length')) > max) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function tooManyTasks() {
  return NextResponse.json(
    { error: 'Too many changes at once. Wait a minute, then retry.' },
    { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
  );
}

type Schedule = { days?: unknown; dates?: unknown; repeat?: unknown; repeatRule?: unknown };

// Limit the number of generated task documents, including multi-date adds.
// A custom recurrence stores one rule, not a copy for each weekday.
export function writeCost(task: Schedule) {
  if (task.repeat === 'monthly' || task.repeatRule) return 1;
  const days = Array.isArray(task.days) ? task.days : [];
  const dates = Array.isArray(task.dates) ? task.dates : [];
  if (task.repeat === 'backlog') return dates.length + 1;
  if (task.repeat === 'this-week' && dates.length) {
    const validDates = dates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(String(date)));
    if (validDates.length)
      return validDates.length + days.filter((day) => Number(day) === -1).length;
  }
  return Math.max(1, days.length);
}

export function allowTaskCreation(userId: string, items: Schedule[]) {
  const cost = items.reduce((sum, task) => sum + writeCost(task), 0);
  return takeSlots(userId, 'create', 100, undefined, cost);
}

export function allowChatEdit(userId: string) {
  return takeSlots(userId, 'edit', 30);
}
