'use client';

import { useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { SeasonLanePill } from '@/components/quests/SeasonTrackParts';
import Fly from '@/components/ui/fly';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { Icon } from '@/components/ui/Icon';
import { hasItemArt } from '@/components/ui/skins/ItemArt';
import { prizeName } from '@/lib/plusPaywall';
import type { PreviewPrize, PreviewTier, Prize } from '@/lib/plus/rewards';
import { PrizeArt } from './PrizeArt';
import styles from './SeasonExample.module.css';

// Some older hand items have no standalone image in the Rive export.
export function needsPhoneArt(item: Prize['item']) {
  return item?.slot === 'hand_item' && /^(cell[ -]?phone|phone|smartphone)$/i.test(item.name.trim()) && !hasItemArt(item);
}

export function PhoneArt({ held = false }: { held?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 64 80" className={held ? styles.heldPhone : styles.rewardArt}>
      <g transform="rotate(14 32 40)">
        <rect x="12" y="5" width="40" height="70" rx="8" fill="#365275" stroke="#172e42" strokeWidth="3" />
        <rect x="16" y="12" width="32" height="52" rx="4" fill="#9ae1ef" />
        <path d="m16 42 25-30h5L16 50z" fill="#fff" opacity=".6" />
        <circle cx="32" cy="69.5" r="2.4" fill="#fff" />
        <path d="M26 9h12" stroke="#b5c9da" strokeWidth="2" strokeLinecap="round" />
        <path d="M32 50Q16 38 24 33q4-3 8 2 5-5 9-1 6 6-9 16" fill="#ff819c" stroke="#933457" strokeWidth="2" />
      </g>
    </svg>
  );
}

function RewardArt({ prize }: { prize: Prize }) {
  const reduced = useReducedMotion();
  const item = prize.item;
  if (needsPhoneArt(item)) return <PhoneArt />;
  if (prize.reward.type === 'FLIES') return <span className={styles.currency}><Fly interactive={false} size={110} paused /></span>;
  if (item?.slot === 'container') {
    return <span className={styles.gift} aria-hidden><GiftRive color={item.riveIndex} paused={!!reduced} /></span>;
  }
  if (prize.reward.type === 'BOX' && !item) {
    return <Icon name="closetGifts" className={styles.rewardArt} />;
  }
  if (item && item.slot !== 'background' && !hasItemArt(item)) {
    return <Icon name={item.slot === 'hand_item' ? 'closetHeld' : item.slot === 'hat' ? 'closetHats' : 'wardrobe'} className={styles.rewardArt} />;
  }
  return <PrizeArt prize={prize} className={styles.rewardArt} />;
}

function TierRail({ tiers, current, selected, onSelect }: {
  tiers: PreviewTier[];
  current: number;
  selected: number;
  onSelect: (tier: number) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const index = tiers.findIndex(({ tier }) => tier === selected);

  useLayoutEffect(() => {
    const list = rail.current;
    const active = list?.children[index] as HTMLButtonElement | undefined;
    if (!list || !active) return;
    if (list.contains(document.activeElement)) active.focus({ preventScroll: true });
    const center = () => active.offsetLeft + (active.offsetWidth - list.clientWidth) / 2;
    list.scrollTo({ left: center(), behavior: reduced ? 'instant' : 'smooth' });
    const resize = new ResizeObserver(() => {
      if (active.offsetLeft < list.scrollLeft || active.offsetLeft + active.offsetWidth > list.scrollLeft + list.clientWidth) {
        list.scrollLeft = center();
      }
    });
    resize.observe(list);
    return () => resize.disconnect();
  }, [index, reduced]);

  const go = (to: number) => {
    if (tiers[to] && to !== index) onSelect(tiers[to].tier);
  };
  return (
    <div className={styles.rail} role="group" aria-label="Season tiers">
      <button type="button" aria-label="Previous tier" disabled={index === 0} onClick={() => go(index - 1)}>
        <ChevronLeft strokeWidth={3} aria-hidden />
      </button>
      <div className={styles.stops} ref={rail} onKeyDown={(e) => {
        const to = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tiers.length - 1 }[e.key];
        if (to == null) return;
        e.preventDefault();
        go(to);
      }}>
        {tiers.map(({ tier }, i) => (
          <button key={tier} type="button" aria-pressed={selected === tier}
            aria-label={`Tier ${tier}, ${tier <= current ? 'reached' : 'upcoming'}`}
            tabIndex={selected === tier ? 0 : -1} data-reached={tier <= current}
            onClick={() => go(i)}>
            <span>{tier}{tier <= current && <Check size={14} strokeWidth={4} aria-hidden />}</span>
          </button>
        ))}
      </div>
      <button type="button" aria-label="Next tier" disabled={index === tiers.length - 1} onClick={() => go(index + 1)}>
        <ChevronRight strokeWidth={3} aria-hidden />
      </button>
    </div>
  );
}

function SeasonLane({ prizes, onTry }: { prizes: Prize[]; onTry?: (index: number) => void }) {
  const lane = onTry ? 'plus' : 'free';
  return (
    <div className={styles.lane} data-lane={lane}>
      <SeasonLanePill lane={lane} />
      <div className={styles.prizes} data-stack={prizes.length > 1}>
        {prizes.map((prize, index) => {
          const name = prizeName(prize);
          const content = <>
            <span className={styles.artwork} data-slot={prize.item?.slot}><RewardArt prize={prize} /></span>
            <strong data-long={name.length > 14}>{name}</strong>
          </>;
          return onTry ? (
            <button type="button" key={index} aria-label={`Preview ${name}`} onClick={() => onTry(index)}>
              {content}
            </button>
          ) : <div key={index}>{content}</div>;
        })}
      </div>
    </div>
  );
}

export function SeasonExample({ prize, onTry, onSelect }: {
  prize: PreviewPrize;
  onTry: (index: number) => void;
  onSelect: (tier: number) => void;
}) {
  const { track, reached, tier } = prize;
  const plus = track?.plus.length ? track.plus : [prize];
  const free = track?.free ?? [];
  const tiers = track?.tiers ?? [];
  const selected = tiers.findIndex((row) => row.tier === tier);
  const steps = tiers[selected]?.stepsLeft;
  const browse = tiers.length > 1 && selected !== -1;
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const message = reached ? `Tier ${tier} reached!` : steps
    ? `${steps} ${steps === 1 ? 'step' : 'steps'} to Tier ${tier}` : `Reach Tier ${tier}`;
  const rewards = !free.length ? (plus.length === 1 ? 'this prize' : 'these prizes')
    : free.length + plus.length === 2 ? 'both rewards' : 'all ' + (free.length + plus.length) + ' rewards';
  return (
    <section className={styles.pass} aria-label="Season pass">
      <div className={styles.ticket} data-browse={browse}
        onPointerDown={(event) => {
          swiped.current = false;
          start.current = null;
          if (!browse || !event.isPrimary || event.button !== 0) return;
          if (event.target instanceof Element && event.target.closest('[role="group"]')) return;
          start.current = event.clientX;
        }}
        onClickCapture={(event) => {
          // Touch browsers can synthesize a click on the new prize after a swipe.
          if (swiped.current && event.detail) event.stopPropagation();
        }}
        onPointerCancel={() => { start.current = null; }}
        onPointerUp={(event) => {
          if (start.current == null) return;
          const distance = event.clientX - start.current;
          start.current = null;
          if (Math.abs(distance) < 44) return;
          swiped.current = true;
          const target = tiers[selected + (distance > 0 ? -1 : 1)];
          if (target) onSelect(target.tier);
        }}>
        <div className={styles.cover}>
          {track?.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={track.cover} alt="" draggable={false} />
          )}
          <h2 data-long={prize.season.length > 17}>{prize.season}</h2>
        </div>
        {browse && track && <TierRail tiers={tiers} current={track.currentTier} selected={tier} onSelect={onSelect} />}
        <div className={styles.details} aria-live="polite" aria-atomic>
          <h3>{message}</h3>
          <p>{reached ? `With Plus, you can collect ${rewards}.` : `Finish tasks for ${rewards} with Plus.`}</p>
          <div key={tier} className={styles.lanes}>
            {free.length > 0 && (
              <>
                <SeasonLane prizes={free} />
                <span className={styles.and}><Plus size={20} strokeWidth={4} aria-hidden /></span>
              </>
            )}
            <SeasonLane prizes={plus} onTry={onTry} />
          </div>
        </div>
      </div>
    </section>
  );
}
