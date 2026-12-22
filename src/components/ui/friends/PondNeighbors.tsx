'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useAuth } from '@/components/auth/AuthContext';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import type { FriendSummary } from '@/lib/friends/indices';
import { FRIEND_PADS, pickSeats, readSeen, SIGN_SRC, type Pad } from './pondPads';

export function PondNeighbors({ without, pads = FRIEND_PADS }: { without?: string; pads?: Pad[] }) {
  const { user } = useAuth();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data } = useSWR<{ friends?: FriendSummary[] }>(
    user ? `/api/friends?tz=${encodeURIComponent(timezone)}` : null, bootstrapFetcher, { revalidateOnFocus: false },
  );
  const friends = data?.friends;
  const [seats, setSeats] = useState<(string | undefined)[]>();

  useEffect(() => {
    if (!friends) return;
    const list = friends.filter(friend => friend.userId !== without);
    const picked = pickSeats(list, readSeen(), pads.length).map(friend => friend.userId);
    setSeats(current => {
      const kept = pads.map((_, i) => list.find(friend => friend.userId === current?.[i])?.userId);
      const waiting = picked.filter(id => !kept.includes(id));
      return kept.map(id => id ?? waiting.shift());
    });
  }, [friends, without, pads]);

  if (!seats) return null;
  return pads.map((pad, i) => {
    const friend = friends?.find(({ userId }) => userId === seats[i]);
    const small = pad.w < 0.2;
    return friend ? (
      <span key={friend.userId} className="absolute block aspect-[8/9] -translate-x-1/2 -translate-y-full" style={{ left: pad.x + '%', top: pad.y + '%', width: pad.w * 100 + '%' }}>
        <span className="absolute inset-x-[16%] bottom-[17%] h-[8%] rounded-[50%] bg-[#173a12]/30 blur-[2px]" />
        <span className="absolute inset-0"><FrogSnapshot width="100%" height="100%" indices={friend.indices} visualOffsetY={0} /></span>
      </span>
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img key={'sign' + i} src={SIGN_SRC} alt="" draggable={false} className="absolute -translate-x-1/2 -translate-y-[96%]"
        style={{ left: pad.x + '%', top: pad.cy + '%', width: pad.w * (small ? 62 : 51) + '%' }} />
    );
  });
}
