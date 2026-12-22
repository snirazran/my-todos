'use client';

import React, { useEffect, useState } from 'react';
import useSWR from 'swr';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, X, Loader2, Users } from 'lucide-react';
import { FriendSuggestionsRow } from '@/components/ui/FriendSuggestionsRow';
import { PondSectionHeader, POND_ROW } from '@/components/ui/friends/PondSocial';
import {
  answerBuddyInvite,
  answerFriendRequest,
  type BuddyInviteAlert,
  type FriendRequestAlert,
  type InviteAnswer,
} from '@/lib/friends/respond';
import { playSuccess } from '@/lib/catchSounds';
import { hapticSuccess } from '@/lib/haptics';
import { rowExit } from '@/components/ui/friends/MailFx';
import { cn } from '@/lib/utils';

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
  const reduce = useReducedMotion();
  return (
    <motion.li exit={rowExit(reduce, 8)}
      className={cn('grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 p-2 narrow:grid-cols-[auto_1fr_auto] narrow:p-3', POND_ROW)}>
      {avatar}
      <div className="min-w-0 narrow:col-span-2">
        <p className="line-clamp-2 break-words text-[15px] font-bold leading-tight text-foreground">{title}</p>
        <p className="mt-0.5 break-words text-[12.5px] font-semibold text-muted-foreground">{detail}</p>
      </div>
      <button type="button" onClick={onDecline} disabled={busy} aria-label={'Decline: ' + title} className={cn(DECLINE, 'size-11')}>
        <X className="h-4 w-4" strokeWidth={3} />
      </button>
      <button type="button" onClick={onAccept} disabled={busy} className={cn(ACCEPT, 'h-11 narrow:col-span-2 narrow:justify-center')}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" strokeWidth={3.5} aria-hidden />}
        {acceptLabel}
      </button>
    </motion.li>
  );
}

export function FriendAlertsSection({ active, onAccept }: { active: boolean; onAccept?: () => void }) {
  const { data, mutate } = useSWR<{ incoming: FriendRequestAlert[] }>(
    active ? '/api/friends/request' : null,
    fetcher,
    { revalidateOnFocus: false },
  );
  const { data: buddyData, mutate: mutateBuddy } = useSWR<{
    incoming: BuddyInviteAlert[];
  }>(active ? '/api/buddy/invite' : null, fetcher, { revalidateOnFocus: false });

  const reduce = useReducedMotion();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justAccepted, setJustAccepted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!active) setJustAccepted(false);
  }, [active]);

  const respond = async (id: string, action: InviteAnswer, send: () => Promise<void>) => {
    setBusyId(id);
    setError('');
    try {
      await send();
      if (action === 'accept') {
        hapticSuccess();
        playSuccess();
        onAccept?.();
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const respondFriend = async (requestId: string, action: InviteAnswer) => {
    const sent = await respond(requestId, action, async () => {
      await answerFriendRequest(requestId, action);
      await mutate();
    });
    if (sent && action === 'accept') setJustAccepted(true);
  };

  const respondBuddy = (bondId: string, action: InviteAnswer) => respond(bondId, action, async () => {
    await answerBuddyInvite(bondId, action);
    await mutateBuddy();
  });

  const incoming = data?.incoming ?? [];
  const buddyInvites = (buddyData?.incoming ?? []).filter(
    (b) => b.direction === 'incoming',
  );
  const waiting = incoming.length + buddyInvites.length;

  if (!waiting && !justAccepted && !error) return null;

  return (
    <>
      <AnimatePresence initial={false}>
      {waiting > 0 && (
        <motion.section key="waiting" exit={rowExit(reduce, 20)} aria-labelledby="pond-waiting">
          <PondSectionHeader id="pond-waiting" title="Waiting for you" count={String(waiting)} />
          <ul className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
            {incoming.map((req) => {
              const name = req.name || req.frogName || 'Someone';
              return (
                <AlertRow
                  key={req.id}
                  avatar={
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#447d3f] text-[17px] font-black text-white">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  }
                  title={name}
                  detail="Wants to be your friend"
                  busy={busyId === req.id}
                  onAccept={() => respondFriend(req.id, 'accept')}
                  onDecline={() => respondFriend(req.id, 'decline')}
                  acceptLabel="Accept"
                />
              );
            })}
            {buddyInvites.map((inv) => (
              <AlertRow
                key={inv.bondId}
                avatar={
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/[0.14] text-primary">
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
            </AnimatePresence>
          </ul>
        </motion.section>
      )}
      </AnimatePresence>
      {error && <p role="alert" className="text-center text-sm font-bold text-destructive">{error}</p>}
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
