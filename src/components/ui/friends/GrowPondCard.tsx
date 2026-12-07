'use client';
import React from 'react';
import useSWR from 'swr';
import { ChevronRight } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { POND_PILL, POND_ROW, POND_ROW_PRESS } from './PondSocial';
import type { Rarity } from '@/lib/skins/catalog';
import { cn } from '@/lib/utils';

type RewardItem = { id: string; name: string; slot: 'skin' | 'hat' | 'body' | 'hand_item' | 'container'; riveIndex: number; rarity?: Rarity; icon?: string };
type RewardTier = { tier: number; label: string; item?: RewardItem | null };
type InviteConfig = { rewards: RewardTier[] };
const fetcher = async (url: string) => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load gifts'); return response.json(); };

function RewardArt({ item, paused }: { item?: RewardItem | null; paused: boolean }) {
  return (
    <span aria-hidden className="relative -mb-1 -mt-9 h-[84px] w-[84px] shrink-0 self-end">
      {item && item.slot !== 'container' ? (
        <ItemArt item={item} frogScale="118%" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center drop-shadow-[1px_3px_0.5px_rgba(28,30,70,0.22)]">
          <span className="h-[118%] w-[118%] -translate-y-[6%]">
            <GiftRive className="h-full w-full" color={item?.riveIndex ?? 0} paused={paused} />
          </span>
        </span>
      )}
    </span>
  );
}

function InviteTrack({ progress, target }: { progress: number; target: number }) {
  const pct = Math.min(100, Math.max(0, (progress / Math.max(1, target)) * 100));
  return (
    <span className="mt-2 flex items-center gap-2">
      <span className="relative h-3.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)] dark:bg-white/10">
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-[#f5b93a] shadow-[inset_0_-2px_0_rgba(168,104,14,0.35),inset_0_2px_0_rgba(255,255,255,0.45)] transition-[width] duration-500 ease-out"
          style={{ width: `max(14px, ${pct}%)` }}
        />
      </span>
      <span className="shrink-0 text-[13px] font-black tabular-nums text-foreground">
        {progress}<span className="text-muted-foreground">/{target}</span>
      </span>
    </span>
  );
}

export function GrowPondCard({ onInvite, enabled, emphasize = false, paused = false }: {
  onInvite: () => void; enabled: boolean; emphasize?: boolean; paused?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const { data: config } = useSWR<InviteConfig>(enabled ? '/api/invite/config' : null, fetcher, { revalidateOnFocus: false });
  const { data: status } = useSWR<{ claimedCount: number }>(enabled ? '/api/invite/status' : null, fetcher, { revalidateOnFocus: false });
  const claimed = status?.claimedCount ?? 0;
  const next = config?.rewards.find((reward) => reward.tier > claimed);
  const remaining = next ? Math.max(1, next.tier - claimed) : 0;
  const prize = next?.item?.name;
  const title = remaining > 1 ? 'Invite ' + remaining + ' friends' : 'Invite a friend';
  return (
    <button
      type="button"
      data-hint="invite-friend"
      onClick={onInvite}
      className={cn('flex w-full items-center gap-3 py-3 pl-3 pr-3 md:pr-3.5', POND_ROW, POND_ROW_PRESS)}
    >
      <RewardArt item={next?.item} paused={paused || !!reduceMotion} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-black leading-tight text-foreground">{title}</span>
        <span className="mt-0.5 truncate text-[12.5px] font-semibold leading-tight text-muted-foreground">
          {prize ? 'Unlock the ' + prize : 'You both get a gift'}
        </span>
        {next && status ? <InviteTrack progress={claimed} target={next.tier} /> : null}
      </span>
      {emphasize ? (
        <span className={cn(POND_PILL, 'bg-primary text-primary-foreground shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]')}>
          Invite
        </span>
      ) : (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50" aria-hidden />
      )}
    </button>
  );
}
