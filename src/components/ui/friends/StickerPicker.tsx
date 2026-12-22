'use client';

import { useEffect, useId, useRef, useState } from 'react';
import useSWR from 'swr';
import { Check, LockKeyhole } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { useInventory } from '@/hooks/useInventory';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import { dailyStickers, GIFT_NOTES, THANK_YOU_NOTES, type GiftNote, type Sticker, type ThankYouNote } from '@/lib/friends/gifts';
import { GiftMoment, GiftPanel, giftAction, newOrder, primary, readGiftData } from './GiftKit';
import { PondSticker } from './PondSticker';

const hint = 'text-center text-[13px] font-semibold text-muted-foreground';

export function NoteChoices<T extends string>({ options, note, setNote, busy, label }: {
  options: readonly T[]; note?: T; setNote: (note: T) => void; busy: boolean; label: string;
}) {
  const group = useId();
  return (
    <fieldset className="min-w-0" disabled={busy}>
      <legend className="mb-2 text-sm font-bold">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(n => <label key={n} className="relative">
          <input className="peer sr-only" type="radio" name={group} checked={note === n} onChange={() => setNote(n)} value={n} />
          <span className="flex h-full min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-muted px-3 py-2 text-left text-[13px] font-bold leading-tight transition-colors hover:bg-accent peer-checked:bg-primary/10 peer-checked:text-primary peer-checked:ring-2 peer-checked:ring-inset peer-checked:ring-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-4 peer-focus-visible:outline-primary peer-disabled:cursor-wait narrow:px-2.5">
            <span aria-hidden="true" className={cn('grid size-[18px] shrink-0 place-items-center rounded-full',
              note === n ? 'bg-primary text-primary-foreground' : 'bg-card ring-1 ring-inset ring-foreground/20')}>
              {note === n && <Check size={13} strokeWidth={3.5} />}
            </span>
            {n}
          </span>
        </label>)}
      </div>
    </fieldset>
  );
}

type Purpose =
  | { kind: 'send'; userId: string; name: string }
  | { kind: 'attach'; current?: Sticker; onPick: (sticker: Sticker) => void }
  | { kind: 'thanks'; giftId: string; name: string; onSent: (sticker: Sticker, note: ThankYouNote) => void };

export function StickerPicker({ purpose, onClose }: { purpose: Purpose; onClose: () => void }) {
  const { data, mutate } = useInventory(true, true);
  const [now, setNow] = useState(Date.now);
  const { data: selection, mutate: refresh } = useSWR<ReturnType<typeof dailyStickers>>(
    '/api/friends/reactions', readGiftData, { revalidateOnFocus: true },
  );
  const { stickers, endsAt } = selection && selection.endsAt > now ? selection : dailyStickers(now);
  const minutes = Math.ceil((endsAt - now) / 60000);
  const [choice, select] = useState<Sticker | null>(purpose.kind === 'attach' ? purpose.current ?? null : null);
  const [note, setNote] = useState<ThankYouNote>(THANK_YOU_NOTES[0]);
  const [greeting, setGreeting] = useState<GiftNote>();
  const selected = choice && stickers.some(s => s.id === choice.id) ? choice : null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<Sticker | null>(null);
  const order = useRef('');
  const locked = selected?.plus && !data?.isPremium;
  useEffect(() => {
    const update = () => {
      setNow(Date.now());
      if (Date.now() >= endsAt) void refresh();
    };
    const timer = window.setTimeout(update, Math.min(60000, Math.max(1, endsAt - Date.now())));
    document.addEventListener('visibilitychange', update);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', update); };
  }, [now, endsAt, refresh]);
  async function send() {
    if (busy || !selected) return;
    if (locked) {
      useUIStore.getState().setPremiumModalOpen(true, 'friend_stickers', {
        kind: 'stickers',
        stickers: [selected, ...stickers.filter(s => s.plus && s.id !== selected.id)],
      });
      return;
    }
    if (purpose.kind === 'attach') {
      purpose.onPick(selected);
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (purpose.kind === 'thanks') {
        await giftAction({ action: 'thanks', id: purpose.giftId, stickerId: selected.id, note });
        purpose.onSent(selected, note);
      } else {
        order.current ||= newOrder();
        await giftAction({ action: 'send', to: purpose.userId, kind: 'sticker', itemId: selected.id,
          price: 0, requestId: order.current, note: greeting });
        setSent(selected);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
      void mutate();
    } finally { setBusy(false); }
  }
  const name = purpose.kind === 'attach' ? '' : purpose.name;
  const title = purpose.kind === 'attach' ? 'Add a sticker' : purpose.kind === 'thanks' ? 'Thank ' + name : 'For ' + name;
  if (sent) return <GiftPanel title="Sticker sent!" onClose={onClose}
    footer={<button type="button" className={primary} onClick={onClose}>Done</button>}>
    <GiftMoment item={{ ...sent, kind: 'sticker', price: 0 }} note={greeting} />
    <p className={cn(hint, 'mt-2 truncate')}>Waiting in {name}’s pond</p>
  </GiftPanel>;
  return <GiftPanel title={title} busy={busy} back={purpose.kind === 'send' ? undefined : onClose} onClose={onClose}
    footer={<>
      {error && <p role="alert" className="mb-2 text-center text-sm font-semibold text-destructive">{error}</p>}
      {locked && selected && !busy ? (
        <PlusButton title="Unlock with Plus" disabled={!!selected.plus && !data} onClick={() => void send()} />
      ) : (
        <button type="button" className={primary}
          disabled={busy || !selected || (selected.plus && !data)} onClick={() => void send()}>
          {busy ? 'Sending…' : !selected ? 'Choose a sticker'
            : purpose.kind === 'thanks' ? 'Send thank you' : (purpose.kind === 'attach' ? 'Add “' : 'Send “') + selected.name + '”'}
        </button>
      )}
    </>}>
    {purpose.kind === 'send' ? <div className="relative mb-4 short:mb-2">
      <NoteChoices options={GIFT_NOTES} note={greeting} setNote={setGreeting} label="Add a note (optional)" busy={busy} />
      {greeting && <button type="button" disabled={busy} onClick={() => setGreeting(undefined)}
        className="absolute -top-2 right-0 h-9 px-2 text-[13px] font-bold text-primary">Clear</button>}
    </div> : purpose.kind === 'thanks' ? <div className="mb-4 short:mb-2">
      <NoteChoices options={THANK_YOU_NOTES} note={note} setNote={setNote} label="Pick a thank-you note" busy={busy} />
    </div> : <p className={cn(hint, 'mb-4 text-balance')}>They can pin your sticker beside their frog for 24 hours after opening it.</p>}
    {[false, true].map(plus => <section key={String(plus)} className="mb-4 short:mb-2 short:last:mb-0">
      <div className="mb-2 flex items-center justify-between short:mb-1">
        <h3 className="flex items-center gap-1 text-base font-black tracking-tight">
          {plus && <Icon name="frogPlus" className="size-6" />}{plus ? 'Plus exclusives' : 'Free today'}
        </h3>
        {!plus && <span className="text-xs font-bold tabular-nums text-muted-foreground">New in {Math.floor(minutes / 60)}h {minutes % 60}m</span>}
      </div>
      <div className="grid grid-cols-3 gap-2.5 [&>button:nth-child(2)]:[--sticker-delay:0.55s] [&>button:nth-child(3)]:[--sticker-delay:1.1s]">
        {stickers.filter(s => s.plus === plus).map(s => <button key={s.id} type="button" disabled={busy} aria-pressed={selected?.id === s.id}
          onClick={() => { if (selected?.id !== s.id) order.current = ''; select(s); setError(''); }}
          className={cn('relative flex flex-col items-center gap-1 rounded-2xl px-1 pb-3 pt-2 ring-1 ring-inset short:gap-0 short:py-1',
            s.plus ? 'bg-[#fff3cf] text-[#714200] ring-[#f3da97] dark:bg-amber-950 dark:text-amber-100 dark:ring-amber-700' : 'bg-primary/[.065] ring-primary/15',
            selected?.id === s.id && 'ring-[3px] ring-primary dark:ring-primary')}>
          {s.plus && !data?.isPremium && <LockKeyhole size={14} strokeWidth={3} className="absolute right-1.5 top-1.5" />}
          <span className={cn('grid max-w-full place-items-center', purpose.kind === 'attach' ? 'short:[&>svg]:size-14' : 'short:[&>svg]:size-11')}>
            <PondSticker id={s.id} size={purpose.kind === 'attach' ? 86 : 66} />
          </span>
          <span className="text-xs font-bold leading-tight short:text-[11px]">{s.name}</span>
        </button>)}
      </div>
    </section>)}
  </GiftPanel>;
}
