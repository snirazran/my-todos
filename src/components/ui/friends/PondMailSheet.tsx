'use client';

import { useState } from 'react';
import { BuddySheet } from '@/components/ui/buddy/BuddySheet';
import { FriendAlertsSection } from '@/components/ui/FriendRequestsInbox';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/quick-add/kit';
import type { FriendMail } from '@/hooks/useFriendMail';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { GiftInbox } from '@/lib/friends/gifts';
import { useSheetStore } from '@/lib/sheetStore';
import { PondGifts } from './GiftInbox';

export function PondMailSheet({ mail, inbox, open, onClose }: {
  mail: FriendMail[]; inbox?: GiftInbox; open: boolean; onClose: () => void;
}) {
  const { resolvedIndices } = useWardrobeIndices(true);
  const covered = useSheetStore(state => state.count > 1);
  const [partner] = useState(() => mail.map(item => item.kind === 'friend' ? item.request.indices
    : item.kind === 'buddy' ? item.invite.withIndices : undefined).find(Boolean));
  const [cheers, setCheers] = useState(0);
  const waiting = mail.length > 0;
  return (
    <BuddySheet
      open={open}
      onClose={onClose}
      covered={covered}
      step="mail"
      indices={resolvedIndices}
      partner={partner}
      arrive
      cheers={cheers}
      title={waiting ? 'You’ve got pond mail' : 'All caught up!'}
      subtitle={waiting ? 'A few things hopped in from your friends.' : 'Your friends will be happy to hear from you.'}
      footer={
        <button type="button" className={waiting ? SECONDARY_BUTTON : PRIMARY_BUTTON} onClick={onClose}>
          {waiting ? 'Later' : 'Done'}
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        <PondGifts inbox={{ incoming: inbox?.incoming ?? [], links: [], stickers: [] }} stickersFirst={false}>
          <FriendAlertsSection active={open} onAccept={() => setCheers(count => count + 1)} />
        </PondGifts>
      </div>
    </BuddySheet>
  );
}
