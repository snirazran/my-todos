'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFocusLeft } from '@/components/ui/friends/FocusBubble';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { MoreVertical, X, UserMinus, Check, ChevronRight, Loader2, Clock } from 'lucide-react';
import useSWR from 'swr';
import { Showcase } from '@/components/profile/Showcase';
import { FlyMark } from '@/components/ui/FlyAmount';
import { FriendActions } from '@/components/ui/friends/SendGift';
import { MeetFrog, type Meeting } from '@/components/ui/friends/MeetFrog';
import { FriendRoom } from '@/components/ui/friends/FriendRoom';
import { FriendLook, friendFurniture } from '@/components/ui/friends/FriendLook';
import { FriendItemSheet, useFriendItemStatus, type LookTarget } from '@/components/ui/friends/FriendItemSheet';
import {
  FriendSectionTitle,
  SharedGoals,
  StorySkeleton,
  StoryTimeline,
  TogetherCard,
  useFriendStory,
} from '@/components/ui/friends/FriendStory';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { Icon } from '@/components/ui/Icon';
import { StreakFlame } from '@/components/ui/TaskAdornments';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/quick-add/kit';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { contributionFrom, type FriendSummary } from '@/lib/friends/indices';
import { isKeepsakeId } from '@/lib/friends/social';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { roomBannerMetrics, roomSafeTop } from '@/lib/room/geometry';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';

const ROOM_SHEET_OVERLAP = 28;

type BuddyInvite = {
  bondId: string;
  direction: 'incoming' | 'outgoing';
  withUserId: string;
  withName: string;
  text: string;
  repeatLabel: string;
  scheduleLabel?: string;
};

const inviteFetcher = (url: string) => fetch(url).then((r) => r.json());

export function FriendDetailModal({
  entry,
  viewerPremium,
  onClose,
  onRemove,
  onBuddyUp,
  meeting,
  ready = true,
}: {
  entry: FriendSummary | null;
  viewerPremium?: boolean;
  meeting?: Meeting;
  ready?: boolean;
  onClose: () => void;
  onRemove: (entry: FriendSummary) => void;
  onBuddyUp: (entry: FriendSummary) => void;
}) {
  useRegisterOpenSheet(!!entry);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {entry && (
        <FriendPage key={entry.userId} entry={entry} viewerPremium={viewerPremium} meeting={meeting} ready={ready}
          onClose={onClose} onRemove={onRemove} onBuddyUp={onBuddyUp} />
      )}
    </AnimatePresence>,
    document.body,
  );
}

function FriendPage({ entry, viewerPremium, meeting, ready, onClose, onRemove, onBuddyUp }: {
  entry: FriendSummary;
  viewerPremium?: boolean;
  meeting?: Meeting;
  ready: boolean;
  onClose: () => void;
  onRemove: (entry: FriendSummary) => void;
  onBuddyUp: (entry: FriendSummary) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [entered, setEntered] = useState(false);
  const [riveReady, setRiveReady] = useState(false);
  const [covered, setCovered] = useState(false);
  const [nameHidden, setNameHidden] = useState(false);
  const [target, setTarget] = useState<LookTarget | null>(null);
  const [bannerWidth, setBannerWidth] = useState(0);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLDivElement | null>(null);
  const entryFrames = useRef<number[]>([]);
  const { resolvedIndices: myIndices } = useWardrobeIndices(true);
  const bonusFlies = useBuddyBonusFlies(true);
  const status = useFriendItemStatus(true);
  const { data: story, error: storyError, mutate: retryStory } = useFriendStory(meeting ? undefined : entry.userId);

  useEffect(() => () => entryFrames.current.forEach(cancelAnimationFrame), []);
  useEffect(() => {
    const node = bannerRef.current;
    if (!node) return;
    const measure = () => setBannerWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const room = useMemo(
    () => (bannerWidth > 0 ? roomBannerMetrics(bannerWidth, ROOM_SHEET_OVERLAP) : null),
    [bannerWidth],
  );
  const syncScroll = () => {
    const scroller = scrollerRef.current;
    const banner = bannerRef.current;
    const heading = nameRef.current;
    if (!scroller || !banner || !heading) return;
    setCovered(scroller.scrollTop > banner.offsetHeight - ROOM_SHEET_OVERLAP);
    const top = scroller.getBoundingClientRect().top;
    setNameHidden(heading.getBoundingClientRect().bottom - top < 68);
  };

  const name = entry.name || entry.frogName;
  const receivedToday = entry.givesYou ?? contributionFrom(entry.fliesToday);
  const furniture = useMemo(
    () => friendFurniture(status.furniture.catalog, entry.roomLook),
    [status.furniture.catalog, entry.roomLook],
  );
  const hiddenY = reduceMotion ? 0 : '100%';

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[1100] bg-black/70 backdrop-blur-sm"
      />
      <div className="pointer-events-none fixed inset-0 z-[1101] flex items-stretch justify-center md:items-center md:p-6">
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={name}
          variants={{
            hidden: { opacity: reduceMotion ? 0 : 1, y: hiddenY },
            visible: { opacity: 1, y: 0 },
            exit: { opacity: reduceMotion ? 0 : 1, y: hiddenY },
          }}
          initial="hidden"
          animate="visible"
          exit="exit"
          transition={reduceMotion ? { duration: 0.1 } : { type: 'tween', duration: 0.36, ease: [0.32, 0.72, 0, 1] }}
          onAnimationComplete={(definition) => {
            if (definition !== 'visible') return;
            entryFrames.current.push(requestAnimationFrame(() => {
              entryFrames.current.push(requestAnimationFrame(() => setEntered(true)));
            }));
          }}
          data-friend-motion-ready={entered}
          data-friend-rive-ready={riveReady}
          className="pointer-events-auto relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[hsl(var(--board-list))] dark:bg-background md:h-auto md:max-h-[calc(100dvh-3rem)] md:w-[min(100vw-3rem,26rem)] md:rounded-[28px] md:shadow-2xl lg:max-h-[calc(100dvh-4rem)] lg:w-[min(100vw-4rem,40rem)]"
        >
          <FriendTopBar entry={entry} name={name} compact={nameHidden} onClose={onClose}
            onRemove={meeting ? undefined : onRemove} />

          <div ref={scrollerRef} onScroll={syncScroll}
            className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-none">
            <div ref={bannerRef} className="sticky top-0"
              style={{ height: `calc(${room ? roomSafeTop(room.metrics) : 'env(safe-area-inset-top)'} + ${room?.height ?? 379}px)` }}>
              {!ready && <div aria-hidden className="absolute inset-0 bg-primary/10 motion-safe:animate-pulse" />}
              {room && ready && (
                <FriendRoom entry={entry} room={room} myIndices={myIndices} entered={entered}
                  covered={covered} onReady={() => setRiveReady(true)} />
              )}
            </div>

            <div className="relative z-10 -mt-7 flex min-h-[60dvh] flex-col gap-6 rounded-t-[28px] bg-[hsl(var(--board-list))] px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-5 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:bg-background dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)] narrow:px-3 md:min-h-0 md:rounded-t-[32px] lg:px-7">
              <div className="flex flex-col gap-4">
                <div ref={nameRef} className="text-center">
                  <h2 className="flex items-center justify-center gap-1.5 text-[26px] font-black leading-tight tracking-tight text-foreground">
                    <bdi className={cn('line-clamp-2 min-w-0 break-words', entry.premium && 'plus-name-shimmer')}>{name}</bdi>
                    {entry.premium && <Icon name="frogPlus" label="Frogress Plus" className="size-9 shrink-0" />}
                  </h2>
                  {entry.name && entry.frogName && entry.name !== entry.frogName && (
                    <p className="mt-0.5 break-words text-[15px] font-bold text-muted-foreground">
                      with <bdi>{entry.frogName}</bdi>
                    </p>
                  )}
                </div>
                <FriendFacts entry={entry} viewerPremium={viewerPremium ?? status.data?.isPremium} pieces={story?.pieces ?? 0} league={meeting?.league} />
                {meeting ? <MeetFrog meeting={meeting} name={name} /> : <FriendActions friend={entry} />}
                <Showcase badge={entry.badge} memory={isKeepsakeId(entry.pinnedKeepsakeId) ? { id: entry.pinnedKeepsakeId } : null} />
              </div>

              {!meeting && <FriendInvites friendId={entry.userId} />}

              {meeting ? null : story ? (
                <TogetherCard story={story} name={name} myIndices={myIndices} friendIndices={entry.indices}
                  liveReceived={entry.sharedTotal ?? 0} receivedToday={receivedToday} />
              ) : storyError ? (
                <div className={cn(HOME_CARD_SURFACE, 'p-4 text-center')}>
                  <p className="text-[14px] font-bold text-muted-foreground">Your story together could not load.</p>
                  <button type="button" onClick={() => void retryStory()} className={cn(SECONDARY_BUTTON, 'mt-3')}>Try again</button>
                </div>
              ) : <StorySkeleton />}

              {!meeting && (story || storyError) && (
                <div className="flex flex-col gap-2.5">
                  <FriendSectionTitle>Goals you share</FriendSectionTitle>
                  <SharedGoals habits={story?.habits ?? []} name={name} myIndices={myIndices}
                    friendIndices={entry.indices} bonusFlies={bonusFlies} onShare={() => onBuddyUp(entry)} />
                </div>
              )}

              <FriendLook name={name} items={entry.equippedItems ?? []} furniture={furniture}
                itemStatus={status.itemStatus} furnitureStatus={status.furnitureStatus}
                onItem={(item) => setTarget({ kind: 'item', item })}
                onFurniture={(item) => setTarget({ kind: 'furniture', item })} />

              {story && <StoryTimeline story={story} />}
            </div>
          </div>
        </motion.div>
      </div>

      <FriendItemSheet target={target} friend={entry} myIndices={myIndices} status={status}
        onSelectFurniture={(item) => setTarget({ kind: 'furniture', item })}
        onClose={() => setTarget(null)} />
    </>
  );
}

function FriendTopBar({ entry, name, compact, onClose, onRemove }: {
  entry: FriendSummary;
  name: string;
  compact: boolean;
  onClose: () => void;
  onRemove?: (entry: FriendSummary) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);
  const button = cn(
    'flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
    compact ? 'bg-muted text-foreground hover:bg-muted/70' : 'bg-black/30 text-white hover:bg-black/45',
  );

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30">
      <div aria-hidden className={cn(
        'absolute inset-0 bg-[hsl(var(--board-list))] shadow-[0_1px_0_hsl(var(--border))] transition-opacity duration-200 dark:bg-background',
        compact ? 'opacity-100' : 'opacity-0',
      )} />
      <div className="relative flex items-center gap-3 px-3 pb-2.5 pt-[calc(env(safe-area-inset-top)+0.625rem)]">
        <button type="button" onClick={onClose} aria-label="Close" className={cn(button, 'pointer-events-auto')}>
          <X className="size-5" strokeWidth={2.75} />
        </button>
        <div aria-hidden={!compact} className={cn(
          'flex min-w-0 flex-1 items-center justify-center gap-2 transition-[opacity,transform] duration-200 motion-reduce:transition-none',
          compact ? 'opacity-100' : 'translate-y-1 opacity-0',
        )}>
          <BuddyFrogFace indices={entry.indices} size={34} className="shrink-0" />
          <bdi className="truncate text-[17px] font-black tracking-tight text-foreground">{name}</bdi>
        </div>
        {onRemove ? (
          <div className="pointer-events-auto relative">
            <button type="button" aria-label="Friend options" aria-expanded={menuOpen}
              onClick={(event) => { event.stopPropagation(); setMenuOpen((open) => !open); }} className={button}>
              <MoreVertical className="size-5" strokeWidth={2.75} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.12 }}
                  onClick={(event) => event.stopPropagation()}
                  className="absolute right-0 top-[52px] w-48 origin-top-right overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl"
                >
                  <button type="button" onClick={() => { setMenuOpen(false); onRemove(entry); }}
                    className="flex min-h-12 w-full items-center gap-2.5 px-4 text-left text-[15px] font-bold text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400">
                    <UserMinus className="size-[18px]" />
                    Remove friend
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : <span aria-hidden className="size-11 shrink-0" />}
      </div>
    </div>
  );
}

function FriendFacts({ entry, viewerPremium, pieces, league }: { entry: FriendSummary; viewerPremium?: boolean; pieces: number; league?: string | null }) {
  const chip = 'inline-flex min-h-8 items-center gap-1.5 rounded-full bg-card px-2.5 text-[14px] font-bold text-foreground shadow-[0_0_0_1px_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]';
  const focus = useFocusLeft(entry);
  const streak = entry.streak ?? 0;
  if (!focus.focusing && !streak && !entry.fliesToday && !pieces && !entry.premium && !league) return null;
  const plus = 'inline-flex min-h-8 items-center gap-1 rounded-full bg-[#f5c84c] px-2.5 text-[14px] font-black text-[#3a2700] shadow-[inset_0_-2px_0_rgba(168,122,14,0.55)]';
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {entry.premium && (viewerPremium === false ? (
        <button type="button" onClick={() => useUIStore.getState().setPremiumModalOpen(true, 'friend_plus')}
          className={cn(plus, 'relative after:absolute after:-inset-1.5 focus-visible:outline-primary motion-safe:transition-transform motion-safe:active:scale-95')}>
          Plus member<ChevronRight className="-mr-1 size-4" strokeWidth={3} aria-hidden />
        </button>
      ) : <span className={plus}>Plus member</span>)}
      {focus.focusing && (
        <span className={cn(chip, 'font-black text-primary')}>
          <span className="size-2 rounded-full bg-primary motion-safe:animate-pulse" />{focus.label === 'Focusing' ? 'Focusing now' : `In focus, ${focus.label}`}
        </span>
      )}
      {league && <span className={chip}><Icon name="lilyPad" className="-ml-1 size-6" />{league} league</span>}
      {streak > 0 && <span className={chip}><StreakFlame className="text-orange-500 dark:text-orange-400" />{streak} day streak</span>}
      {entry.fliesToday > 0 && (
        // eslint-disable-next-line @next/next/no-img-element
        <span className={chip}><FlyMark size={22} />{entry.fliesToday} today</span>
      )}
      {pieces > 0 && (
        <span className={chip}><Icon name="wardrobe" className="-ml-1 size-6" />{pieces} {pieces === 1 ? 'piece' : 'pieces'}</span>
      )}
    </div>
  );
}

function FriendInvites({ friendId }: { friendId: string }) {
  const [busyBond, setBusyBond] = useState<string | null>(null);
  const { data, mutate } = useSWR<{ incoming: BuddyInvite[]; outgoing: BuddyInvite[] }>(
    '/api/buddy/invite', inviteFetcher, { revalidateOnFocus: false },
  );
  const incoming = (data?.incoming ?? []).filter((invite) => invite.withUserId === friendId);
  const outgoing = (data?.outgoing ?? []).filter((invite) => invite.withUserId === friendId);
  if (!incoming.length && !outgoing.length) return null;

  const respond = async (bondId: string, action: 'accept' | 'decline') => {
    setBusyBond(bondId);
    try {
      const res = await fetch(`/api/buddy/${bondId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (!res.ok) return;
      await mutate();
      mutateFriendsCaches();
    } finally {
      setBusyBond(null);
    }
  };

  return (
    <section aria-label="Goal invitations" className="flex flex-col gap-2.5">
      {incoming.map((invite) => (
        <div key={invite.bondId} className={cn(HOME_CARD_SURFACE, 'p-4 narrow:p-3')}>
          <div className="flex items-center gap-3">
            <Icon name="buddyUp" className="size-12 shrink-0" />
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-muted-foreground"><bdi>{invite.withName}</bdi> wants to share a goal</p>
              <p dir="auto" className="break-words text-left text-[16px] font-black leading-snug text-foreground">{invite.text}</p>
              {invite.scheduleLabel && <p className="text-[13px] font-semibold text-muted-foreground">{invite.scheduleLabel}</p>}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <button type="button" onClick={() => respond(invite.bondId, 'accept')} disabled={busyBond === invite.bondId} className={PRIMARY_BUTTON}>
              {busyBond === invite.bondId ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={3.5} />}
              Accept
            </button>
            <button type="button" onClick={() => respond(invite.bondId, 'decline')} disabled={busyBond === invite.bondId} className={cn(SECONDARY_BUTTON, 'px-5')}>
              Decline
            </button>
          </div>
        </div>
      ))}
      {outgoing.map((invite) => (
        <div key={invite.bondId} className={cn(HOME_CARD_SURFACE, 'flex items-center gap-3 p-4 narrow:p-3')}>
          <Clock className="size-6 shrink-0 text-amber-500" strokeWidth={2.5} />
          <div className="min-w-0 flex-1">
            <p dir="auto" className="break-words text-left text-[15px] font-black leading-snug text-foreground">{invite.text}</p>
            <p className="text-[13px] font-semibold text-muted-foreground">Waiting for an answer to your invite</p>
          </div>
        </div>
      ))}
    </section>
  );
}
