'use client';

import { ActivityCard } from '@/components/home/ActivityCard';
import { BuddyScene } from '@/components/home/ActivityScenes';
import React, { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useAuth } from '@/components/auth/AuthContext';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { BuddyStartFlow } from '@/components/ui/BuddyStartFlow';
import type { FriendSummary } from '@/lib/friends/indices';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type FrogIndices = React.ComponentProps<typeof FrogSnapshot>['indices'];

const DISMISS_FOR_MS = 7 * 24 * 60 * 60 * 1000;

export function BuddyNudgeCardView({
  indices,
  friendIndices,
  bonusFlies,
  onOpen,
}: {
  indices?: FrogIndices;
  friendIndices?: FrogIndices;
  bonusFlies: number;
  onOpen: () => void;
}) {
  return (
    <section className="rounded-[20px] bg-primary/[.08] px-4 pb-5 pt-4 narrow:px-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 pb-3">
          <h3 className="text-[17px] font-black leading-tight tracking-tight text-foreground narrow:text-base">
            Share a goal
          </h3>
          <p className="mt-1 max-w-[19rem] text-[13px] font-semibold leading-snug text-foreground/75">
            {bonusFlies > 0 ? <>Finish it together and earn{' '}
              <span className="whitespace-nowrap font-black text-primary">
                <img src="/fly.svg" width={18} height={18} alt="" className="inline-block align-text-bottom" />{' '}
                {bonusFlies} {bonusFlies === 1 ? 'fly' : 'flies'} each.
              </span>
            </> : 'Pick a habit and keep each other going.'}
          </p>
        </div>
        <div aria-hidden className="pointer-events-none relative h-[68px] w-[136px] shrink-0 self-end narrow:h-14 narrow:w-[108px]">
          <div className="absolute bottom-1 right-0 flex origin-bottom-right narrow:scale-[.8]">
            <FrogSnapshot width={80} height={74} indices={indices} />
            <FrogSnapshot width={80} height={74} className="-ml-6 -scale-x-100" indices={friendIndices} />
          </div>
        </div>
      </div>
      <button type="button" onClick={onOpen}
        className={`${PRIMARY_BUTTON} relative text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2`}>
        Buddy up
      </button>
    </section>
  );
}

export function BuddyNudgeCard() {
  const { user } = useAuth();
  const { resolvedIndices } = useWardrobeIndices(!!user);
  const uid = user?.uid;
  const [dismissedUntil, setDismissedUntil] = useState<number | null>(null);
  const [readyUser, setReadyUser] = useState<string | null>(null);
  const bonusFlies = useBuddyBonusFlies(!!user);
  const [flowOpen, setFlowOpen] = useState(false);

  useEffect(() => {
    if (!uid) return;
    const key = `frogress.home-buddy.dismissed-until.${uid}`;
    const sync = () => {
      try {
        const until = Number(localStorage.getItem(key));
        setDismissedUntil(Number.isFinite(until) && until > Date.now() ? until : null);
      } catch {
        setDismissedUntil(null);
      }
      setReadyUser(uid);
    };
    sync();
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) sync();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [uid]);

  useEffect(() => {
    if (dismissedUntil === null) return;
    const timer = window.setTimeout(() => setDismissedUntil(null), Math.max(0, dismissedUntil - Date.now()));
    return () => window.clearTimeout(timer);
  }, [dismissedUntil]);

  const show = !!uid && readyUser === uid && dismissedUntil === null;
  const dismiss = () => {
    if (!uid) return;
    const until = Date.now() + DISMISS_FOR_MS;
    setDismissedUntil(until);
    try {
      localStorage.setItem(`frogress.home-buddy.dismissed-until.${uid}`, String(until));
    } catch {
      // Keep the dismissal for this session when storage is unavailable.
    }
  };

  const { data } = useSWR<{ friends: FriendSummary[] }>(
    user && (show || flowOpen) ? '/api/friends' : null,
    fetcher,
    { revalidateOnFocus: false },
  );
  const friends = data?.friends;
  const buddy = friends?.reduce<FriendSummary | undefined>(
    (best, friend) => (friend.tasksToday ?? 0) > (best?.tasksToday ?? -1) ? friend : best, undefined);

  if (!user) return null;

  return (
    <>
      {show && (
        <ActivityCard
          look="buddy"
          scene={live => <BuddyScene indices={resolvedIndices} friendIndices={buddy?.indices} live={live} />}
          title="Share a goal"
          detail={<>Finish it together and you each get {bonusFlies} {bonusFlies === 1 ? 'fly' : 'flies'}.</>}
          action="Buddy up"
          onOpen={() => setFlowOpen(true)}
          dismissLabel="Dismiss buddy suggestion"
          onDismiss={dismiss}
        />
      )}

      <BuddyStartFlow
        open={flowOpen}
        onClose={() => setFlowOpen(false)}
        friends={friends}
        indices={resolvedIndices}
        source="home_card"
      />
    </>
  );
}
