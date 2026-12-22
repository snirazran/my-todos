'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Check, Gift, Loader2, Send, X } from 'lucide-react';
import useSWR from 'swr';
import { DragScrollRow } from '@/components/ui/DragScrollRow';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { RARITY_CONFIG } from '@/components/ui/gift-box/constants';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/quick-add/kit';
import { ItemArt, TileArt } from '@/components/ui/skins/DressingRoom';
import { BoxArt, Confetti, InviteScene, type InviteSceneHandle } from '@/components/ui/invite/InviteScene';
import styles from '@/components/ui/invite/Invite.module.css';
import {
  giftName, isBox, rewardFlies, rewardName,
  type GiftOption, type InviteConfig, type InviteItem, type InvitePhase, type InviteStatus, type RewardTier,
} from '@/components/ui/invite/inviteTypes';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { playBoxShake, playCelebrate, playEquip, playPop, playThwip } from '@/lib/catchSounds';
import { rarityEmote } from '@/lib/frogEmotes';
import { hapticImpact, hapticSelect, hapticSuccess } from '@/lib/haptics';
import { shareLink } from '@/lib/share';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { cn } from '@/lib/utils';

const FRONT_PAD = 0.641;
const SCENE_RATIO = 2089 / 1170;
const BOX_FALLS_AT = 600;
const BOX_LANDS_AT = 1010;
const READY_AT = 1500;

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load invites');
  return res.json();
};

export function InviteFriendsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useRegisterOpenSheet(open);
  const [mounted, setMounted] = useState(false);
  const reduceMotion = useReducedMotion();
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, open]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 z-[1400] bg-black/70"
          />
          <div className="pointer-events-none fixed inset-0 z-[1401] flex md:items-center md:justify-center md:p-4">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Invite a friend"
              variants={{
                hidden: { y: reduceMotion ? 0 : '100%', opacity: reduceMotion ? 0 : 1 },
                visible: { y: 0, opacity: 1 },
                exit: { y: reduceMotion ? 0 : '100%', opacity: reduceMotion ? 0 : 1 },
              }}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ type: 'tween', duration: reduceMotion ? 0.1 : 0.36, ease: [0.32, 0.72, 0, 1] }}
              className="pointer-events-auto relative h-full w-full overflow-hidden bg-[#2f7a6a] md:h-[min(54rem,calc(100dvh-2rem))] md:w-[29rem] md:rounded-[32px] md:shadow-2xl"
            >
              <InviteFlow onClose={onClose} />
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setSize({ width: node.clientWidth, height: node.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

function InviteFlow({ onClose }: { onClose: () => void }) {
  const reduce = !!useReducedMotion();
  const { data: config, error: configError, mutate: retryConfig } = useSWR<InviteConfig>('/api/invite/config', fetcher, { revalidateOnFocus: false });
  const { data: status, mutate: refreshStatus } = useSWR<InviteStatus>('/api/invite/status', fetcher, { revalidateOnFocus: false });
  const { resolvedIndices: myIndices } = useWardrobeIndices(true);
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const [panelRef, panel] = useSize<HTMLDivElement>();
  const scene = useRef<InviteSceneHandle>(null);
  const ghost = useRef<HTMLSpanElement | null>(null);
  const flight = useRef<Animation | null>(null);
  const timers = useRef<number[]>([]);
  const link = useRef<string | null>(null);
  const [phase, setPhase] = useState<InvitePhase>('pick');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [wornId, setWornId] = useState<string | null>(null);
  const [flying, setFlying] = useState<InviteItem | null>(null);
  const [rewardTier, setRewardTier] = useState<number | null>(null);
  const [boxFalling, setBoxFalling] = useState(false);
  const [boxLanded, setBoxLanded] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gifts = config?.giftOptions ?? [];
  const rewards = config?.rewards ?? [];
  const joined = status?.claimedCount ?? 0;
  const gift = gifts.find((option) => option.id === pickedId) ?? gifts[0] ?? null;
  const worn = (gifts.find((option) => option.id === wornId) ?? gifts[0])?.item ?? null;
  const nextReward = rewards.find((entry) => entry.tier > joined) ?? null;
  const reward = (phase === 'pick' && rewards.find((entry) => entry.tier === rewardTier)) || nextReward;
  const name = giftName(gift);

  const later = useCallback((run: () => void, ms: number) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  const clearTimers = () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };
  useEffect(() => () => {
    clearTimers();
    flight.current?.cancel();
  }, []);

  const pick = (option: GiftOption, tile: HTMLElement) => {
    if (option.id === gift?.id) return;
    hapticSelect();
    playPop();
    setPickedId(option.id);
    setError(null);
    flight.current?.cancel();
    const item = option.item ?? null;
    const put = () => {
      setFlying(null);
      setWornId(option.id);
      playEquip();
      scene.current?.friendCheer(rarityEmote(item?.rarity));
    };
    const to = item && scene.current?.giftSpot(item.slot);
    const base = stageRef.current?.getBoundingClientRect();
    if (reduce || !item || !to || !base) {
      put();
      return;
    }
    const from = tile.getBoundingClientRect();
    setFlying(item);
    requestAnimationFrame(() => {
      const node = ghost.current;
      if (!node) return;
      const place = (x: number, y: number, scale: number, turn: number) =>
        `translate(${x - base.left - to.width / 2}px, ${y - base.top - to.height / 2}px) scale(${scale}) rotate(${turn}deg)`;
      const start = { x: from.left + from.width / 2, y: from.top + from.height * 0.42 };
      const end = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
      node.style.width = `${to.width}px`;
      node.style.height = `${to.height}px`;
      const run = node.animate([
        { transform: place(start.x, start.y, from.width / to.width, 0), easing: 'cubic-bezier(.2,.7,.4,1)' },
        { transform: place((start.x + end.x) / 2, Math.min(start.y, end.y) - 46, 1.18, end.x > start.x ? 10 : -10), easing: 'cubic-bezier(.5,0,.8,.5)', offset: 0.55 },
        { transform: place(end.x, end.y, 0.94, 0) },
      ], { duration: 460, fill: 'both' });
      flight.current = run;
      run.onfinish = put;
    });
  };

  const createLink = async (giftOptionId: string) => {
    const res = await fetch('/api/invite/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ giftOptionId }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.code) throw new Error(data?.error || 'Failed to create invite');
    void refreshStatus();
    return `${window.location.origin}/?ref=${encodeURIComponent(data.code)}`;
  };

  const wrap = async () => {
    if (!gift || phase !== 'pick') return;
    flight.current?.cancel();
    setFlying(null);
    setWornId(gift.id);
    setError(null);
    setPhase('wrapping');
    hapticImpact();
    playPop();
    const land = () => {
      setBoxLanded(true);
      hapticImpact();
      playBoxShake();
      scene.current?.cheer('surprised');
      scene.current?.friendCheer('surprised');
    };
    if (reduce) land();
    else {
      later(() => setBoxFalling(true), BOX_FALLS_AT);
      later(land, BOX_LANDS_AT);
    }
    const shown = new Promise<void>((resolve) => later(resolve, reduce ? 0 : READY_AT));
    try {
      const [url] = await Promise.all([createLink(gift.id), shown]);
      link.current = url;
      setPhase('ready');
      scene.current?.cheer('love');
      scene.current?.friendCheer('love');
    } catch (cause) {
      console.error(cause);
      reset();
      setError('Could not wrap your gift. Try again.');
    }
  };

  const reset = () => {
    clearTimers();
    link.current = null;
    setBoxFalling(false);
    setBoxLanded(false);
    setCopied(false);
    setError(null);
    setPhase('pick');
  };

  const send = async () => {
    if (!link.current || sharing) return;
    setSharing(true);
    setError(null);
    const result = await shareLink({
      title: 'A gift for you on Frogress',
      text: `I picked a gift for you on Frogress: the ${name} 🎁 Join with my link to claim it!`,
      url: link.current,
      dialogTitle: 'Send a gift',
    });
    setSharing(false);
    if (result === 'failed') setError('Could not share your gift. Try again.');
    if (result !== 'shared' && result !== 'copied') return;
    trackAnalyticsEvent('referral_invite_shared', {
      method: result === 'shared' ? 'native_share' : 'copy_link',
      share_surface: 'invite_rewards',
    });
    setCopied(result === 'copied');
    setPhase('sent');
    hapticSuccess();
    playThwip();
    later(playCelebrate, 380);
    later(() => {
      scene.current?.cheer('celebrate');
      scene.current?.friendCheer('celebrate');
    }, 420);
  };

  const sceneWidth = Math.max(stage.width * 1.06, stage.height * 0.52);
  const sceneHeight = sceneWidth * SCENE_RATIO;
  const close = phase !== 'pick';
  const padAt = close ? stage.height * 0.64 : stage.height - panel.height + 16;
  const shift = Math.min(close ? 44 : 0, padAt - sceneHeight * FRONT_PAD);

  const copy: Record<InvitePhase, { title: string; line: ReactNode }> = {
    pick: { title: 'A gift for them, a gift for you', line: 'Pick what your friend starts with. When they join, you get yours.' },
    wrapping: { title: 'Wrapping it up…', line: name },
    ready: { title: 'Ready to send!', line: `Your friend opens the ${name} when they join with your link.` },
    sent: {
      title: copied ? 'Gift link copied!' : 'It’s on its way!',
      line: `${copied ? 'Paste it to your friend. ' : ''}${reward ? 'When they join, your gift comes too.' : 'Your friend opens it when they join.'}`,
    },
  };

  return (
    <div ref={stageRef} className="absolute inset-0 select-none overflow-hidden bg-[linear-gradient(#33a2f7_12%,#2f7a6a_55%,#376932_80%)]">
      {stage.width > 0 && (
        <InviteScene ref={scene} width={sceneWidth} shift={shift} phase={phase} live={!!config}
          gift={gift} worn={worn} reward={reward}
          rewardLabel={reward && reward !== nextReward ? `With your ${reward.label}` : 'You get'} myIndices={myIndices} boxFalling={boxFalling} boxLanded={boxLanded} />
      )}
      {phase === 'sent' && <Confetti />}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-[linear-gradient(rgba(8,52,74,.72),rgba(8,52,74,.5)_62%,transparent)] px-6 pb-12 pt-[calc(env(safe-area-inset-top)+3.75rem)] text-center text-white narrow:px-4 short:pt-[calc(env(safe-area-inset-top)+1rem)]">
        <div key={phase} className={styles.rise} aria-live="polite">
          <h2 className="mx-auto max-w-[20rem] text-balance text-[27px] font-black leading-[1.1] tracking-tight [text-shadow:0_2px_10px_rgba(3,28,46,.5)] short:max-w-[15rem] short:text-[22px]">{copy[phase].title}</h2>
          <p className="mx-auto mt-2 max-w-[20rem] text-balance text-[15px] font-bold leading-snug [text-shadow:0_1px_6px_rgba(3,28,46,.55)] short:mt-1 short:text-[13.5px]">{copy[phase].line}</p>
        </div>
      </div>

      <button type="button" onClick={onClose} aria-label="Close invite"
        className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.625rem)] z-20 grid size-11 place-items-center rounded-full bg-black/30 text-white transition-transform hover:bg-black/40 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
        <X size={21} strokeWidth={2.8} />
      </button>

      {flying && (
        <span ref={ghost} aria-hidden className="pointer-events-none absolute left-0 top-0 z-30 drop-shadow-[0_8px_8px_rgba(8,40,30,.3)]">
          {isBox(flying) ? <BoxArt item={flying} /> : <span className="relative block size-full"><ItemArt item={flying} /></span>}
        </span>
      )}

      <div ref={panelRef} inert={phase !== 'pick'}
        style={{ transform: phase === 'pick' ? 'none' : 'translateY(105%)' }}
        className={cn(styles.panel, 'absolute inset-x-0 bottom-0 z-20 rounded-t-[28px] bg-[hsl(var(--board-list))] pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4 shadow-[0_-10px_24px_-12px_rgba(8,40,30,.5)] dark:bg-background')}>
        {config ? (
          <PickPanel gifts={gifts} gift={gift} rewards={rewards} reward={reward} joined={joined} error={error}
            onPick={pick} onReward={(tier) => { hapticSelect(); setRewardTier(tier); scene.current?.cheer('love'); }} onWrap={() => void wrap()} />
        ) : configError ? (
          <div className="flex h-[15rem] flex-col items-center justify-center gap-3 px-6">
            <p className="text-[15px] font-bold text-muted-foreground">Gifts could not load.</p>
            <button type="button" onClick={() => void retryConfig()} className={SECONDARY_BUTTON}>Try again</button>
          </div>
        ) : (
          <div role="status" aria-label="Loading gifts" className="grid h-[19rem] place-items-center"><Loader2 className="size-7 animate-spin text-muted-foreground" /></div>
        )}
      </div>

      {(phase === 'ready' || phase === 'sent') && (
        <div key={phase} className={cn(styles.rise, 'absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-[26rem] flex-col gap-2.5 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]')}>
          {error && <p role="alert" className="rounded-2xl bg-white px-3 py-2 text-center text-[14px] font-bold text-[#b3261e]">{error}</p>}
          {phase === 'ready' ? (
            <>
              <button type="button" onClick={() => void send()} disabled={sharing} className={STAGE_PRIMARY}>
                {sharing ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" strokeWidth={2.8} />}
                Send it to a friend
              </button>
              <button type="button" onClick={reset} disabled={sharing} className={STAGE_SECONDARY}>Pick another gift</button>
            </>
          ) : (
            <>
              <button type="button" onClick={onClose} className={STAGE_PRIMARY}>Done</button>
              <button type="button" onClick={reset} className={STAGE_SECONDARY}>Gift another friend</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const STAGE_PRIMARY =
  'inline-flex h-14 w-full touch-manipulation items-center justify-center gap-2.5 rounded-2xl bg-[#a4dc5c] text-[17px] font-black text-[#1d3f18] shadow-[0_4px_0_#5f9a35] transition-transform active:translate-y-[3px] active:shadow-[0_1px_0_#5f9a35] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
const STAGE_SECONDARY =
  'inline-flex h-12 w-full items-center justify-center rounded-2xl bg-white text-[15px] font-black text-[#1d3a17] shadow-[0_3px_0_0_rgba(10,40,24,.35)] transition-transform active:translate-y-0.5 active:shadow-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

function PickPanel({ gifts, gift, rewards, reward, joined, error, onPick, onReward, onWrap }: {
  gifts: GiftOption[];
  gift: GiftOption | null;
  rewards: RewardTier[];
  reward: RewardTier | null;
  joined: number;
  error: string | null;
  onPick: (gift: GiftOption, tile: HTMLElement) => void;
  onReward: (tier: number) => void;
  onWrap: () => void;
}) {
  const heading = 'px-5 text-[16px] font-black tracking-tight text-foreground narrow:px-4';
  return (
    <div className="flex flex-col gap-4 short:gap-3">
      {gifts.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className={heading}>Your friend gets</h3>
          <DragScrollRow className="gap-2 px-5 py-1 narrow:px-4">
            {gifts.map((option, index) => (
              <GiftTile key={option.id} gift={option} index={index} chosen={option.id === gift?.id} onPick={(tile) => onPick(option, tile)} />
            ))}
          </DragScrollRow>
        </section>
      ) : (
        <p role="status" className="px-6 py-6 text-center text-[15px] font-bold text-muted-foreground">Welcome gifts are being restocked. Try again a little later.</p>
      )}

      {rewards.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className={cn(heading, 'flex items-baseline justify-between gap-3')}>
            You get
            <span className="text-[13px] font-bold tracking-normal text-muted-foreground">
              {joined === 0 ? 'No friends joined yet' : `${joined} ${joined === 1 ? 'friend' : 'friends'} joined`}
            </span>
          </h3>
          <div className="mx-5 flex gap-2 narrow:mx-4">
            {rewards.map((entry) => (
              <RewardStep key={entry.tier} reward={entry} earned={joined >= entry.tier} chosen={reward?.tier === entry.tier} onSelect={() => onReward(entry.tier)} />
            ))}
          </div>
        </section>
      )}

      <div className="px-5 narrow:px-4">
        {error && <p role="alert" className="mb-2 text-center text-[13.5px] font-bold text-destructive">{error}</p>}
        <button type="button" onClick={onWrap} disabled={!gift} className={cn(PRIMARY_BUTTON, 'h-14 text-[17px] short:h-12')}>
          <span className="truncate">{gift ? `Wrap the ${giftName(gift)}` : 'No gifts right now'}</span>
        </button>
      </div>
    </div>
  );
}

function GiftTile({ gift, index, chosen, onPick }: { gift: GiftOption; index: number; chosen: boolean; onPick: (tile: HTMLElement) => void }) {
  const item = gift.item ?? null;
  return (
    <button type="button" aria-pressed={chosen} onClick={(event) => onPick(event.currentTarget)}
      aria-label={`${giftName(gift)}${item ? `, ${RARITY_CONFIG[item.rarity].label}` : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
      className="shop-tile-rise group w-[86px] shrink-0 touch-manipulation rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 short:w-[72px]">
      <TileArt rarity={item?.rarity ?? 'common'} tone="closet"
        className={cn('transition-[transform,box-shadow] duration-150 group-active:scale-95', chosen && 'ring-[3px] ring-inset ring-primary')}>
        {!item ? <Gift aria-hidden className="absolute inset-0 m-auto size-7 text-muted-foreground" /> : isBox(item) ? <BoxArt item={item} paused /> : <ItemArt item={item} />}
        {chosen && (
          <span className={cn(styles.pop, 'absolute right-1 top-1 grid size-[22px] place-items-center rounded-full bg-primary text-primary-foreground')}>
            <Check size={14} strokeWidth={4} />
          </span>
        )}
      </TileArt>
    </button>
  );
}

function RewardStep({ reward, earned, chosen, onSelect }: { reward: RewardTier; earned: boolean; chosen: boolean; onSelect: () => void }) {
  const item = reward.item ?? null;
  const flies = rewardFlies(reward);
  return (
    <button type="button" aria-pressed={chosen} onClick={onSelect}
      aria-label={`${reward.label}: ${rewardName(reward)}${earned ? ', earned' : ''}`}
      className={cn('relative flex min-h-[60px] min-w-0 flex-1 touch-manipulation flex-col items-center justify-center rounded-2xl bg-card px-1 py-1.5 shadow-[0_0_0_1px_rgba(15,23,42,0.07)] outline-none transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-primary dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]',
        chosen && 'shadow-[inset_0_0_0_2px_#f0b43c] dark:shadow-[inset_0_0_0_2px_#f0b43c]')}>
      <span className="relative grid h-10 w-full place-items-center short:h-8">
        {item ? (
          <span className={cn('relative block', isBox(item) ? 'size-9 short:size-8' : 'size-11 short:size-9')}>
            {isBox(item) ? <BoxArt item={item} paused /> : <ItemArt item={item} />}
          </span>
        ) : flies > 0 ? <FlyAmount amount={flies} size={19} className="font-black text-foreground" /> : <Gift aria-hidden className="size-6 text-muted-foreground" />}
      </span>
      <span className="truncate text-[12.5px] font-bold leading-tight text-muted-foreground">{reward.label}</span>
      {earned && (
        <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-[hsl(var(--board-list))]">
          <Check size={12} strokeWidth={4.5} />
        </span>
      )}
    </button>
  );
}
