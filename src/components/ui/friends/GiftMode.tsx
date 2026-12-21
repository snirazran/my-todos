'use client';

import { createContext, useContext } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import type { FriendSummary } from '@/lib/friends/indices';
import { Icon } from '@/components/ui/Icon';
import { readGiftData, timezone } from './GiftKit';

const GiftMode = createContext<{ friend?: FriendSummary; exit: () => void } | null>(null);
export const useGiftMode = () => useContext(GiftMode);

export function GiftModeProvider({ to, children }: { to: string | null; children: React.ReactNode }) {
  const router = useRouter();
  const { data } = useSWR<{ friends: FriendSummary[] }>(
    to ? '/api/friends?tz=' + encodeURIComponent(timezone()) : null, readGiftData,
  );
  const friend = data?.friends?.find(f => f.userId === to);
  return <GiftMode.Provider value={to ? { friend, exit: () => router.replace('/shop', { scroll: false }) } : null}>
    {children}
  </GiftMode.Provider>;
}

export function GiftModeBanner() {
  const mode = useGiftMode();
  if (!mode) return null;
  const name = mode.friend?.name || mode.friend?.frogName;
  return <div className="mt-2 flex min-h-12 items-center gap-2 rounded-2xl bg-[#ffe8ed] px-2 text-sm font-black text-[#943350]">
    <Icon name="closetGifts" className="size-9 shrink-0" />
    <span className="min-w-0 flex-1 truncate">{name ? 'Pick a gift for ' + name : 'Gift mode'}</span>
    <button type="button" onClick={mode.exit} className="min-h-11 shrink-0 px-2 underline underline-offset-2">Exit</button>
  </div>;
}
