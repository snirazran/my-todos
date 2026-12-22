'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { STICKERS, type GiftInbox, type IncomingGift, type Parcel, type StickerPlace } from '@/lib/friends/gifts';
import { cn } from '@/lib/utils';
import { PondSectionHeader, POND_ROW, POND_ROW_PRESS } from './PondSocial';
import { giftAction, GiftArt, GiftMoment, GiftPanel, primary, quiet, ShareGift, StickerPlaces } from './GiftKit';
import { rowExit } from './MailFx';
import { PondSticker } from './PondSticker';
import { FriendGiftReveal } from './FriendGiftReveal';
import { OpenSticker } from './OpenSticker';

export function OpenGift({ gift, sealed, onClose }: { gift: IncomingGift; sealed?: boolean; onClose: () => void }) {
  return gift.sticker
    ? <OpenSticker key={gift.id} id={gift.id} from={gift.from} note={gift.thankYouNote ?? gift.note} sticker={gift.sticker} sealed={sealed} onClose={onClose} />
    : <FriendGiftReveal key={gift.id} gift={gift} onClose={onClose} />;
}

function ManageLink({ parcel, code, onClose }: { parcel: Parcel; code: string; onClose: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  async function cancel() {
    if (!confirm) { setConfirm(true); return; }
    setBusy(true);
    try {
      await giftAction({ action: 'cancel', id: parcel.id });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally { setBusy(false); }
  }
  return <GiftPanel title="Your gift link" onClose={onClose} busy={busy}>
    <GiftMoment item={parcel.contents} note={parcel.note} attachedSticker={parcel.attachedSticker} />
    <p className="my-4 text-balance text-center text-sm font-semibold text-muted-foreground">
      {confirm ? 'The link will stop working and your flies will be returned.' : 'The first person to open the gift gets it. Share privately.'}
    </p>
    {!confirm && <ShareGift id={parcel.id} code={code} />}
    {error && <p role="alert" className="mt-2 text-center text-sm text-destructive">{error}</p>}
    <button type="button" className={cn(quiet, 'mt-2 flex w-full items-center justify-center gap-1 text-destructive')}
      disabled={busy} onClick={() => void cancel()}>
      {confirm ? 'Confirm cancellation' : 'Cancel link'} · Refund <FlyAmount amount={parcel.contents.price} />
    </button>
    {confirm && <button type="button" className={cn(quiet, 'w-full')} disabled={busy} onClick={() => setConfirm(false)}>Keep link</button>}
  </GiftPanel>;
}

export function PondGifts({ inbox, children, stickersFirst }: {
  inbox?: GiftInbox;
  children: React.ReactNode;
  stickersFirst: boolean;
}) {
  const [gift, setGift] = useState<IncomingGift>();
  const [link, setLink] = useState<Parcel>();
  const reduce = useReducedMotion();
  const incoming = inbox?.incoming ?? [];
  const links = inbox?.links ?? [];
  const row = cn(POND_ROW, POND_ROW_PRESS, 'flex w-full items-center gap-3 py-2 pl-2 pr-4');
  const pins = inbox && inbox.stickers.length > 0 && <StickerPins inbox={inbox} />;
  return <>
    {stickersFirst && pins}
    <AnimatePresence initial={false}>
    {incoming.length > 0 && <motion.section key="incoming" exit={rowExit(reduce, 20)}>
      <PondSectionHeader title="Gifts & stickers" count={String(incoming.length)} />
      <div className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
        {incoming.map(p => <motion.div key={p.id} exit={rowExit(reduce, 8)}>
          <button type="button" className={row} onClick={() => setGift(p)}>
          {p.sticker ? <PondSticker id={p.sticker.id} size={54} /> : <Icon name="closetGifts" className="size-14 shrink-0" />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-black">{p.thankYouNote ?? p.sticker?.name ?? 'A gift for you!'}</span>
            <span className="block truncate text-[13px] font-semibold text-muted-foreground">From {p.from}</span>
          </span>
          <span className="text-sm font-black text-primary">{p.sticker ? 'View' : 'Open'}</span>
          </button>
        </motion.div>)}
        </AnimatePresence>
      </div>
    </motion.section>}
    </AnimatePresence>
    {children}
    {!stickersFirst && pins}
    {links.length > 0 && inbox?.friendCode && <section>
      <PondSectionHeader title="Your unopened links" />
      <div className="flex flex-col gap-2">
        {links.map(p => <button type="button" className={row} key={p.id} onClick={() => setLink(p)}>
          <span className="w-12 shrink-0"><GiftArt item={p.contents} /></span>
          <span className="min-w-0 flex-1 truncate text-sm font-bold">{p.contents.name}</span>
          <span className="text-xs font-black text-primary">Manage</span><ChevronRight size={16} />
        </button>)}
      </div>
    </section>}
    {gift && <OpenGift gift={gift} onClose={() => setGift(undefined)} />}
    {link && inbox?.friendCode && <ManageLink parcel={link} code={inbox.friendCode} onClose={() => setLink(undefined)} />}
  </>;
}

function StickerPins({ inbox }: { inbox: GiftInbox }) {
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const active = inbox.stickers.filter(s => s.expiresAt > now);
  const next = Math.min(...active.map(s => s.expiresAt));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, Math.min(60000, next - Date.now())));
    return () => clearTimeout(timer);
  }, [now, next]);
  async function change(id: string, place: StickerPlace, pinned: boolean) {
    setBusy(true);
    setIssue('');
    try { await giftAction({ action: pinned ? 'unpin' : 'pin', id, place }); }
    catch (e) { setIssue(e instanceof Error ? e.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  if (!active.length) return null;
  return <section>
    <PondSectionHeader title="Your stickers" count={String(active.length)} />
    <p className="mb-3 px-3.5 text-[13px] font-semibold text-muted-foreground">Stick one beside your frog on each page. Only you see Home.</p>
    <div className="flex flex-col gap-2">
      {active.map(s => {
        const home = inbox.pin?.id === s.id;
        const friends = inbox.friendsPin?.id === s.id;
        const name = STICKERS.find(item => item.id === s.sticker)?.name ?? 'Sticker';
        const mins = Math.ceil((s.expiresAt - now) / 60000);
        return <div key={s.id} className={cn(POND_ROW, 'p-3 pt-2')}>
          <div className="mb-2 flex items-center gap-3">
            <PondSticker id={s.sticker} size={54} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-black">{name}</p>
              <p className="truncate text-[13px] font-semibold text-muted-foreground">From {s.from}</p>
            </div>
            <span className="text-xs font-bold tabular-nums text-muted-foreground">
              {mins >= 60 && Math.floor(mins / 60) + 'h '}{mins % 60}m left
            </span>
          </div>
          <StickerPlaces name={name} home={home} friends={friends} busy={busy}
            onToggle={place => void change(s.id, place, place === 'home' ? home : friends)} />
        </div>;
      })}
    </div>
    {issue && <p role="alert" className="text-sm font-bold text-destructive">{issue}</p>}
  </section>;
}
