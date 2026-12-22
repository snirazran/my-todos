'use client';

import { mutate } from 'swr';
import type { AutoTagResult } from './autoTag';

export async function autoTag(taskIds: string[]): Promise<AutoTagResult> {
  const nothing: AutoTagResult = { assigned: [], created: [] };
  if (!taskIds.length) return nothing;
  try {
    const response = await fetch('/api/tags/auto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        taskIds,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    });
    if (!response.ok) return nothing;
    const result: AutoTagResult = await response.json();
    if (result.created?.length) await mutate('/api/tags');
    if (result.assigned?.length) window.dispatchEvent(new Event('tags-updated'));
    return { assigned: result.assigned ?? [], created: result.created ?? [] };
  } catch {
    return nothing;
  }
}
