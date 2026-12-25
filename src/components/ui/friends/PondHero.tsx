'use client';

import { Icon } from '@/components/ui/Icon';
import { PondRace, PondRaceButton } from '@/components/fly-game/PondRace';
import { MobileMenuCluster } from '@/components/ui/siteHeader';
import { HEADER_CONTROL_ICON_BUTTON, MobileHeaderActions } from '@/components/ui/MobileHeaderActions';
import { PinnedSticker } from './PondSticker';
import { PondPlank, PondPost } from './PondPlank';
import { PlusPad } from './PlusPad';
import { PlusFirefly } from './PlusFirefly';
import { FocusBubble, FOCUS_BOB, useFocusLeft } from './FocusBubble';
import { AchievementBadge } from '@/components/quests/AchievementBadge';
import { BadgeSpot } from '@/components/ui/badges/BadgeSpot';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import React from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Headphones, Plus, UserPlus, Users } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { LeagueFrogFace } from '@/components/ui/BuddyBadge';
import { QuestTrack } from '@/components/ui/QuestTrack';
import { QuestRewardTileBadge } from '@/lib/questClaims';
import { POND_PILL, POND_ROW_PRESS } from './PondSocial';
import { GrowPondCard } from './GrowPondCard';
import { FRIEND_PADS, MY_PAD, pickSeats, readSeen, SIGN_SRC, writeSeen, type Pad } from './pondPads';
import { PondStage, POND_BANNER } from './PondStage';
import { isKeepsakeId, type Keepsake } from '@/lib/friends/social';
import { MemoryArt } from '@/components/ui/memories/MemoryArt';
import { MemorySpot } from '@/components/ui/memories/MemorySpot';
import type { ShownBadge } from '@/lib/friends/badge';
import type { FriendSummary } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import { hapticTick } from '@/lib/haptics';

const PLUS_CREST = 'absolute top-[38%] -translate-y-1/2 -rotate-6';
const NO_CATALOG = {};
const FRIEND_SLOTS = FRIEND_PADS.length;

function usePondSeats(friends: FriendSummary[], slots: number) {
  const [seatIds, setSeatIds] = React.useState<string[]>([]);
  const friendsRef = React.useRef(friends);
  friendsRef.current = friends;
  const seatsRef = React.useRef<string[]>([]);
  const membership = friends.map((friend) => friend.userId).sort().join(',');
  React.useEffect(() => {
    const list = friendsRef.current;
    const ids = new Set(list.map((friend) => friend.userId));
    const current = seatsRef.current;
    if (current.length === Math.min(slots, list.length) && current.every((id) => ids.has(id))) return;
    const seen = readSeen();
    const seats = pickSeats(list, seen, slots).map((friend) => friend.userId);
    const now = Date.now();
    for (const id of seats) seen[id] = now;
    writeSeen(seen, ids);
    seatsRef.current = seats;
    setSeatIds(seats);
  }, [membership, slots]);
  return React.useMemo(() => {
    const byId = new Map(friends.map((friend) => [friend.userId, friend]));
    return seatIds.map((id) => byId.get(id)).filter((friend): friend is FriendSummary => !!friend);
  }, [friends, seatIds]);
}

function statusLine(friend: FriendSummary, focus: string | null) {
  if (focus) return focus;
  const done = friend.tasksToday ?? 0;
  if (done > 0) return done + ' done today';
  return null;
}

function useBoxWidth<T extends HTMLElement>() {
  const [element, setElement] = React.useState<T | null>(null);
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    if (!element) return;
    const update = () => setWidth(element.getBoundingClientRect().width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [setElement, width] as const;
}

function padStyle(pad: Pad, width: number, height: number): React.CSSProperties {
  return { left: pad.x + '%', top: pad.y + '%', width, height, marginLeft: -width / 2, marginTop: -height, zIndex: Math.round(pad.y) };
}

function FriendOnPad({ friend, pad, sceneWidth, paused, onOpen }: {
  friend: FriendSummary; pad: Pad; sceneWidth: number; paused: boolean; onOpen: (friend: FriendSummary) => void;
}) {
  const reduceMotion = useReducedMotion();
  const width = Math.round(sceneWidth * pad.w);
  const height = Math.round(width * 1.125);
  const name = friend.name || friend.frogName;
  const focus = useFocusLeft(friend);
  const status = statusLine(friend, focus.label);
  const frogRef = React.useRef<FrogHandle | null>(null);
  const edge = width / 2 - (sceneWidth * pad.x) / 100;
  return (
    <motion.div
      whileTap={reduceMotion ? undefined : { scale: 0.95 }}
      transition={{ type: 'spring', duration: 0.25, bounce: 0 }}
      style={{ ...padStyle(pad, width, height), transformOrigin: '50% 90%' }}
      className={cn('pointer-events-none absolute', focus.focusing && FOCUS_BOB)}
    >
      <span aria-hidden className="absolute inset-x-[16%] bottom-[1%] h-[9%] rounded-[50%] bg-[#173a12]/30 blur-[3px]" />
      {pad.far && <PondPost bottom={height * 0.3} height={height * 0.32 + 14} />}
      <span className="absolute inset-0 [&_*]:pointer-events-none [&_canvas]:!h-full [&_canvas]:!w-full">
        {reduceMotion ? (
          <FrogSnapshot width={width} height={height} indices={friend.indices} visualOffsetY={0} />
        ) : (
          <Frog ref={frogRef} width={width} height={height} indices={friend.indices} visualOffsetY={0} paused={paused} fidget />
        )}
      </span>
      {focus.focusing && <FocusBubble width={width} />}
      <button
        type="button"
        onClick={() => { hapticTick(); onOpen(friend); }}
        aria-label={'Visit ' + name + "'s pond" + (focus.focusing ? ', in focus' : '') + (status ? ', ' + status.toLowerCase() : '') + (friend.badge ? ', ' + friend.badge.name + ' level ' + friend.badge.level : '') + (friend.premium ? ', Frogress Plus member' : '')}
        className="pointer-events-auto absolute bottom-[4%] left-1/2 z-20 h-[54%] min-h-11 w-[72%] min-w-11 -translate-x-1/2 touch-manipulation rounded-[40%] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <FriendTag friend={friend} focus={focus.label} pad={pad} height={height} compact={sceneWidth < 340} />
      </button>
      {friend.premium && (
        <PlusFirefly who={friend.userId} frogRef={frogRef} width={width} paused={paused} halo
          left={edge} right={edge + sceneWidth} perch={pad.far ? height * 0.38 - 31 : undefined} />
      )}
      <PinnedSticker pin={friend.stickerPin} size={Math.max(30, Math.round(width * .32))} />
      {isKeepsakeId(friend.pinnedKeepsakeId) && (
        <span aria-hidden className="absolute bottom-[8%] right-[-2%] z-10" style={{ width: Math.max(26, Math.round(width * .3)) }}>
          <MemoryArt id={friend.pinnedKeepsakeId} className="aspect-square w-full" />
        </span>
      )}
    </motion.div>
  );
}

function FriendTag({ friend, focus, pad, height, compact }: { friend: FriendSummary; focus: string | null; pad: Pad; height: number; compact: boolean }) {
  const small = !!pad.far;
  const showStatus = !small && !compact;
  const name = friend.name || friend.frogName;
  const status = statusLine(friend, focus);
  const badge = compact ? null : friend.badge;
  const mark = focus
    ? <Headphones className="size-3 shrink-0" strokeWidth={3} />
    : <Check className="size-3 shrink-0" strokeWidth={4} />;
  return (
    <span
      aria-hidden
      style={small ? { bottom: height * 0.62 + 4 } : {
        top: 'calc(100% - 9px)',
        left: pad.x < 50 ? '24%' : '72%',
      }}
      className={cn(
        'absolute left-1/2 flex w-max -translate-x-1/2 flex-col items-center',
        small ? 'max-w-[calc(var(--pw)*0.32)]' : 'max-w-[calc(var(--pw)*0.31)]',
        !small && (pad.x < 50 ? '-rotate-2' : 'rotate-2'),
      )}
    >
      <PondPlank gold={friend.premium} className={cn('relative z-[1] max-w-full', small || compact ? 'min-h-6 text-[12px]' : 'min-h-7 text-[13px]',
        friend.premium && (small || compact ? 'pl-3.5' : 'pl-[18px]'), badge && (small ? 'pr-[15px]' : 'pr-[22px]'))}>
        {friend.premium && (
          <Icon name="frogPlus" className={cn(PLUS_CREST, small || compact ? '-left-[19px] size-[31px]' : '-left-[22px] size-[38px]')} />
        )}
        <span dir="auto" className="min-w-0 truncate leading-tight">{name}</span>
        {!showStatus && status && (
          <span className="flex shrink-0 items-center gap-0.5 tabular-nums">{mark}{!focus && friend.tasksToday}</span>
        )}
        {badge && (
          <AchievementBadge metric={badge.metric} level={badge.level} fit className={cn('!absolute z-10 -translate-y-1/2 rotate-6',
            small ? 'top-1/2 size-[27px]' : 'top-[34%] size-[33px]', pad.x > 50 ? (small ? '-right-[11px]' : '-right-[14px]') : (small ? '-right-4' : '-right-5'))} />
        )}
      </PondPlank>
      {status && showStatus && (
        <PondPlank small className={cn('min-h-[19px] max-w-full text-[11px]', pad.x < 50 ? 'rotate-3' : '-rotate-3',
          friend.premium ? '-mt-0.5 translate-x-3' : pad.x < 50 ? '-mt-1 translate-x-1.5' : '-mt-1 -translate-x-1.5')}>
          {mark}
          <span className="truncate leading-tight">{focus ?? friend.tasksToday + ' today'}</span>
        </PondPlank>
      )}
    </span>
  );
}

function SignOnPad({ pad, sceneWidth, onInvite }: { pad: Pad; sceneWidth: number; onInvite: () => void }) {
  const reduceMotion = useReducedMotion();
  const width = Math.round(sceneWidth * pad.w * 0.51);
  const height = Math.round(width * (356 / 280));
  return (
    <motion.button
      type="button"
      onClick={() => { hapticTick(); onInvite(); }}
      aria-label="Invite a friend to this lily pad"
      whileTap={reduceMotion ? undefined : { scale: 0.94, rotate: -3 }}
      transition={{ type: 'spring', duration: 0.25, bounce: 0.2 }}
      style={{ ...padStyle(pad, width, height), top: pad.cy + '%', marginTop: -height * 0.96, transformOrigin: '50% 100%' }}
      className="pointer-events-auto absolute touch-manipulation rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white before:absolute before:inset-1/2 before:size-11 before:-translate-x-1/2 before:-translate-y-1/2"
    >
      <span aria-hidden className="absolute inset-x-[10%] bottom-[2%] h-[8%] rounded-[50%] bg-[#173a12]/30 blur-[3px]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SIGN_SRC} alt="" draggable={false} className="relative h-full w-full select-none object-contain" />
    </motion.button>
  );
}

export function PondScene({ indices, premium, badge, onOpenBadges, paused = false, friends, pinnedKeepsakeId, keepsakes, onOpenMemories, stickerPin, onManageStickers, onOpenFriend, onInvite, children }: {
  stickerPin?: FriendSummary['stickerPin'];
  onManageStickers?: () => void;
  indices: Partial<Record<'skin' | 'hat' | 'body' | 'hand_item' | 'mood', number>>;
  premium?: boolean;
  badge?: ShownBadge | null;
  onOpenBadges?: () => void;
  paused?: boolean;
  friends: FriendSummary[];
  pinnedKeepsakeId?: string | null;
  keepsakes?: Keepsake[];
  onOpenMemories?: () => void;
  onOpenFriend: (friend: FriendSummary) => void;
  onInvite: () => void;
  children?: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const frogRef = React.useRef<FrogHandle | null>(null);
  const [boxRef, sceneWidth] = useBoxWidth<HTMLDivElement>();
  const seated = usePondSeats(friends, FRIEND_SLOTS);
  const emptyPads = FRIEND_PADS.slice(seated.length);
  const myWidth = Math.round(sceneWidth * MY_PAD.w);
  const myHeight = Math.round(myWidth * 1.125);
  const focusing = useFrogodoroStore((state) => state.timerActive && state.isRunning && state.phase === 'focus');
  // The friend status above the sticker takes a fixed height even on narrow screens.
  const stickerSize = Math.min(64, Math.round(myWidth * .28), Math.max(44, Math.round(myWidth * .5) - 40));

  return (
    <PondStage
      boxRef={boxRef}
      sky={<PondRace paused={paused} />}
      scene={
        sceneWidth > 0 && (
          <>
            {premium && <PlusPad pad={MY_PAD} sceneWidth={sceneWidth} paused={paused} />}
            {seated.map((friend, index) => friend.premium && (
              <PlusPad key={friend.userId} pad={FRIEND_PADS[index]} sceneWidth={sceneWidth} paused={paused} lotusSide={friend.stickerPin ? 'right' : 'left'} />
            ))}
            {seated.map((friend, index) => (
              <FriendOnPad key={friend.userId} friend={friend} pad={FRIEND_PADS[index]} sceneWidth={sceneWidth} paused={paused} onOpen={onOpenFriend} />
            ))}
            {emptyPads.map((pad) => (
              <SignOnPad key={pad.x + ':' + pad.y} pad={pad} sceneWidth={sceneWidth} onInvite={onInvite} />
            ))}
            <div className="pointer-events-none absolute" style={padStyle(MY_PAD, myWidth, myHeight)}>
                <div data-fly-hero className={cn('relative', focusing && FOCUS_BOB)} style={{ width: myWidth, height: myHeight }}>
                  <span aria-hidden className="absolute inset-x-[18%] bottom-[1%] h-[8%] rounded-[50%] bg-[#173a12]/30 blur-[4px]" />
                  <div data-fly-hero-frog className="h-full w-full [&_*]:pointer-events-none [&_canvas]:!h-full [&_canvas]:!w-full">
                    <Frog ref={frogRef} width={myWidth} height={myHeight} indices={indices} visualOffsetY={0} paused={paused || !!reduceMotion} stage fidget />
                  </div>
                  {premium && (
                    <PlusFirefly who="me" frogRef={frogRef} width={myWidth} scale={0.27} roof={0.3} paused={paused} halo
                      left={myWidth * -0.04} right={myWidth * 1.04} />
                  )}
                  {focusing && <FocusBubble width={myWidth} fit={0.46} />}
                  <button
                    type="button"
                    aria-label="Say hello with your frog"
                    onClick={() => frogRef.current?.poke()}
                    className="pointer-events-auto absolute bottom-0 left-1/2 h-[72%] w-[64%] -translate-x-1/2 touch-manipulation rounded-[48px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  />
                  <PinnedSticker mine pin={stickerPin} position="pad" size={stickerSize} onManage={onManageStickers} />
                  {(badge || onOpenBadges) && <BadgeSpot badge={badge} size={Math.min(57, Math.round(sceneWidth * 0.146))} onOpen={onOpenBadges} />}
                  {keepsakes && <MemorySpot pinnedId={pinnedKeepsakeId} size={stickerSize} onOpen={onOpenMemories} />}
                </div>
            </div>
          </>
        )
      }
    >
      <h1 className="sr-only">Friends</h1>
      {children}
    </PondStage>
  );
}

export function PondHeader({ count, alerts, onOpen }: { count: number; alerts: number; onOpen: () => void }) {
  return (
    <div className="absolute inset-x-0 top-0 z-30 mx-auto max-w-4xl">
      <MobileMenuCluster position="absolute" />
      <MobileHeaderActions position="absolute" visibleOnDesktop
        className="right-[max(16px,env(safe-area-inset-right))] md:top-[calc(64px+0.75rem)]">
        <PondRaceButton />
        <button type="button" onClick={onOpen} aria-haspopup="dialog"
          aria-label={`Your pond, ${count} ${count === 1 ? 'friend' : 'friends'}${alerts ? ', ' + alerts + ' waiting' : ''}`}
          className={cn(HEADER_CONTROL_ICON_BUTTON,
            'relative w-auto min-w-11 touch-manipulation gap-1.5 px-2.5 text-foreground focus-visible:ring-2 focus-visible:ring-primary')}>
          <Users className="size-5" aria-hidden />
          {count > 0 && <span className="text-sm font-black tabular-nums">{count}</span>}
          {alerts > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-rose-600 px-1 text-[10px] font-black text-white">
              {alerts > 9 ? '9+' : alerts}
            </span>
          )}
        </button>
      </MobileHeaderActions>
    </div>
  );
}

export function PondFriendActions({ onAdd, onBuddy }: { onAdd: () => void; onBuddy: () => void }) {
  const action = 'flex min-h-11 flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-2xl transition-colors active:bg-primary/10 focus-visible:outline-primary [@media(hover:hover)_and_(pointer:fine)]:hover:bg-primary/5';
  return (
    <div className="flex min-h-[52px] items-center text-[15px] font-bold text-[#2f6b2a] narrow:text-[14px] dark:text-[#b9e6ae]">
      <button type="button" onClick={() => { hapticTick(); onBuddy(); }} className={action}>
        <Icon name="buddyUp" className="h-6 w-7 shrink-0" /> Buddy up
      </button>
      <span aria-hidden className="h-5 w-px bg-current opacity-20" />
      <button type="button" onClick={() => { hapticTick(); onAdd(); }} className={action}>
        <Plus size={19} strokeWidth={3} aria-hidden /> Add friend
      </button>
    </div>
  );
}

export function PondBanner({ friends, claimable, claiming, gate, alertsWaiting, alertLabel, inviter, giftWaiting, error, onClaim, onRetry, onReview, onInvite, paused }: {
  giftWaiting?: boolean;
  friends: FriendSummary[];
  claimable: number;
  claiming: boolean;
  gate?: { required: number; done: number; open: boolean };
  alertsWaiting: number;
  alertLabel: string;
  inviter?: FriendSummary;
  error: string | null;
  onClaim: () => void;
  onRetry: () => void;
  onReview: () => void;
  onInvite: () => void;
  paused: boolean;
}) {
  const router = useRouter();
  if (error) {
    return (
      <div role="alert" className={cn(POND_BANNER, 'justify-between')}>
        <p className="min-w-0 break-words text-[13px] font-semibold text-destructive">{error}</p>
        <button type="button" onClick={onRetry} className="min-h-11 shrink-0 rounded-xl px-3 text-[13px] font-black text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Try again</button>
      </div>
    );
  }
  if (claimable > 0) {
    const ready = gate?.open !== false;
    const required = Math.max(1, gate?.required ?? 1);
    const remaining = Math.max(1, required - (gate?.done ?? 0));
    const gateLabel = 'Finish ' + remaining + ' more ' + (remaining === 1 ? 'task' : 'tasks') + ' to collect';
    return (
      <div
        role={ready ? undefined : 'button'}
        tabIndex={ready ? undefined : 0}
        aria-label={ready ? undefined : gateLabel + ', ' + claimable + ' flies from your friends'}
        onClick={ready ? undefined : () => router.push('/')}
        onKeyDown={(event) => { if (!ready && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); router.push('/'); } }}
        className={cn(POND_BANNER, !ready && POND_ROW_PRESS)}
      >
        <span className="min-h-11 min-w-11 shrink-0 rounded-xl">
          <QuestRewardTileBadge rewards={[{ type: 'FLIES', amount: claimable }]} catalog={NO_CATALOG} isPremium={false} small />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[14px] font-bold leading-tight text-foreground">{ready ? 'Flies from your friends' : gateLabel}</span>
          <QuestTrack
            progress={ready ? required : gate?.done ?? 0}
            target={required}
            action={ready ? { label: claiming ? 'Claiming…' : 'Claim', disabled: claiming, onPress: onClaim } : null}
          />
        </span>
      </div>
    );
  }
  if (alertsWaiting > 0) {
    return (
      <button type="button" onClick={onReview} className={cn(POND_BANNER, POND_ROW_PRESS)}>
        {giftWaiting ? <Icon name="closetGifts" className="size-11 shrink-0" /> : inviter ? (
          <LeagueFrogFace indices={inviter.indices} />
        ) : (
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/[0.12] text-primary">
            <UserPlus className="h-5 w-5" strokeWidth={2.5} aria-hidden />
          </span>
        )}
        <span className="line-clamp-2 min-w-0 flex-1 break-words text-left text-[15px] font-bold leading-tight text-foreground">{alertLabel}</span>
        <span className={cn(POND_PILL, 'bg-primary text-primary-foreground shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)]')}>Review</span>
      </button>
    );
  }
  return <GrowPondCard onInvite={onInvite} enabled paused={paused} emphasize={!friends.length} />;
}
