'use client';

import React, { useEffect, useState } from 'react';
import useSWR, { mutate as globalMutate } from 'swr';
import { Check, X, Loader2, Users } from 'lucide-react';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { FriendSuggestionsRow } from '@/components/ui/FriendSuggestionsRow';
import { LookLikesList } from '@/components/ui/LookReactions';
import { useLookReactions } from '@/hooks/useLookReactions';
import { PondSectionHeader, POND_ROW } from '@/components/ui/friends/PondSocial';
import { cn } from '@/lib/utils';
import {
  LOOK_WINDOW_MS,
  type ReceivedReaction,
} from '@/lib/friends/lookReactions';

type IncomingRequest = {
  id: string;
  fromUserId: string;
  name: string;
  frogName: string;
  createdAt: string;
};

type BuddyInvite = {
  bondId: string;
  direction: 'incoming' | 'outgoing';
  withName: string;
  text: string;
  repeatLabel: string;
  scheduleLabel?: string;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const DECLINE = 'grid h-10 w-10 shrink-0 touch-manipulation place-items-center rounded-full bg-muted text-muted-foreground transition-[transform,background-color] duration-150 ease-out hover:bg-muted/70 active:scale-[0.94] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const ACCEPT = 'inline-flex h-10 shrink-0 touch-manipulation items-center gap-1.5 rounded-full bg-[#447d3f] pl-3 pr-3.5 text-[13px] font-black text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.14)] transition-[transform,background-color] duration-150 ease-out hover:bg-[#3d7038] active:scale-[0.96] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

function AlertRow({ avatar, title, detail, busy, onAccept, onDecline, acceptLabel }: {
  avatar: React.ReactNode;
  title: string;
  detail: string;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
  acceptLabel: string;
}) {
  return (
    <li className={cn('flex items-center gap-3 py-2 pl-2 pr-2', POND_ROW)}>
      {avatar}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold leading-tight text-foreground">{title}</p>
        <p className="mt-0.5 truncate text-[12.5px] font-semibold text-muted-foreground">{detail}</p>
      </div>
      <button type="button" onClick={onDecline} disabled={busy} aria-label={'Decline: ' + title} className={DECLINE}>
        <X className="h-4 w-4" strokeWidth={3} />
      </button>
      <button type="button" onClick={onAccept} disabled={busy} className={ACCEPT}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" strokeWidth={3.5} aria-hidden />}
        {acceptLabel}
      </button>
    </li>
  );
}

export function FriendAlertsSection({ active, entered }: { active: boolean; entered: boolean }) {
  const { data, mutate } = useSWR<{ incoming: IncomingRequest[] }>(
    active ? '/api/friends/request' : null,
    fetcher,
    { revalidateOnFocus: false },
  );
  const { data: buddyData, mutate: mutateBuddy } = useSWR<{
    incoming: BuddyInvite[];
  }>(active ? '/api/buddy/invite' : null, fetcher, { revalidateOnFocus: false });

  const { reactions, unseenCount: unseenLooks, markSeen } = useLookReactions();
  const [likesBatch, setLikesBatch] = useState<ReceivedReaction[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justAccepted, setJustAccepted] = useState(false);

  useEffect(() => {
    if (!active) {
      setLikesBatch(null);
      setJustAccepted(false);
      return;
    }
    if (likesBatch !== null || unseenLooks === 0) return;
    const cutoff = Date.now() - LOOK_WINDOW_MS;
    setLikesBatch(
      reactions.filter(
        (r) => !r.seen && new Date(r.createdAt).getTime() >= cutoff,
      ),
    );
    void markSeen();
  }, [active, likesBatch, unseenLooks, reactions, markSeen]);

  const likesCount = likesBatch?.length ?? unseenLooks;

  const respond = async (requestId: string, action: 'accept' | 'decline') => {
    setBusyId(requestId);
    try {
      const res = await fetch('/api/friends/request', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, action }),
      });
      if (res.ok) {
        await mutate();
        mutateFriendsCaches();
        if (action === 'accept') {
          setJustAccepted(true);
          globalMutate('/api/friends/suggestions');
        }
      }
    } catch {
    } finally {
      setBusyId(null);
    }
  };

  const respondBuddy = async (bondId: string, action: 'accept' | 'decline') => {
    setBusyId(bondId);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const res = await fetch(`/api/buddy/${bondId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timezone: tz }),
      });
      if (res.ok) {
        await mutateBuddy();
        mutateFriendsCaches();
      }
    } catch {
    } finally {
      setBusyId(null);
    }
  };

  const incoming = data?.incoming ?? [];
  const buddyInvites = (buddyData?.incoming ?? []).filter(
    (b) => b.direction === 'incoming',
  );
  const waiting = incoming.length + buddyInvites.length;

  if (!waiting && !likesCount && !justAccepted) return null;

  return (
    <>
      {waiting > 0 && (
        <section aria-labelledby="pond-waiting">
          <PondSectionHeader id="pond-waiting" title="Waiting for you" count={String(waiting)} />
          <ul className="flex flex-col gap-2">
            {incoming.map((req) => {
              const name = req.name || req.frogName || 'Someone';
              return (
                <AlertRow
                  key={req.id}
                  avatar={
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#447d3f] text-[17px] font-black text-white">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  }
                  title={name}
                  detail="Wants to be your friend"
                  busy={busyId === req.id}
                  onAccept={() => respond(req.id, 'accept')}
                  onDecline={() => respond(req.id, 'decline')}
                  acceptLabel="Accept"
                />
              );
            })}
            {buddyInvites.map((inv) => (
              <AlertRow
                key={inv.bondId}
                avatar={
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/[0.14] text-primary">
                    <Users className="h-5 w-5" strokeWidth={2.5} aria-hidden />
                  </span>
                }
                title={inv.withName + ' wants to team up'}
                detail={inv.text + (inv.scheduleLabel ? ' · ' + inv.scheduleLabel : '')}
                busy={busyId === inv.bondId}
                onAccept={() => respondBuddy(inv.bondId, 'accept')}
                onDecline={() => respondBuddy(inv.bondId, 'decline')}
                acceptLabel="Join"
              />
            ))}
          </ul>
        </section>
      )}
      {likesCount > 0 && (
        <section aria-labelledby="pond-likes">
          <PondSectionHeader id="pond-likes" title="Likes on your look" count={String(likesCount)} />
          <LookLikesList showFrogs={entered} reactions={likesBatch ?? []} />
        </section>
      )}
      {justAccepted && (
        <FriendSuggestionsRow
          enabled={active}
          variant="section"
          title="People you may know"
        />
      )}
    </>
  );
}
