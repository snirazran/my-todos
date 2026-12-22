'use client';

import { useState } from 'react';
import { BuddySheet, GoalSummary } from '@/components/ui/buddy/BuddySheet';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import type { InviteMail } from '@/hooks/useFriendMail';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { answerBuddyInvite, answerFriendRequest, type InviteAnswer } from '@/lib/friends/respond';
import { playCelebrate, playTick } from '@/lib/catchSounds';
import { hapticSuccess, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { quiet } from './GiftKit';

function copyFor(mail: InviteMail, bonus: number) {
  if (mail.kind === 'friend') {
    const name = mail.request.name || mail.request.frogName || 'Someone';
    return {
      title: `${name} wants to be friends`,
      subtitle: 'Friends send each other flies, stickers and gifts.',
      accept: 'Accept',
      doneTitle: `You and ${name} are friends!`,
      doneSubtitle: 'When they finish tasks, flies land in your pond.',
    };
  }
  const name = mail.invite.withName;
  return {
    title: `${name} wants to team up`,
    subtitle: `Finish it together and you each get ${bonus} ${bonus === 1 ? 'fly' : 'flies'}.`,
    accept: 'Join',
    doneTitle: 'You’re Goal Buddies!',
    doneSubtitle: `It’s on your list now. ${name} will see when you finish.`,
  };
}

export function InvitePopup({ mail, open, onClose }: { mail: InviteMail; open: boolean; onClose: () => void }) {
  const { resolvedIndices } = useWardrobeIndices(true);
  const bonus = useBuddyBonusFlies();
  const [busy, setBusy] = useState<InviteAnswer>();
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);
  const copy = copyFor(mail, bonus);
  const partner = mail.kind === 'friend' ? mail.request.indices : mail.invite.withIndices;

  async function answer(action: InviteAnswer) {
    if (busy) return;
    hapticTick();
    playTick();
    setBusy(action);
    setError('');
    try {
      if (mail.kind === 'friend') await answerFriendRequest(mail.request.id, action);
      else await answerBuddyInvite(mail.invite.bondId, action);
      if (action === 'accept') {
        hapticSuccess();
        playCelebrate();
        setAccepted(true);
      } else onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <BuddySheet
      open={open}
      onClose={onClose}
      busy={!!busy}
      step={accepted ? 'done' : 'offer'}
      indices={resolvedIndices}
      partner={partner}
      arrive
      cheers={accepted ? 1 : 0}
      title={accepted ? copy.doneTitle : copy.title}
      subtitle={accepted ? copy.doneSubtitle : copy.subtitle}
      footer={accepted ? (
        <button type="button" className={PRIMARY_BUTTON} onClick={onClose}>Done</button>
      ) : (
        <>
          {error && <p role="alert" className="mb-3 text-center text-sm font-bold text-destructive">{error}</p>}
          <button type="button" className={PRIMARY_BUTTON} disabled={!!busy} onClick={() => void answer('accept')}>
            {busy === 'accept' ? 'One moment…' : copy.accept}
          </button>
          <button type="button" className={cn(quiet, 'mt-2 w-full')} disabled={!!busy} onClick={() => void answer('decline')}>
            Decline
          </button>
        </>
      )}
    >
      {mail.kind === 'buddy' && <GoalSummary text={mail.invite.text} schedule={mail.invite.scheduleLabel} />}
    </BuddySheet>
  );
}
