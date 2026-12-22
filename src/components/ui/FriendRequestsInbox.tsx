'use client';

import React, { useEffect, useState } from 'react';
import useSWR from 'swr';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FriendSuggestionsRow } from '@/components/ui/FriendSuggestionsRow';
import { PondSectionHeader } from '@/components/ui/friends/PondSocial';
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
import { MailRow, mailLine } from '@/components/ui/friends/MailRow';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function FriendAlertsSection({ active }: { active: boolean }) {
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
              {incoming.map((request) => (
                <MailRow
                  key={request.id}
                  line={mailLine({ key: request.id, kind: 'friend', request })}
                  busy={busyId === request.id}
                  onAction={() => respondFriend(request.id, 'accept')}
                  onDecline={() => respondFriend(request.id, 'decline')}
                />
              ))}
              {buddyInvites.map((invite) => (
                <MailRow
                  key={invite.bondId}
                  line={mailLine({ key: invite.bondId, kind: 'buddy', invite })}
                  busy={busyId === invite.bondId}
                  onAction={() => respondBuddy(invite.bondId, 'accept')}
                  onDecline={() => respondBuddy(invite.bondId, 'decline')}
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
