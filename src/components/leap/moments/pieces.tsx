'use client';

import type { CSSProperties, ReactNode, Ref } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { RewardFly } from '@/components/ui/FlyAmount';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { prizeFor } from '@/lib/plus/rewards';
import { prizeName } from '@/lib/plusPaywall';
import type { BonusReward, BonusRewards, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { giftRiveIndexFor } from '../leapGifts';
import { LeapPrizeTile } from '../LeapPrizeTile';
import styles from './Moments.module.css';

export function MomentFrog({ ref, className }: { ref?: Ref<FrogHandle>; className?: string }) {
  const { indices } = useWardrobeIndices(true);
  return (
    <span aria-hidden className={cn(styles.frog, className)}>
      <Frog ref={ref} width="100%" height="100%" visualOffsetY={0} indices={indices} placeholder />
    </span>
  );
}

export function Pad({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn(styles.pad, className)}>
      <svg aria-hidden viewBox="0 0 330 104">
        <ellipse className={styles.wakeOuter} cx="165" cy="58" rx="160" ry="42" />
        <ellipse className={styles.wakeInner} cx="165" cy="58" rx="148" ry="37" />
        <path fill="#5e9a39" d="M25 60a140 35 0 1 1 280 0 140 35 0 0 1-126 35l-18-16-29 15Q25 88 25 60" />
        <path fill="#aee05b" d="M25 50a140 35 0 1 1 280 0 140 35 0 0 1-126 35l-18-16-29 15Q25 78 25 50" />
        <ellipse cx="165" cy="50" rx="92" ry="17" fill="#2e633a" opacity=".2" />
        <path d="M45 47q22-17 72-20m100 47q43-6 64-18" stroke="#fffcd0" strokeWidth="4" strokeLinecap="round" opacity=".5" fill="none" />
      </svg>
      {children}
    </div>
  );
}

const DROPS = [200, 222, 246, 294, 318, 340];

export function Splash({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  if (!on || reduce) return null;
  return (
    <span aria-hidden className={styles.splash}>
      <i /><i />
      {DROPS.map((angle) => (
        <b key={angle} style={{
          '--dx': `${Math.cos((angle * Math.PI) / 180) * 128}px`,
          '--dy': `${Math.sin((angle * Math.PI) / 180) * 74}px`,
        } as CSSProperties} />
      ))}
    </span>
  );
}

const rewardItem = (view: LeapView, reward: BonusReward) =>
  prizeFor(reward, view.rewardCatalog as Parameters<typeof prizeFor>[1]);

export function rewardLabel(view: LeapView, reward: BonusReward) {
  return prizeName(rewardItem(view, reward));
}

export function giftSrc(view: LeapView, rewards: BonusRewards) {
  const boxes = rewards.filter((reward) => reward.type === 'BOX' && reward.itemId);
  if (!boxes.length) return null;
  const best = Math.max(...boxes.map((reward) =>
    giftRiveIndexFor(view.rewardCatalog, 'itemId' in reward ? reward.itemId : undefined)));
  return `/leap/gift-${Math.min(2, Math.max(0, best))}.webp`;
}

export function GiftImage({ view, rewards, className }: {
  view: LeapView;
  rewards: BonusRewards;
  className?: string;
}) {
  const src = giftSrc(view, rewards) ?? '/leap/gift-0.webp';
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={src} alt="" draggable={false} className={className} />;
}

function LootArt({ view, reward }: { view: LeapView; reward: BonusReward }) {
  if (reward.type === 'FLIES') return <RewardFly size={56} className="size-9" />;
  if (reward.type === 'BOX') return <GiftImage view={view} rewards={[reward]} className="size-9 object-contain" />;
  return <LeapPrizeTile reward={reward} view={view} compact className="!w-9" />;
}

export function Loot({ view, rewards, plus = false, label, onClick }: {
  view: LeapView;
  rewards: BonusRewards;
  plus?: boolean;
  label: string;
  onClick?: () => void;
}) {
  const items = [...rewards].sort((a, b) => Number(a.type === 'FLIES') - Number(b.type === 'FLIES'));
  const content = (
    <>
      <strong>{label}</strong>
      <span>
        {items.map((reward, i) => (
          <span key={i}><LootArt view={view} reward={reward} />{rewardLabel(view, reward)}</span>
        ))}
      </span>
    </>
  );
  return onClick
    ? <button type="button" className={styles.loot} data-plus={plus || undefined} onClick={onClick}>{content}</button>
    : <div className={styles.loot} data-plus={plus || undefined}>{content}</div>;
}

export function PlusBubble({ view, rewards, className, onClick, popped = false }: {
  view: LeapView;
  rewards: BonusRewards;
  className?: string;
  onClick?: () => void;
  popped?: boolean;
}) {
  return (
    <motion.button type="button" onClick={(event) => { event.stopPropagation(); onClick?.(); }}
      className={cn(styles.bubble, className)} data-popped={popped || undefined}
      aria-label="Your extra gift with Plus" whileTap={{ scale: 0.9 }}>
      <span className={styles.bubbleGift}><GiftImage view={view} rewards={rewards} /></span>
      <span className={styles.bubbleSkin} />
      <span className={styles.plusTag}>PLUS</span>
    </motion.button>
  );
}

export function WeekStamps({ earned, required, fresh }: { earned: number; required: number; fresh: boolean }) {
  return (
    <span aria-hidden className={styles.stamps}>
      {Array.from({ length: required }, (_, i) => (
        <i key={i} data-on={i < earned - 1 || (i === earned - 1 && fresh) || undefined} />
      ))}
    </span>
  );
}

export function LilyPlace({ league, src, dip, crouch, children }: {
  league: number;
  src: string;
  dip: boolean;
  crouch: boolean;
  children?: ReactNode;
}) {
  return (
    <span className={styles.lily} data-league={league} data-crouch={crouch || undefined}>
      <span className={styles.lilyWake} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} className={dip ? styles.padDip : undefined} />
      {children}
    </span>
  );
}
