'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import useSWR from 'swr';
import { pondFetcher, usePond } from '@/hooks/usePond';
import type { FriendSummary } from '@/lib/friends/indices';
import { useMemoryAlbum, type MemoryAction } from '@/lib/friends/memoryAlbum';
import type { Keepsake } from '@/lib/friends/social';
import { MemoryAlbum } from './MemoryAlbum';
import { MemoryMoment } from './MemoryMoment';

export function MemoryBook() {
  const router = useRouter();
  const pathname = usePathname();
  const open = useMemoryAlbum((state) => state.open);
  const [memory, setMemory] = useState<Keepsake | null>(null);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const { data: livePond } = usePond(open);
  const { data: liveFriends } = useSWR<{ friends: FriendSummary[] }>(
    open ? `/api/friends?tz=${encodeURIComponent(timezone)}` : null, pondFetcher, { revalidateOnFocus: false },
  );
  const last = useRef({ pond: livePond, friends: liveFriends?.friends });
  const pond = livePond ?? last.current.pond;
  const friends = liveFriends?.friends ?? last.current.friends ?? [];
  useEffect(() => {
    if (livePond) last.current.pond = livePond;
    if (liveFriends) last.current.friends = liveFriends.friends;
  }, [livePond, liveFriends]);
  const close = () => useMemoryAlbum.setState({ open: false });

  const start = (action: MemoryAction) => {
    setMemory(null);
    useMemoryAlbum.setState({ open: false, action });
    if (pathname !== '/friends') router.push('/friends');
  };

  return <>
    <MemoryAlbum open={open} onClose={close} keepsakes={pond?.keepsakes}
      pinnedId={pond?.pinnedKeepsakeId} friends={friends} onSelect={setMemory} onAction={start} />
    {memory && (
      <MemoryMoment key={memory.id} memory={memory} worn={pond?.pinnedKeepsakeId === memory.id}
        partner={friends.find((friend) => friend.userId === memory.partnerId)}
        onWorn={close} onAction={start} onClose={() => setMemory(null)} />
    )}
  </>;
}
