'use client';
import React from 'react';
import useSWR from 'swr';
import { ChevronRight, Sparkle } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import Fly from '@/components/ui/fly';
import { PackArt } from '@/components/ui/packs/PackArt';
import { packTierForColor } from '@/lib/packs/tiers';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { POND_PILL, POND_ROW_PRESS } from './PondSocial';
import { POND_BANNER } from './PondStage';
import { openInvitePeek } from '@/components/ui/invite/invitePeek';
import { inviteSteps, rewardFlies, rewardName, type InviteConfig, type InviteItem, type InviteStatus } from '@/components/ui/invite/inviteTypes';
import { cn } from '@/lib/utils';
import styles from './GrowPondCard.module.css';

const fetcher = async (url: string) => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load gifts'); return response.json(); };

const STARS = [
  { x: -37, y: -17, size: 15 },
  { x: -25, y: -37, size: 10 },
  { x: 2, y: -46, size: 13 },
  { x: 27, y: -35, size: 11 },
  { x: 38, y: -13, size: 15 },
];

function PrizeTease({ item, flies, playing }: { item?: InviteItem | null; flies: number; playing: boolean }) {
  if (!item && !flies) return <span aria-hidden className={styles.stage} />;
  return (
    <span aria-hidden className={styles.stage} data-playing={playing || undefined}>
      <span className={styles.glow} />
      <span className={styles.shade} />
      {STARS.map(({ x, y, size }) => (
        <Sparkle key={x} className={styles.star} fill="currentColor" strokeWidth={1.5}
          style={{ '--x': `${x}px`, '--y': `${y}px`, '--size': `${size}px` } as React.CSSProperties} />
      ))}
      <span className={styles.prize}>
        {!item ? <span className="grid size-full place-items-center"><Fly size={54} interactive={false} /></span>
          : item.slot === 'container' ? <span className="grid size-full place-items-center"><PackArt tier={packTierForColor(item.riveIndex)} className="h-full" /></span>
          : <ItemArt item={item} frogScale="118%" />}
      </span>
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
  const { data: status } = useSWR<InviteStatus>(enabled ? '/api/invite/status' : null, fetcher, { revalidateOnFocus: false });
  const steps = config && status ? inviteSteps(config.rewards, status) : [];
  const best = [...steps].reverse().find((step) => !step.got);
  const title = !best || best.more === 1 ? 'Invite a friend' : `Invite ${best.more}${best.have ? ' more' : ''} friends`;
  const line = !config || !status ? '\u00a0' : !best ? 'They start with a gift from you'
    : best.reward.item?.slot === 'container' || !best.reward.item ? `Win ${best.reward.item ? 'a ' : ''}${rewardName(best.reward)}` : `Win the ${best.reward.item.name}`;
  return (
    <div className={cn(POND_BANNER, POND_ROW_PRESS, 'relative active:scale-100 has-[[data-hint]:active]:scale-[0.985]')}>
      <button type="button" data-hint="invite-friend" onClick={onInvite} aria-label={title}
        className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
      <button type="button" disabled={!best} aria-label={best ? `See the ${rewardName(best.reward)}` : 'Your friend’s gift'}
        onClick={(event) => best && openInvitePeek({ steps, tier: best.reward, from: event.currentTarget, onInvite })}
        className="relative -mx-1 shrink-0 rounded-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
        <PrizeTease item={best ? best.reward.item : status && config?.giftOptions[0]?.item} flies={best ? rewardFlies(best.reward) : 0} playing={!paused && !reduceMotion} />
      </button>
      <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-black leading-tight text-foreground">{title}</span>
        <span className="mt-0.5 line-clamp-2 break-words text-[12.5px] font-semibold leading-tight text-[#456044] dark:text-[#b9d4b4]">{line}</span>
        {best ? <InviteTrack progress={best.have} target={best.total} /> : null}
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
