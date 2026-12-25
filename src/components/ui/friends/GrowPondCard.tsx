'use client';
import React from 'react';
import useSWR from 'swr';
import { ChevronRight } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { PackArt } from '@/components/ui/packs/PackArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { POND_PILL, POND_ROW_PRESS } from './PondSocial';
import { POND_BANNER } from './PondStage';
import { openInvitePeek } from '@/components/ui/invite/invitePeek';
import type { InviteItem, RewardTier } from '@/components/ui/invite/inviteTypes';
import { cn } from '@/lib/utils';

type InviteConfig = { rewards: RewardTier[] };
const fetcher = async (url: string) => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load gifts'); return response.json(); };

function RewardArt({ item, paused }: { item?: InviteItem | null; paused: boolean }) {
  return (
    <span aria-hidden className="relative block size-14">
      {item && item.slot !== 'container' ? (
        <ItemArt item={item} frogScale="118%" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center drop-shadow-[1px_3px_0.5px_rgba(28,30,70,0.22)]">
          <PackArt tier={packTierForColor(item?.riveIndex)} lively={!paused} className="h-[108%]" />
        </span>
      )}
    </span>
  );
}

function InviteTrack({ progress, target }: { progress: number; target: number }) {
  const pct = Math.min(100, Math.max(0, (progress / Math.max(1, target)) * 100));
  return (
    <span className="mt-2 flex items-center gap-2">
      <span className="relative h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-[#f5b93a] shadow-[inset_0_-2px_0_rgba(168,104,14,0.35),inset_0_2px_0_rgba(255,255,255,0.45)] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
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
    <div className={cn(POND_BANNER, POND_ROW_PRESS, 'relative active:scale-100 has-[>button[data-hint]:active]:scale-[0.985]')}>
      <button type="button" data-hint="invite-friend" onClick={onInvite} aria-label={title}
        className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
      <button type="button" disabled={!next} aria-label={prize ? `See the ${prize}` : 'See your gift'}
        onClick={(event) => next && openInvitePeek({ tiers: config?.rewards ?? [], tier: next, joined: claimed, from: event.currentTarget, onInvite })}
        className="relative -mx-1 shrink-0 rounded-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
        <RewardArt item={next?.item} paused={paused || !!reduceMotion} />
      </button>
      <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-black leading-tight text-foreground">{title}</span>
        <span className="mt-0.5 line-clamp-2 break-words text-[12.5px] font-semibold leading-tight text-[#456044] dark:text-[#b9d4b4]">
          {prize ? 'Unlock the ' + prize : 'You both get a gift'}
        </span>
        {next && status ? <InviteTrack progress={claimed} target={next.tier} /> : null}
      </span>
      {emphasize ? (
        <span className={cn(POND_PILL, 'pointer-events-none relative bg-primary text-primary-foreground shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]')}>
          Invite
        </span>
      ) : (
        <ChevronRight className="pointer-events-none relative h-4 w-4 shrink-0 text-muted-foreground/50" aria-hidden />
      )}
    </div>
  );
}
