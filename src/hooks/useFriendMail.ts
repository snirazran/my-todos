import { useMemo } from 'react';
import useSWR from 'swr';
import { useGiftInbox } from '@/components/ui/friends/GiftKit';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import type { GiftInbox, IncomingGift } from '@/lib/friends/gifts';
import type { BuddyInviteAlert, FriendRequestAlert } from '@/lib/friends/respond';

export type InviteMail =
  | { key: string; kind: 'friend'; request: FriendRequestAlert }
  | { key: string; kind: 'buddy'; invite: BuddyInviteAlert };
export type FriendMail = { key: string; kind: 'gift'; gift: IncomingGift } | InviteMail;

const options = { revalidateOnFocus: false };

export function useFriendMail(uid: string): { mail: FriendMail[]; inbox?: GiftInbox } {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data: pond } = useSWR<{ giftWaiting?: boolean }>(
    `/api/friends?tz=${encodeURIComponent(timezone)}`, bootstrapFetcher, options,
  );
  const { data: requests } = useSWR<{ incoming?: FriendRequestAlert[] }>(
    '/api/friends/request', bootstrapFetcher, options,
  );
  const { data: invites } = useSWR<{ incoming?: BuddyInviteAlert[] }>(
    '/api/buddy/invite', bootstrapFetcher, options,
  );
  const { data: inbox } = useGiftInbox(pond?.giftWaiting ? uid : undefined);

  const mail = useMemo<FriendMail[]>(() => [
    ...(inbox?.incoming ?? []).map(gift => ({ key: 'gift:' + gift.id, kind: 'gift' as const, gift })),
    ...(requests?.incoming ?? []).map(request => ({ key: 'friend:' + request.id, kind: 'friend' as const, request })),
    ...(invites?.incoming ?? []).map(invite => ({ key: 'buddy:' + invite.bondId, kind: 'buddy' as const, invite })),
  ], [inbox, requests, invites]);

  return { mail, inbox };
}
