'use client';

import type { CSSProperties } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Icon } from '@/components/ui/Icon';
import { RewardFly } from '@/components/ui/FlyAmount';
import { hapticImpact, hapticTick } from '@/lib/haptics';
import { playBoxPop, playFlyLand, playPop, playThwip } from '@/lib/catchSounds';
import { peekTile } from '@/components/ui/win/prizePeek';
import type { BonusReward, BonusRewards, LeapView } from '@/lib/leap/types';
import { cn } from '@/lib/utils';
import { giftRiveIndexFor } from '../leapGifts';
import { LeapPrizeTile } from '../LeapPrizeTile';
import { useEachStep } from './LeapMoment';
import { LivePack, Perch, rewardLabel, Splash } from './pieces';
import styles from './GiftPads.module.css';

const FALL = 420;
const STEP = 640;

export type PadGift = { reward: BonusReward; from: BonusReward | null; turn: number };

export const padTurns = (gifts: PadGift[]) => gifts.filter((gift) => gift.turn >= 0).length;

export function padGifts(view: LeapView, rewards: BonusRewards, previous: BonusRewards = []): PadGift[] {
  const weight = (reward: BonusReward) => {
    if (reward.type === 'FLIES') return -1;
    return reward.type === 'BOX' ? 10 + giftRiveIndexFor(view.rewardCatalog, reward.itemId) : 5;
  };
  const sorted = (list: BonusRewards) => [...list].sort((a, b) => weight(b) - weight(a));
  const before = sorted(previous);
  let turn = 0;
  return sorted(rewards).map((reward) => {
    const match = before.findIndex((entry) => entry.type === reward.type);
    const from = match < 0 ? null : before.splice(match, 1)[0];
    const same = !!from && rewardLabel(view, from) === rewardLabel(view, reward);
    return { reward, from, turn: same ? -1 : turn++ };
  });
}

export function padBeats(start: number, count: number) {
  return Array.from({ length: count }, (_, i) => [start + i * STEP, start + i * STEP + FALL]).flat();
}

export function padsEnd(start: number, count: number) {
  return start + Math.max(0, count - 1) * STEP + FALL;
}

export function usePadSounds(active: boolean, gifts: PadGift[], local: number, sealed = false) {
  const reduce = useReducedMotion();
  const moving = gifts.filter((gift) => gift.turn >= 0);
  const step = Math.max(0, Math.min(local, moving.length * 2));
  useEachStep(active && !reduce ? step : 0, (at) => {
    const index = Math.floor((at - 1) / 2);
    const landing = at % 2 === 0;
    if (sealed) {
      if (!landing) return;
      playPop(3 + index);
      hapticTick();
      return;
    }
    if (!landing) {
      if (!moving[index].from) playThwip({ duration: 0.24 });
      return;
    }
    if (moving[index].from && moving[index].reward.type !== 'FLIES') playBoxPop();
    else playFlyLand(3 + index * 2, index === moving.length - 1);
    hapticImpact();
  });
}

function GiftArt({ view, reward, small, live }: { view: LeapView; reward: BonusReward; small: boolean; live: boolean }) {
  if (reward.type === 'FLIES') return <span className={styles.fly}><RewardFly size={small ? 84 : 112} /></span>;
  if (reward.type === 'BOX') return <LivePack view={view} rewards={[reward]} live={live} className="w-full" />;
  return <LeapPrizeTile reward={reward} view={view} compact className="!w-full" />;
}

export function GiftPads({ view, gifts, local, sealed = false, plus = false, small = false, ready = false, busy = false, still = false, onTap, onPeek }: {
  view: LeapView;
  gifts: PadGift[];
  local: number;
  sealed?: boolean;
  plus?: boolean;
  small?: boolean;
  ready?: boolean;
  busy?: boolean;
  still?: boolean;
  onTap?: () => void;
  onPeek?: (reward: BonusReward, from: Element) => void;
}) {
  const compact = small || gifts.length > 3;
  return (
    <ul className={styles.row} data-sealed={sealed || undefined} data-plus={plus || undefined}
      data-small={compact || undefined} data-still={still || undefined} data-many={gifts.length > (plus ? 2 : 3) || undefined} style={{ '--count': gifts.length } as CSSProperties}>
      {gifts.map(({ reward, from, turn }, i) => {
        const phase = turn < 0 ? 2 : Math.max(0, Math.min(2, local - turn * 2));
        const landed = phase === 2;
        const shown = from && !landed ? from : reward;
        const changed = !!from && turn >= 0;
        const visible = landed || !!from;
        return (
          <li key={i} className={styles.item} data-shown={visible || phase === 1 || undefined}>
            <button ref={peekTile(reward)} type="button" disabled={!(onTap || onPeek) || !ready || busy} aria-label={rewardLabel(view, reward)}
              onClick={(event) => {
                event.stopPropagation();
                if (onPeek) onPeek(reward, event.currentTarget);
                else onTap?.();
              }}>
              {sealed ? <span className={styles.shell} /> : <Perch className={styles.pad} dip={!still && landed && !from}><Splash on={!still && landed && !from} /></Perch>}
              {!sealed && reward.type === 'BOX' && <span aria-hidden className={styles.shadow} data-on={landed || undefined} />}
              <span className={cn(styles.art, !from && !sealed && styles.falling)} data-phase={phase}
                data-grow={(changed && phase === 1) || undefined}>
                <span key={landed && changed ? 'new' : 'old'} className={cn(styles.body,
                  !still && landed && turn >= 0 && (changed ? styles.burst : styles.land),
                  landed && ready && !busy && onTap && reward.type !== 'FLIES' && styles.wiggle,
                  busy && reward.type !== 'FLIES' && styles.busy)}>
                  <GiftArt view={view} reward={shown} small={compact || sealed} live={landed && ready && !busy && !!onPeek} />
                </span>
              </span>
              {landed && changed && <span aria-hidden className={styles.rays} />}
            </button>
            <span className={styles.label} data-on={visible || undefined} data-new={(!still && landed && turn >= 0) || undefined}
              key={landed ? 'after' : 'before'}>
              {plus && <Icon name="frogPlus" className={styles.tag} />}
              {rewardLabel(view, shown)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
