'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useRoomConcept } from '@/hooks/useRoomConcept';
import { useSheetStore } from '@/lib/sheetStore';
import {
  FriendsPageSkeleton,
} from '@/components/ui/Skeleton';
import { AddFriendsSheet } from '@/components/ui/AddFriendsSheet';
import { useIdleImageWarmup } from '@/lib/imageWarmup';
import { InviteFriendsModal } from '@/components/ui/InviteFriendsModal';
import { FriendDetailModal } from '@/components/ui/FriendDetailModal';
import { BuddyNudgeSheet } from '@/components/ui/BuddyNudgeSheet';
import { BuddyStartFlow } from '@/components/ui/BuddyStartFlow';
import { type FriendSummary } from '@/lib/friends/indices';
import {
  useInventory,
} from '@/hooks/useInventory';
import { presentFlyReward } from '@/components/ui/questRewardReveal';
import { takeBonuses } from '@/lib/bonus/store';
import { FlyGainPopup } from '@/components/ui/FlyGainPopup';
import { POND_OVERLAY_BOTTOM } from '@/components/ui/friends/PondStage';
import { PondScene, PondHeader, PondBanner, PondFriendActions } from '@/components/ui/friends/PondHero';
import { RemoveFriendDialog } from '@/components/ui/friends/RemoveFriendDialog';
import { PondSheet, type PondView } from '@/components/ui/friends/PondSheet';
import { useGiftInbox } from '@/components/ui/friends/GiftKit';
import { TogetherSection } from '@/components/ui/friends/PondSocial';
import { MemoryAlbum, type MemoryAction } from '@/components/ui/memories/MemoryAlbum';
import { MemoryMoment } from '@/components/ui/memories/MemoryMoment';
import { BadgePicker, useBadges } from '@/components/ui/badges/BadgePicker';
import { FocusRoomSheet } from '@/components/ui/friends/PondSheets';
import { usePond, pondFetcher } from '@/hooks/usePond';
import { useTaskData } from '@/hooks/useTaskData';
import { useMemoryAlbum } from '@/lib/friends/memoryAlbum';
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
  const [memory, setMemory] = useState<Keepsake | null>(null);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [badgesOpen, setBadgesOpen] = useState(false);
  const { badges } = useBadges(!!user);
  const albumRequested = useMemoryAlbum((state) => state.requested);
  React.useEffect(() => {
    if (!albumRequested) return;
    setAlbumOpen(true);
    useMemoryAlbum.setState({ requested: false });
  }, [albumRequested]);
  const [roomOpen, setRoomOpen] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [pondView, setPondView] = useState<PondView | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const anySheetOpen = useSheetStore((s) => s.count > 0);
  const isAnyPanelOpen =
    anySheetOpen ||
    addOpen ||
    inviteOpen ||
    !!removeTarget ||
    !!detailTarget ||
    !!buddyTarget || buddyInviteOpen || !!memory || albumOpen || badgesOpen || roomOpen || !!pondView;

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
        takeBonuses(data);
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

  const openInbox = React.useCallback(() => setPondView('inbox'), []);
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
  const startBuddy = () => setBuddyInviteOpen(true);
  const openRoom = (id?: string) => { pond.clearActionError(); setRoomId(id ?? null); setRoomOpen(true); };

  const startMemory = (action: MemoryAction) => {
    setMemory(null);
    setAlbumOpen(false);
    if (action === 'friends' || !friends.length) setAddOpen(true);
    else if (action === 'focus') openRoom();
    else if (action === 'together') setPondView('together');
    else if (action === 'gifts' || action === 'stickers') setPondView('friends');
    else startBuddy();
  };

  const gifts = useGiftInbox(user?.uid);
  const firstGift = gifts.data?.incoming[0];

  if (loading || !user || (!friendsData && !friendsError)) return <FriendsPageSkeleton />;

  const hasRealFriends = friends.length > 0;
  const pendingCount = requestsData?.incoming?.length ?? 0;
  const buddyInviteCount = buddyInvitesData?.incoming?.length ?? 0;
  const alertsWaiting = pendingCount + buddyInviteCount + (gifts.data?.incoming.length ?? 0);

  const firstInvite = buddyInvitesData?.incoming?.[0];
  const inviter = firstInvite
    ? friends.find((friend) => friend.userId === firstInvite.withUserId)
    : undefined;
  const inviterName = inviter
    ? (inviter.name || inviter.frogName).trim().split(/\s+/)[0]
    : null;
  const alertLabel = firstGift
    ? (firstGift.thankYouNote ? 'A thank you from ' : firstGift.sticker ? 'A sticker from ' : 'A gift from ') + firstGift.from
    : buddyInviteCount === 1 && !pendingCount && inviterName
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
    <main className="fixed inset-0 z-0 overflow-y-auto overscroll-none">
      <PondScene
        indices={indices}
        premium={friendsData?.me?.premium}
        badge={friendsData?.me?.badge}
        onOpenBadges={badges === undefined || badges?.length ? () => setBadgesOpen(true) : undefined}
        paused={isAnyPanelOpen}
        friends={rows}
        stickerPin={gifts.data ? gifts.data.friendsPin : friendsData?.me?.stickerPin}
        onManageStickers={() => setPondView('stickers')}
        pinnedKeepsakeId={pond.data ? pond.data.pinnedKeepsakeId : friendsData?.me?.pinnedKeepsakeId}
        keepsakes={pond.data?.keepsakes}
        onOpenMemories={() => setAlbumOpen(true)}
        onOpenFriend={openFriend}
        onInvite={() => setAddOpen(true)}
      >
        <PondHeader count={friends.length} alerts={alertsWaiting}
          onOpen={() => setPondView(alertsWaiting ? 'inbox' : 'friends')} />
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
            inviter={inviter && !pendingCount && !firstGift ? inviter : undefined}
            giftWaiting={!!firstGift}
            error={claimError || (friendsError || pond.error ? 'Some of your pond could not load.' : null)}
            onClaim={handleClaim}
            onRetry={() => { setClaimError(null); void mutateFriends(); void pond.mutate(); }}
            onReview={openInbox}
            onInvite={() => setInviteOpen(true)}
            paused={isAnyPanelOpen}
          />
        </div>
      </PondScene>

      <PondSheet
        view={pondView}
        onClose={() => setPondView(null)}
        friends={rows}
        invites={buddyInviteByFriend}
        onOpenFriend={openFriend}
        onAdd={() => setAddOpen(true)}
        alerts={alertsWaiting}
        inbox={gifts.data}
        onRetry={gifts.error ? () => void gifts.mutate() : undefined}
      >
        {together}
      </PondSheet>

      <BuddyStartFlow open={buddyInviteOpen} onClose={() => setBuddyInviteOpen(false)} friends={friendsData?.friends} indices={resolvedIndices} source="friends_pond" />
      <MemoryAlbum open={albumOpen} onClose={() => setAlbumOpen(false)} keepsakes={pond.data?.keepsakes}
        pinnedId={pond.data?.pinnedKeepsakeId} friends={friends} onSelect={setMemory} onAction={startMemory} />
      {memory && (
        <MemoryMoment key={memory.id} memory={memory} worn={pond.data?.pinnedKeepsakeId === memory.id}
          partner={friends.find((friend) => friend.userId === memory.partnerId)}
          onWorn={() => setAlbumOpen(false)} onAction={startMemory} onClose={() => setMemory(null)} />
      )}
      {badgesOpen && <BadgePicker badges={badges} shownId={friendsData?.me?.badge?.trackId} onClose={() => setBadgesOpen(false)} />}
      <FocusRoomSheet open={roomOpen} roomId={roomId} room={pond.data?.rooms.find((room) => room.id === roomId)} serverNow={pond.data?.serverNow} busy={pond.busy} error={pond.actionError} onClose={() => setRoomOpen(false)} onAction={async (action, options) => { const id = await pond.roomAction(action, options); if (id && action !== 'leave') setRoomId(id); return id; }} />

      <AddFriendsSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        indices={indices}
      />
      <InviteFriendsModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
      <FriendDetailModal
        entry={detailTarget}
        viewerPremium={friendsData?.me?.premium}
        onClose={() => setDetailTarget(null)}
        onRemove={(entry) => {
          setDetailTarget(null);
          setRemoveTarget(entry);
        }}
        onBuddyUp={(entry) => {
          setDetailTarget(null);
          setBuddyTarget(entry);
        }}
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
