'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { BuddyStartFlow } from '@/components/ui/BuddyStartFlow';
import { FriendDetailModal } from '@/components/ui/FriendDetailModal';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { pondFetcher } from '@/hooks/usePond';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { hapticSuccess } from '@/lib/haptics';
import type { FriendSummary } from '@/lib/friends/indices';
import type { FrogProfile, FrogRef } from '@/lib/friends/profile';
import { timezone } from './GiftKit';
import { RemoveFriendDialog } from './RemoveFriendDialog';

const PLAIN = { skin: 0, hat: 0, body: 0, hand_item: 0 };
const options = { revalidateOnFocus: false };

export function FrogVisit({ frog, source, onClose }: {
  frog: FrogRef | null;
  source: 'league' | 'game';
  onClose: () => void;
}) {
  const { resolvedIndices } = useWardrobeIndices(!!frog);
  const [asking, setAsking] = useState<string | null>(null);
  const [issue, setIssue] = useState<{ userId: string; text: string } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<FriendSummary | null>(null);
  const [buddyTarget, setBuddyTarget] = useState<FriendSummary | null>(null);
  const [accepted, setAccepted] = useState<string | null>(null);
  const tz = encodeURIComponent(timezone());

  const isFriend = !!frog && (!!frog.friend || accepted === frog.userId);
  const { data: pond, error: pondError } = useSWR<{ friends: FriendSummary[]; me: FriendSummary | null }>(
    isFriend || buddyTarget ? `/api/friends?tz=${tz}` : null, pondFetcher, options,
  );
  const friend = frog ? pond?.friends.find((entry) => entry.userId === frog.userId) : undefined;
  const waiting = isFriend && !friend && !pond && !pondError;
  const { data: loaded, error, mutate } = useSWR<FrogProfile>(
    frog && !friend && !waiting ? `/api/friends/profile?userId=${encodeURIComponent(frog.userId)}&tz=${tz}` : null,
    pondFetcher, options,
  );
  const profile = loaded?.userId === frog?.userId ? loaded : undefined;

  const relation = profile?.relation;
  useEffect(() => {
    if (relation === 'friend' && frog) setAccepted(frog.userId);
  }, [relation, frog]);

  const entry: FriendSummary | null = !frog ? null : friend ?? {
    ...profile,
    userId: frog.userId,
    name: frog.name,
    frogName: profile?.frogName ?? frog.name,
    indices: profile?.indices ?? frog.indices ?? PLAIN,
    fliesToday: 0,
  };

  const add = async () => {
    if (!frog || asking) return;
    const { userId } = frog;
    setAsking(userId);
    setIssue(null);
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toUserId: userId, source }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error();
      hapticSuccess();
      if (body?.pending) {
        await mutate((current) => current && { ...current, relation: 'sent' }, { revalidate: false });
      } else {
        setAccepted(userId);
        mutateFriendsCaches();
      }
    } catch {
      setIssue({ userId, text: 'Couldn’t send your request. Try again.' });
    } finally {
      setAsking(null);
    }
  };

  return (
    <>
      <FriendDetailModal
        entry={entry}
        viewerPremium={friend ? pond?.me?.premium : undefined}
        ready={!!friend || !!profile || !!error}
        meeting={friend || waiting ? undefined : {
          relation: relation === 'friend' ? undefined : relation,
          league: profile?.league,
          busy: !!asking,
          issue: issue && issue.userId === frog?.userId ? issue.text : '',
          failed: (error && !profile) || (pondError && relation === 'friend') ? 'This frog could not load.' : undefined,
          onAdd: () => void add(),
          onRetry: () => mutateFriendsCaches(),
        }}
        onClose={onClose}
        onRemove={(target) => { onClose(); setRemoveTarget(target); }}
        onBuddyUp={(target) => { onClose(); setBuddyTarget(target); }}
      />
      <BuddyStartFlow
        open={!!buddyTarget}
        onClose={() => setBuddyTarget(null)}
        friends={pond?.friends}
        indices={resolvedIndices}
        source="friend_detail"
        presetFriend={buddyTarget}
      />
      <RemoveFriendDialog target={removeTarget} onClose={() => { setAccepted(null); setRemoveTarget(null); }} />
    </>
  );
}
