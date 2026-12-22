import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { notifyTaskSync } from '@/lib/taskSyncClient';
import type { FrogIndices } from './indices';

export type FriendRequestAlert = {
  id: string;
  fromUserId: string;
  name: string;
  frogName: string;
  indices?: FrogIndices;
  createdAt: string;
};

export type BuddyInviteAlert = {
  bondId: string;
  direction: 'incoming' | 'outgoing';
  withUserId?: string;
  withName: string;
  withIndices?: FrogIndices;
  text: string;
  repeatLabel: string;
  scheduleLabel?: string;
  createdAt: string;
};

export type InviteAnswer = 'accept' | 'decline';

async function answer(url: string, method: string, body: unknown) {
  const res = await fetch(url, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => null);
  if (!res?.ok) {
    if (res) mutateFriendsCaches();
    throw new Error(res?.status === 409 || res?.status === 410
      ? 'This invite is no longer available.' : 'Couldn’t send your answer. Try again.');
  }
  mutateFriendsCaches();
}

export function answerFriendRequest(requestId: string, action: InviteAnswer) {
  return answer('/api/friends/request', 'PATCH', { requestId, action });
}

export async function answerBuddyInvite(bondId: string, action: InviteAnswer) {
  await answer(`/api/buddy/${bondId}/${action}`, 'POST', {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (action === 'accept') {
    notifyTaskSync({ reason: 'local-mutation', eventKind: 'tasks-changed' }, { broadcast: true });
  }
}
