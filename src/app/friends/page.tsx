'use client';

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { UserMinus, UserPlus, Loader2, Search, Plus, Users } from 'lucide-react';
import useSWR from 'swr';
import { useAuth } from '@/components/auth/AuthContext';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useRoomConcept } from '@/hooks/useRoomConcept';
import { useLookReactions } from '@/hooks/useLookReactions';
import { useRegisterOpenSheet, useSheetStore } from '@/lib/sheetStore';
import {
  FriendsPageSkeleton,
} from '@/components/ui/Skeleton';
import { AddFriendsSheet } from '@/components/ui/AddFriendsSheet';
import { FriendsFlyLink } from '@/components/fly-game/DailyFlyLink';
import { useIdleImageWarmup } from '@/lib/imageWarmup';
import { InviteFriendsModal } from '@/components/ui/InviteFriendsModal';
import { FriendAlertsSection } from '@/components/ui/FriendRequestsInbox';
import { FriendDetailModal } from '@/components/ui/FriendDetailModal';
import { BuddyNudgeSheet } from '@/components/ui/BuddyNudgeSheet';
import { BuddyStartFlow } from '@/components/ui/BuddyStartFlow';
import { type FriendSummary } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import {
  useInventory,
} from '@/hooks/useInventory';
import { presentFlyReward } from '@/components/ui/questRewardReveal';
import { FlyGainPopup } from '@/components/ui/FlyGainPopup';
import {
  MobileHeaderActions,
  HEADER_CONTROL_ICON_BUTTON,
} from '@/components/ui/MobileHeaderActions';
import { MobileMenuCluster } from '@/components/ui/siteHeader';
import { POND_OVERLAY_BOTTOM } from '@/components/ui/friends/PondStage';
import { PondScene, PondBanner, PondFriendActions } from '@/components/ui/friends/PondHero';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { FriendRow } from '@/components/ui/friends/FriendRow';
import { CheerEarnHint } from '@/components/ui/friends/CheerButton';
import {
  TogetherSection,
  KeepsakeShelf,
  PondSectionHeader,
  POND_PAD,
  POND_ROW,
  POND_ROW_PRESS,
} from '@/components/ui/friends/PondSocial';
import { KeepsakeSheet, FocusRoomSheet } from '@/components/ui/friends/PondSheets';
import { usePond, pondFetcher } from '@/hooks/usePond';
import { useTaskData } from '@/hooks/useTaskData';
import type { Keepsake } from '@/lib/friends/social';

const fetcher = pondFetcher;

const FRIENDS_SHEET_ART = ['/pond/better-together.webp'] as const;

export default function FriendsPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const tz = React.useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    [],
  );

  const { indices, resolvedIndices } = useWardrobeIndices(!!user);
  const { data: inventorySummary } = useInventory(!!user, true);
  const flyBalance = inventorySummary?.wardrobe?.flies;
  const roomConcept = useRoomConcept();
  const pond = usePond(!!user);
  const { tasks, toggleTask } = useTaskData({ includeBacklog: false });
  const completedById = useMemo(() => Object.fromEntries(tasks.map((task) => [task.id, task.completed])), [tasks]);
  const { data: friendsData, error: friendsError, mutate: mutateFriends } = useSWR<{
    friends: FriendSummary[];
    me: FriendSummary | null;
    claimable?: number;
    gate?: { required: number; done: number; open: boolean };
    contribution?: { receivedToday: number };
  }>(user ? `/api/friends?tz=${encodeURIComponent(tz)}` : null, fetcher, {
    revalidateOnFocus: true,
    refreshInterval: 15_000,
    refreshWhenHidden: false,
  });
  const { data: buddyInvitesData } = useSWR<{
    incoming: { bondId: string; withUserId: string }[];
  }>(user ? '/api/buddy/invite' : null, fetcher, { revalidateOnFocus: false });
  const buddyInviteByFriend = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const inv of buddyInvitesData?.incoming ?? [])
      m.set(inv.withUserId, (m.get(inv.withUserId) ?? 0) + 1);
    return m;
  }, [buddyInvitesData]);
  const { data: requestsData } = useSWR<{ incoming: { id: string }[] }>(
    user ? '/api/friends/request' : null,
    fetcher,
    { revalidateOnFocus: false },
  );

  const [addOpen, setAddOpen] = useState(false);
  useIdleImageWarmup(FRIENDS_SHEET_ART);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<FriendSummary | null>(null);
  const [detailTarget, setDetailTarget] = useState<FriendSummary | null>(null);
  const [buddyTarget, setBuddyTarget] = useState<FriendSummary | null>(null);
  const [buddyInviteOpen, setBuddyInviteOpen] = useState(false);
  const [keepsakeTarget, setKeepsakeTarget] = useState<Keepsake | null>(null);
  const [roomOpen, setRoomOpen] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [friendSearch, setFriendSearch] = useState('');
  const [pondOpen, setPondOpen] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const anySheetOpen = useSheetStore((s) => s.count > 0);
  const isAnyPanelOpen =
    anySheetOpen ||
    addOpen ||
    inviteOpen ||
    !!removeTarget ||
    !!detailTarget ||
    !!buddyTarget || buddyInviteOpen || !!keepsakeTarget || roomOpen || pondOpen;

  const claimable = friendsData?.claimable ?? 0;
  const gate = friendsData?.gate;

  const handleClaim = React.useCallback(async () => {
    if (claiming || claimable <= 0 || gate?.open === false) return;
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await fetch('/api/friends/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tz }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not collect your flies. Try again.');
      const granted = Math.max(0, Math.floor(data?.granted ?? 0));
      if (granted > 0) {
        const balanceAfter =
          typeof flyBalance === 'number' ? flyBalance + granted : undefined;
        presentFlyReward({
          amount: granted,
          balanceAfter,
        });
        void mutateFriends();
      } else {
        setClaimError(
          data?.capped
            ? "You've caught all the flies you can today. Come back tomorrow!"
            : 'Nothing to collect right now.',
        );
        void mutateFriends();
      }
    } catch (error) {
      setClaimError(error instanceof Error ? error.message : 'Could not collect your flies. Try again.');
    } finally {
      setClaiming(false);
    }
  }, [claiming, claimable, gate?.open, tz, mutateFriends, flyBalance]);

  const openInbox = React.useCallback(() => setPondOpen(true), []);
  const openFriend = React.useCallback(
    (friend: FriendSummary) => setDetailTarget(friend),
    [],
  );

  React.useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  const friends = React.useMemo(
    () => friendsData?.friends ?? [],
    [friendsData?.friends],
  );

  const rows = React.useMemo(() => {
    const buddies = new Set(pond.data?.habits.map((habit) => habit.partnerId) ?? []);
    return [...friends].sort((a, b) =>
      Number(!!buddyInviteByFriend.get(b.userId)) - Number(!!buddyInviteByFriend.get(a.userId)) ||
      Number(!!b.focusing) - Number(!!a.focusing) ||
      (b.tasksToday ?? 0) - (a.tasksToday ?? 0) ||
      Number(buddies.has(b.userId)) - Number(buddies.has(a.userId)) ||
      (a.name || a.frogName).localeCompare(b.name || b.frogName),
    );
  }, [friends, pond.data?.habits, buddyInviteByFriend]);
  const filteredRows = rows.filter((friend) => (friend.name + ' ' + friend.frogName).toLocaleLowerCase().includes(friendSearch.toLocaleLowerCase().trim()));
  const startBuddy = () => setBuddyInviteOpen(true);
  const openRoom = (id?: string) => { pond.clearActionError(); setRoomId(id ?? null); setRoomOpen(true); };

  const { unseenCount: unseenLooks } = useLookReactions(!!user);

  if (loading || !user || (!friendsData && !friendsError)) return <FriendsPageSkeleton />;

  const hasRealFriends = friends.length > 0;
  const pendingCount = requestsData?.incoming?.length ?? 0;
  const buddyInviteCount = buddyInvitesData?.incoming?.length ?? 0;
  const alertsCount = pendingCount + buddyInviteCount + unseenLooks;
  const alertsWaiting = pendingCount + buddyInviteCount;

  const firstInvite = buddyInvitesData?.incoming?.[0];
  const inviter = firstInvite
    ? friends.find((friend) => friend.userId === firstInvite.withUserId)
    : undefined;
  const inviterName = inviter
    ? (inviter.name || inviter.frogName).trim().split(/\s+/)[0]
    : null;
  const alertLabel =
    buddyInviteCount === 1 && !pendingCount && inviterName
      ? inviterName + ' wants to share a habit'
      : !pendingCount
        ? buddyInviteCount + ' habit invites waiting'
        : !buddyInviteCount
          ? pendingCount === 1
            ? '1 friend request'
            : pendingCount + ' friend requests'
          : pendingCount + buddyInviteCount + ' invites waiting';

  const together = (
    <TogetherSection
      data={pond.error && !pond.data ? undefined : pond.data}
      completedById={completedById}
      onComplete={async (taskId) => {
        await toggleTask(taskId);
        await pond.mutate();
        void mutateFriends();
      }}
      onStartBuddy={startBuddy}
      onOpenRoom={openRoom}
      hasFriends={hasRealFriends}
      paused={isAnyPanelOpen}
    />
  );

  return (
    <main className="fixed inset-0 z-0 overflow-hidden">
      <PondScene
        indices={indices}
        paused={isAnyPanelOpen}
        friends={rows}
        pinnedKeepsakeId={pond.data?.pinnedKeepsakeId ?? friendsData?.me?.pinnedKeepsakeId}
        onOpenFriend={openFriend}
        onInvite={() => setAddOpen(true)}
      >
        <div className="absolute inset-x-0 top-0 z-30 mx-auto max-w-4xl px-3 pt-[calc(3rem+env(safe-area-inset-top))] md:px-6">
          <MobileMenuCluster position="absolute" />
          <MobileHeaderActions
            position="absolute"
            visibleOnDesktop
            className="md:top-[calc(64px+0.75rem)]"
          >
            <FriendsFlyLink />
            <button
              type="button"
              onClick={openInbox}
              aria-label={alertsCount > 0 ? 'Your pond, ' + alertsCount + ' waiting' : 'Your pond'}
              className={cn(
                HEADER_CONTROL_ICON_BUTTON,
                'relative touch-manipulation text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              )}
            >
              <Users className="h-6 w-6" />
              {alertsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border-2 border-card bg-rose-500 px-1 text-[10px] font-black text-white">
                  {alertsCount > 9 ? '9+' : alertsCount}
                </span>
              )}
            </button>
          </MobileHeaderActions>
        </div>
        {user && <FlyGainPopup />}
        <div
          data-fly-sheet
          className={POND_OVERLAY_BOTTOM}
        >
          <PondFriendActions onAdd={() => setAddOpen(true)} onBuddy={startBuddy} />
          <PondBanner
            friends={friends}
            claimable={claimable}
            claiming={claiming}
            gate={gate}
            alertsWaiting={alertsWaiting}
            alertLabel={alertLabel}
            inviter={inviter && !pendingCount ? inviter : undefined}
            error={claimError || (friendsError || pond.error ? 'Some of your pond could not load.' : null)}
            onClaim={handleClaim}
            onRetry={() => { setClaimError(null); void mutateFriends(); void pond.mutate(); }}
            onReview={openInbox}
            onInvite={() => setInviteOpen(true)}
            paused={isAnyPanelOpen}
          />
        </div>
      </PondScene>

      <BaseSheet open={pondOpen} onOpenChange={setPondOpen} className="bg-[hsl(var(--board-list))] dark:bg-background sm:max-w-xl" closeAriaLabel="Close your pond">
        {({ bindScroll, entered }) => (
          <div className="flex max-h-[86dvh] flex-col">
            <div className="shrink-0 px-6 pb-3 pt-5 md:px-8">
              <h2 className="text-[22px] font-black tracking-tight text-foreground">Your pond</h2>
              <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">
                {hasRealFriends ? friends.length + (friends.length === 1 ? ' friend' : ' friends') + ' · their finished tasks send you flies' : 'Friends who finish tasks send you flies'}
              </p>
            </div>
            <div ref={bindScroll} className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain px-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-2 md:px-6">
              <FriendAlertsSection active={pondOpen} entered={entered} />
              <section aria-labelledby="pond-friends">
                <PondSectionHeader id="pond-friends" title="Friends" count={hasRealFriends ? String(friends.length) : null} />
                {hasRealFriends ? (
                  <>
                    <div className="-mt-1.5 mb-2 pl-3.5 empty:hidden"><CheerEarnHint /></div>
                    {friends.length > 6 && (
                      <label className={cn('mb-2 flex min-h-12 items-center gap-2.5 px-3.5 focus-within:ring-2 focus-within:ring-primary/40', POND_ROW)}>
                        <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="sr-only">Find a friend</span>
                        <input type="search" value={friendSearch} onChange={(event) => setFriendSearch(event.target.value)} placeholder="Find a friend…" autoComplete="off" name="friend-search" className="min-w-0 flex-1 bg-transparent py-2 text-[15px] font-medium text-foreground outline-none placeholder:text-muted-foreground/70" />
                      </label>
                    )}
                    <ul data-hint="friends-list" className="flex flex-col gap-2">
                      {filteredRows.map((entry) => (
                        <FriendRow
                          key={entry.userId}
                          entry={entry}
                          buddyInvites={buddyInviteByFriend.get(entry.userId) ?? 0}
                          onOpen={() => setDetailTarget(entry)}
                        />
                      ))}
                    </ul>
                    {!filteredRows.length && <p role="status" className="py-6 text-center text-[13px] font-semibold text-muted-foreground">No friends match that name.</p>}
                  </>
                ) : (
                  <button type="button" onClick={() => setAddOpen(true)} className={cn('flex w-full items-center gap-3 py-2 pl-2 pr-2.5', POND_ROW, POND_ROW_PRESS)}>
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/[0.12] text-primary">
                      <UserPlus className="h-5 w-5" strokeWidth={2.5} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold leading-tight text-foreground">Add your first friend</span>
                      <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-muted-foreground">Invite link, friend code or QR</span>
                    </span>
                    <span className={POND_PAD}><Plus className="h-5 w-5" strokeWidth={3} aria-hidden /></span>
                  </button>
                )}
              </section>
              {together}
              {pond.data && <KeepsakeShelf keepsakes={pond.data.keepsakes} pinnedId={pond.data.pinnedKeepsakeId} onSelect={(item) => { pond.clearActionError(); setKeepsakeTarget(item); }} />}
            </div>
          </div>
        )}
      </BaseSheet>

      <BuddyStartFlow open={buddyInviteOpen} onClose={() => setBuddyInviteOpen(false)} friends={friendsData?.friends} indices={resolvedIndices} source="friends_pond" />
      <KeepsakeSheet item={keepsakeTarget} onClose={() => setKeepsakeTarget(null)} pinnedId={pond.data?.pinnedKeepsakeId} onPin={pond.pinKeepsake} busy={pond.busy} error={pond.actionError} />
      <FocusRoomSheet open={roomOpen} roomId={roomId} room={pond.data?.rooms.find((room) => room.id === roomId)} serverNow={pond.data?.serverNow} busy={pond.busy} error={pond.actionError} onClose={() => setRoomOpen(false)} onAction={async (action, options) => { const id = await pond.roomAction(action, options); if (id && action !== 'leave') setRoomId(id); return id; }} />

      <AddFriendsSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        indices={indices}
      />
      <InviteFriendsModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        initialStep="overview"
      />
      <FriendDetailModal
        entry={detailTarget}
        onClose={() => setDetailTarget(null)}
        onRemove={(entry) => {
          setDetailTarget(null);
          setRemoveTarget(entry);
        }}
        onBuddyUp={(entry) => {
          setDetailTarget(null);
          setBuddyTarget(entry);
        }}
        allFriends={friendsData?.friends}
      />
      <BuddyStartFlow
        open={!!buddyTarget}
        onClose={() => setBuddyTarget(null)}
        friends={friends}
        indices={resolvedIndices}
        source="friend_detail"
        presetFriend={buddyTarget}
      />
      <RemoveFriendDialog
        target={removeTarget}
        onClose={() => setRemoveTarget(null)}
      />
      <BuddyNudgeSheet
        friends={friends}
        indices={resolvedIndices}
        ready={!!friendsData}
      />
    </main>
  );
}

function RemoveFriendDialog({
  target,
  onClose,
}: {
  target: FriendSummary | null;
  onClose: () => void;
}) {
  const [removing, setRemoving] = useState(false);
  useRegisterOpenSheet(!!target);

  const handleRemove = async () => {
    if (!target || removing) return;
    setRemoving(true);
    try {
      const res = await fetch('/api/friends', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendId: target.userId }),
      });
      if (res.ok) {
        mutateFriendsCaches();
        onClose();
      }
    } finally {
      setRemoving(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {target && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={removing ? undefined : onClose}
            className="fixed inset-0 z-[1500] bg-black/70 backdrop-blur-sm"
          />
          <div className="pointer-events-none fixed inset-0 z-[1501] flex items-center justify-center p-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', damping: 26, stiffness: 300 }}
              className="pointer-events-auto relative max-h-full w-full max-w-sm overflow-y-auto overscroll-contain rounded-[28px] border border-border bg-popover px-6 pb-6 pt-7 text-center text-popover-foreground shadow-2xl"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
                <UserMinus className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-black tracking-tight text-foreground">
                Remove friend?
              </h2>
              <p className="mt-1.5 text-[15px] font-medium text-muted-foreground">
                {target.name || target.frogName} will be removed from your
                friends. You can add each other again anytime.
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  onClick={handleRemove}
                  disabled={removing}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 py-3.5 text-base font-black tracking-tight text-white shadow-[0_5px_0_#be123c] transition-[background-color,transform,box-shadow,opacity] hover:bg-rose-600 active:translate-y-0.5 disabled:opacity-60"
                >
                  {removing && <Loader2 className="h-5 w-5 animate-spin" />}
                  {removing ? 'Removing…' : 'Remove friend'}
                </button>
                <button
                  onClick={onClose}
                  disabled={removing}
                  className="w-full rounded-2xl bg-muted py-3.5 text-base font-black tracking-tight text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

