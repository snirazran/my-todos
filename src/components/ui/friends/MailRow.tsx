import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Heart, Loader2, X } from 'lucide-react';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import { Icon } from '@/components/ui/Icon';
import type { FriendMail } from '@/hooks/useFriendMail';
import type { IncomingGift } from '@/lib/friends/gifts';
import type { FrogIndices } from '@/lib/friends/indices';
import { cn } from '@/lib/utils';
import { rowExit } from './MailFx';
import { POND_ROW } from './PondSocial';
import { MiniEnvelope } from './StickerEnvelope';

export type MailKind = 'gift' | 'sticker' | 'friend' | 'buddy';
export type MailLine = { kind: MailKind; name: string; detail: string; indices?: FrogIndices; action: string; doneText: string };

export function giftLine(gift: IncomingGift): MailLine {
  return {
    kind: gift.sticker ? 'sticker' : 'gift',
    name: gift.from,
    indices: gift.fromIndices,
    detail: gift.thankYouNote ? 'Sent you a thank-you' : gift.sticker ? 'Sent you a sticker' : 'Sent you a gift',
    action: 'Open',
    doneText: 'Opened',
  };
}

export function mailLine(mail: FriendMail): MailLine {
  if (mail.kind === 'gift') return giftLine(mail.gift);
  if (mail.kind === 'friend') return {
    kind: 'friend', name: mail.request.name || mail.request.frogName || 'Someone', indices: mail.request.indices,
    detail: 'Wants to be friends', action: 'Accept', doneText: 'You’re friends now!',
  };
  const { withName, withIndices, text, scheduleLabel } = mail.invite;
  return {
    kind: 'buddy', name: withName, indices: withIndices,
    detail: `Team up on “${text}”${scheduleLabel ? ' · ' + scheduleLabel : ''}`, action: 'Join', doneText: 'You’re Goal Buddies!',
  };
}

const BADGE: Record<MailKind, ReactNode> = {
  gift: <Icon name="closetGifts" className="size-[21px]" />,
  sticker: <MiniEnvelope className="w-[20px]" />,
  friend: <Heart className="size-[15px] fill-[#f16988] text-[#f16988]" />,
  buddy: <Check className="size-4 text-[#447d3f]" strokeWidth={4} />,
};

const ACTION = 'inline-flex h-11 min-w-[76px] shrink-0 touch-manipulation items-center justify-center rounded-full bg-[#447d3f] px-4 text-[14px] font-black text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.16)] transition-[transform,background-color] duration-150 hover:bg-[#3d7038] active:scale-[0.96] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';
const DECLINE = 'grid size-11 shrink-0 touch-manipulation place-items-center rounded-full bg-muted text-muted-foreground transition-transform duration-150 hover:bg-muted/70 active:scale-[0.94] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

export function MailRow({ line, busy, blocked, done, onAction, onDecline }: {
  line: MailLine; busy?: boolean; blocked?: boolean; done?: boolean; onAction: () => void; onDecline?: () => void;
}) {
  const reduce = useReducedMotion();
  const { kind, name, detail, indices, action, doneText } = line;
  return (
    <motion.li exit={rowExit(reduce, 8)} className={cn(POND_ROW, 'flex items-center gap-3 p-2.5 transition-colors duration-200', done && 'bg-[#eff7e8] dark:bg-emerald-300/10')}>
      <span aria-hidden className="relative shrink-0">
        <BuddyFrogFace indices={indices} size={50} zoom={1.8} centerY={0.5} className="bg-[#dcefd2] dark:bg-[#2f4a33]" />
        <span className="absolute -bottom-1 -right-1.5 grid size-[26px] place-items-center rounded-full bg-white shadow-[0_0_0_2px_hsl(var(--card)),0_1px_3px_2px_rgba(15,40,20,.16)]">{BADGE[kind]}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-[16px] font-black leading-tight text-foreground">{name}</span>
        <span role={done ? 'status' : undefined} className={cn('mt-0.5 line-clamp-3 break-words text-[13px] font-semibold leading-snug', done ? 'text-primary' : 'text-muted-foreground')}>{done ? doneText : detail}</span>
      </span>
      {done ? (
        <motion.span aria-hidden className="mr-1 grid size-9 shrink-0 place-items-center rounded-full bg-[#58a34f] text-white"
          initial={reduce ? false : { scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.45, bounce: 0.5 }}>
          <Check className="size-5" strokeWidth={4} />
        </motion.span>
      ) : (
        <span className="flex shrink-0 items-center gap-1.5">
          {onDecline && <button type="button" onClick={onDecline} disabled={busy || blocked} aria-label={`Decline: ${name}. ${detail}`} className={DECLINE}><X className="size-[18px]" strokeWidth={3} /></button>}
          <button type="button" onClick={onAction} disabled={busy || blocked} aria-label={`${action}: ${name}. ${detail}`} className={ACTION}>
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : action}
          </button>
        </span>
      )}
    </motion.li>
  );
}
