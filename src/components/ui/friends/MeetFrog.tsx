'use client';

import type { ReactNode } from 'react';
import { Check, Loader2, UserPlus } from 'lucide-react';
import { FlyMark } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/quick-add/kit';
import { Skeleton } from '@/components/ui/Skeleton';
import { HOME_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import type { FrogRelation } from '@/lib/friends/profile';
import { cn } from '@/lib/utils';
import { PondSticker } from './PondSticker';

export type Meeting = {
  relation?: Exclude<FrogRelation, 'friend'>;
  league?: string | null;
  busy: boolean;
  issue: string;
  failed?: string;
  onAdd: () => void;
  onRetry: () => void;
};

const PERKS: Array<{ art: ReactNode; text: string }> = [
  { art: <FlyMark size={34} />, text: 'Finished goals bring flies to each other’s pond' },
  { art: <PondSticker id="hug" size={42} />, text: 'Send each other stickers and gifts' },
  { art: <Icon name="buddyUp" className="size-10" />, text: 'Share a goal and do it together' },
];

export function MeetFrog({ meeting, name }: { meeting: Meeting; name: string }) {
  const { relation, busy, issue, failed, onAdd, onRetry } = meeting;
  if (failed) return (
    <div className={cn(HOME_CARD_SURFACE, 'p-4 text-center')}>
      <p role="alert" className="text-[14px] font-bold text-muted-foreground">{failed}</p>
      <button type="button" onClick={onRetry} className={cn(SECONDARY_BUTTON, 'mt-3')}>Try again</button>
    </div>
  );
  if (!relation) return <Skeleton className="h-[52px] w-full rounded-2xl" />;
  const sent = relation === 'sent';
  return (
    <>
      <div>
        {sent ? (
          <p role="status" className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-primary/[0.12] px-4 text-center text-[16px] font-black text-primary">
            <Check className="size-5 shrink-0" strokeWidth={3.5} />Request sent
          </p>
        ) : (
          <button type="button" onClick={onAdd} disabled={busy} className={cn(PRIMARY_BUTTON, 'h-[52px] text-[17px]')}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <UserPlus className="size-5" strokeWidth={3} />}
            {relation === 'incoming' ? 'Accept friend request' : 'Add friend'}
          </button>
        )}
        {issue && <p role="alert" className="mt-2 text-center text-[13px] font-bold text-destructive">{issue}</p>}
      </div>
      <section className={cn(HOME_CARD_SURFACE, 'p-4 narrow:p-3')}>
        <h3 className="text-balance text-[16px] font-black tracking-tight text-foreground">
          {sent ? <>When <bdi>{name}</bdi> accepts</> : 'What friends do here'}
        </h3>
        <ul className="mt-2 flex flex-col gap-1.5">
          {PERKS.map(({ art, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center">{art}</span>
              <span className="text-[14.5px] font-bold leading-snug text-foreground">{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
