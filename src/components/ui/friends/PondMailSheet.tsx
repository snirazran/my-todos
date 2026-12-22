'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BuddySheet } from '@/components/ui/buddy/BuddySheet';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/quick-add/kit';
import type { FriendMail } from '@/hooks/useFriendMail';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playSuccess, playTick } from '@/lib/catchSounds';
import type { IncomingGift } from '@/lib/friends/gifts';
import { answerBuddyInvite, answerFriendRequest, type InviteAnswer } from '@/lib/friends/respond';
import { hapticSuccess, hapticTick } from '@/lib/haptics';
import { useSheetStore } from '@/lib/sheetStore';
import { OpenGift } from './GiftInbox';
import { MailRow, mailLine } from './MailRow';

export function PondMailSheet({ mail, open, onClose }: { mail: FriendMail[]; open: boolean; onClose: () => void }) {
  const { resolvedIndices } = useWardrobeIndices(true);
  const covered = useSheetStore(state => state.count > 1);
  const [rows, setRows] = useState(mail);
  const [done, setDone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState('');
  const [gift, setGift] = useState<IncomingGift>();
  const [cheers, setCheers] = useState(0);

  useEffect(() => {
    setRows(current => {
      const added = mail.filter(item => !current.some(row => row.key === item.key));
      return added.length ? [...current, ...added] : current;
    });
  }, [mail]);

  const waiting = rows.filter(row => !done.includes(row.key)).length;

  async function answer(item: FriendMail, action: InviteAnswer) {
    if (busy || item.kind === 'gift') return;
    hapticTick();
    playTick();
    setBusy(item.key);
    setError('');
    try {
      if (item.kind === 'friend') await answerFriendRequest(item.request.id, action);
      else await answerBuddyInvite(item.invite.bondId, action);
      if (action === 'accept') {
        hapticSuccess();
        playSuccess();
        setDone(current => [...current, item.key]);
        setCheers(count => count + 1);
      } else {
        setRows(current => current.filter(row => row.key !== item.key));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(undefined);
    }
  }

  function closeGift() {
    if (gift && !mail.some(item => item.kind === 'gift' && item.gift.id === gift.id)) {
      setDone(current => [...current, 'gift:' + gift.id]);
      setCheers(count => count + 1);
    }
    setGift(undefined);
  }

  return (
    <>
      <BuddySheet
        open={open}
        onClose={onClose}
        covered={covered}
        step="mail"
        indices={resolvedIndices}
        letters={waiting}
        cheers={cheers}
        title={waiting ? 'You’ve got pond mail' : 'All caught up!'}
        subtitle={waiting ? 'Anything you skip stays on your Friends page.' : 'Your friends will be happy to hear from you.'}
        footer={
          <button type="button" className={waiting ? SECONDARY_BUTTON : PRIMARY_BUTTON} onClick={onClose}>
            {waiting ? 'Later' : 'Done'}
          </button>
        }
      >
        <ul className="flex flex-col gap-2.5 pb-1">
          <AnimatePresence initial={false}>
            {rows.map(item => (
              <MailRow key={item.key} line={mailLine(item)} done={done.includes(item.key)} busy={busy === item.key} blocked={!!busy}
                onAction={() => {
                  if (item.kind !== 'gift') return void answer(item, 'accept');
                  hapticTick();
                  playTick();
                  setGift(item.gift);
                }}
                onDecline={item.kind === 'gift' ? undefined : () => void answer(item, 'decline')} />
            ))}
          </AnimatePresence>
        </ul>
        {error && <p role="alert" className="mt-3 text-center text-sm font-bold text-destructive">{error}</p>}
      </BuddySheet>
      {gift && <OpenGift gift={gift} onClose={closeGift} />}
    </>
  );
}
