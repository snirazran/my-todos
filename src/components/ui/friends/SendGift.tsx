'use client';

import { useRef, useState } from 'react';
import useSWR from 'swr';
import { ArrowRight, ChevronRight, Plus, Search, X } from 'lucide-react';
import { FlyAmount, FlyPriceChip } from '@/components/ui/FlyAmount';
import { useUIStore } from '@/lib/uiStore';
import { TopUpButton } from '@/components/ui/shop/purchase/TopUpButton';
import { Icon } from '@/components/ui/Icon';
import { NoteChoices, StickerPicker } from './StickerPicker';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { GIFT_NOTES, type GiftItem, type GiftNote, type GiftShop, type Sticker } from '@/lib/friends/gifts';
import type { FriendSummary } from '@/lib/friends/indices';
import { LeagueFrogFace } from '@/components/ui/BuddyBadge';
import { PondSticker } from './PondSticker';
import { GiftArt, GiftMoment, GiftPanel, ShareGift, GIFT_API, giftAction, newOrder, primary, quiet, giftButton, readGiftData, timezone } from './GiftKit';

type Friend = Pick<FriendSummary, 'userId' | 'name' | 'frogName' | 'indices'>;
type Target = { id: string; kind: GiftItem['kind'] };
type Result = { id?: string; friendCode?: string; repeated?: boolean };

const hint = 'text-center text-[13px] font-semibold text-muted-foreground';

function FriendPicker({ item, query, setQuery, choose, onClose }: {
  item: GiftItem; query: string; setQuery: (value: string) => void;
  choose: (friend: Friend | null) => void; onClose: () => void;
}) {
  const { data, error, mutate } = useSWR<{ friends: Friend[] }>(
    '/api/friends?tz=' + encodeURIComponent(timezone()), readGiftData,
  );
  const friends = data?.friends ?? [];
  const searchable = friends.length > 4 || !!query;
  const term = query.trim().toLocaleLowerCase();
  const matches = friends.filter(f => (f.name + ' ' + f.frogName).toLocaleLowerCase().includes(term));
  return <GiftPanel title="Who’s it for?" onClose={onClose}
    footer={<button type="button" onClick={() => choose(null)} className={cn(giftButton, 'w-full')}>
      <Icon name="closetGifts" className="size-10 shrink-0 rotate-6" />
      Invite with a gift link
    </button>}>
    <div className="mb-4 flex items-center gap-3 rounded-[20px] bg-primary/[0.08] p-3 pr-4 short:mb-3">
      <div className="relative w-14 shrink-0 rounded-2xl bg-card shadow-sm ring-2 ring-card">
        <GiftArt item={item} />
        <Icon name="closetGifts" className="absolute -bottom-1.5 -right-2 size-7 rotate-12 drop-shadow-sm" />
      </div>
      <p className="min-w-0 flex-1 break-words pl-1 text-[17px] font-black leading-tight tracking-tight narrow:text-[15px]">{item.name}</p>
      <FlyPriceChip amount={item.price} />
    </div>
    {searchable && <div className="sticky top-0 z-10 bg-card pb-2 pt-0.5">
      <label className="flex h-11 items-center gap-2 rounded-2xl bg-muted px-3.5 text-muted-foreground focus-within:ring-2 focus-within:ring-primary/50">
        <Search size={18} strokeWidth={2.5} aria-hidden />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} autoComplete="off" dir="auto"
          aria-label="Find a friend" placeholder="Find a friend…" className="min-w-0 flex-1 bg-transparent text-base font-semibold text-foreground outline-none placeholder:text-sm placeholder:text-muted-foreground" />
      </label>
    </div>}
    <div className={cn(searchable && 'min-h-[320px] short:min-h-[300px]')}>
      {!data && error ? <button type="button" className={cn(quiet, 'w-full')} onClick={() => void mutate()}>Retry loading friends</button>
        : !data ? <p role="status" className={hint}>Finding friends…</p>
        : !friends.length ? <p className={cn(hint, 'mx-auto max-w-64 text-balance py-3')}>Invite a friend with a link to unwrap this gift.</p>
        : !matches.length && <p role="status" className={cn(hint, 'py-3')}>No friends match that name.</p>}
      {matches.map(f => <button key={f.userId} type="button" onClick={() => choose(f)}
        className="group flex w-full touch-manipulation items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors hover:bg-primary/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary active:bg-primary/[0.12] short:py-2">
        <LeagueFrogFace indices={f.indices} />
        <span className="min-w-0 flex-1 text-[15.5px] font-bold leading-tight text-foreground">
          <bdi className="line-clamp-2 break-words">{f.name || f.frogName}</bdi>
        </span>
        {f.name && f.frogName && f.name !== f.frogName &&
          <bdi className="max-w-[36%] truncate text-[14px] font-bold text-muted-foreground">{f.frogName}</bdi>}
        <ChevronRight size={17} strokeWidth={2.5} aria-hidden className="-ml-1.5 shrink-0 text-muted-foreground/70 group-hover:text-primary" />
      </button>)}
    </div>
  </GiftPanel>;
}

export function StickerSheet({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  return <StickerPicker purpose={{ kind: 'send', userId: friend.userId, name: friend.name || friend.frogName }} onClose={onClose} />;
}

const friendButton = 'flex min-h-[62px] min-w-0 touch-manipulation items-center justify-center gap-2 rounded-[18px] px-2 text-[16px] font-black tracking-tight transition-[transform,box-shadow,background-color] duration-150 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 motion-reduce:transition-none narrow:gap-1 narrow:px-1 narrow:text-sm';

export function FriendActions({ friend }: { friend: Friend }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return <div className="grid w-full grid-cols-2 gap-3 pb-1">
    <button type="button" onClick={() => setOpen(true)}
      className={cn(friendButton, 'bg-[#e5f5d8] text-[#305e28] shadow-[inset_0_0_0_1.5px_#add393,0_3px_0_#94bf78] hover:bg-[#dcf4c6] active:shadow-[inset_0_0_0_1.5px_#add393,0_1px_0_#94bf78] dark:bg-[#c1e4a8]')}>
      <span className="-rotate-6"><PondSticker id="hug" size={54} /></span>Stickers
    </button>
    <button type="button" onClick={() => router.push('/shop?giftTo=' + encodeURIComponent(friend.userId))}
      className={cn(friendButton, 'bg-[#fff0c8] text-[#794315] shadow-[inset_0_0_0_1.5px_#f5cf77,0_3px_0_#e4b150] hover:bg-[#ffe6a6] active:shadow-[inset_0_0_0_1.5px_#f5cf77,0_1px_0_#e4b150] dark:bg-[#f6d695]')}>
      <Icon name="closetGifts" className="size-12 shrink-0 rotate-6 drop-shadow-[0_2px_1px_rgba(91,47,12,0.15)]" />Send gift
    </button>
    {open && <StickerSheet friend={friend} onClose={() => setOpen(false)} />}
  </div>;
}

export function SendGift({ friend, target, onClose, onDone }: {
  friend?: Friend; target: Target; onClose: () => void; onDone: () => void;
}) {
  const tz = timezone();
  const { data, error, mutate } = useSWR<GiftShop>(GIFT_API + '?shop=' + encodeURIComponent(tz), readGiftData);
  const openFlyShop = useUIStore((s) => s.openFlyShop);
  const [picked, pick] = useState<GiftItem>();
  const [query, setQuery] = useState('');
  const [recipient, choose] = useState<Friend | null | undefined>(friend);
  const [note, setNote] = useState<GiftNote>(GIFT_NOTES[0]);
  const [sticker, setSticker] = useState<Sticker>();
  const [choosingSticker, setChoosingSticker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [result, setResult] = useState<Result>();
  const order = useRef<{ to: string | null; id: string } | null>(null);
  const item = picked ?? data?.items.find(i => i.id === target?.id && i.kind === target.kind);
  const name = recipient?.name || recipient?.frogName;
  const short = (item?.price ?? 0) - (data?.balance ?? 0);
  const back = () => {
    setIssue('');
    choose(undefined);
  };
  async function send() {
    if (busy || !item || recipient === undefined) return;
    setBusy(true);
    setIssue('');
    try {
      const to = recipient?.userId ?? null;
      if (order.current?.to !== to) order.current = { to, id: newOrder() };
      const response = await giftAction<Result>({ action: 'send', requestId: order.current.id, to,
        itemId: item.id, kind: item.kind, price: item.price, note, stickerId: sticker?.id, timezone: tz });
      pick(item);
      setResult(response);
    } catch (e) {
      setIssue(e instanceof Error ? e.message : 'Try again.');
      void mutate();
    } finally { setBusy(false); }
  }
  if (result) return <GiftPanel title={name ? 'Gift sent!' : 'All wrapped up!'} onClose={onDone}
    footer={<>
      {result.friendCode && result.id && <ShareGift id={result.id} code={result.friendCode} />}
      <button type="button" className={name ? primary : cn(quiet, 'mt-2 w-full')} onClick={onDone}>Done</button>
    </>}>
    <GiftMoment item={item} wrapped note={note} attachedSticker={sticker} />
    <p className={cn(hint, 'mt-3 text-balance')}>{name ? `Waiting in ${name}’s pond` :
      'You can share or cancel unopened links in Your pond.'}</p>
  </GiftPanel>;
  if (error || !data || !item) return <GiftPanel title="Send a gift" onClose={onClose}>
    <p className={hint}>{error ? 'Could not load the shop.' : !data ? 'Checking the shelves…' : 'This item has left your shop.'}</p>
    {error && <button type="button" className={cn(quiet, 'w-full')} onClick={() => void mutate()}>Try again</button>}
  </GiftPanel>;
  if (recipient === undefined) return <FriendPicker item={item} query={query} setQuery={setQuery} choose={choose} onClose={onClose} />;
  if (choosingSticker) return <StickerPicker onClose={() => setChoosingSticker(false)}
    purpose={{ kind: 'attach', current: sticker, onPick: choice => {
      setSticker(choice);
      setIssue('');
      setChoosingSticker(false);
    } }} />;
  return <GiftPanel title={name ? 'For ' + name : 'A gift link'} onClose={onClose} back={friend ? undefined : back} busy={busy}
    footer={<>
      {issue && <p role="alert" className="mb-2 text-center text-sm font-semibold text-destructive">{issue}</p>}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm font-semibold text-muted-foreground">
        <span>Your balance</span>
        <span className="flex items-center gap-2 leading-none">
          <FlyAmount amount={data.balance} className="font-bold" />
          {short <= 0 && <>
            <ArrowRight size={15} aria-hidden="true" />
            <span className="sr-only">After purchase</span>
            <FlyAmount amount={data.balance - item.price} className="font-black text-foreground" />
          </>}
        </span>
      </div>
      {short > 0 ? (
        <TopUpButton amount={short} price={item.price} reward={name ? `to surprise ${name}` : 'to wrap this gift'} disabled={busy}
          onClick={() => openFlyShop(short, undefined, { name: item.name, price: item.price })} />
      ) : (
        <button type="button" className={cn(primary, 'min-h-[52px] gap-3 text-base')} disabled={busy} onClick={() => void send()}>
          {busy ? 'Wrapping…' : <>{name ? 'Buy & send' : 'Buy & create link'} <FlyPriceChip inset amount={item.price} /></>}
        </button>
      )}
    </>}>
    <GiftMoment item={item} compact />
    <div className="mt-4 space-y-3">
      <NoteChoices options={GIFT_NOTES} note={note} setNote={setNote} label="Pick a little note" busy={busy} />
      <div className="flex items-center rounded-2xl bg-[#fff4d7] text-[#694725] dark:bg-[#433522] dark:text-[#fff3ce]">
        <button type="button" onClick={() => setChoosingSticker(true)} disabled={busy}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-3 py-1 text-left focus-visible:ring-2 focus-visible:ring-primary">
          <PondSticker id={sticker?.id ?? 'mail'} size={48} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-black">{sticker?.name ?? 'Add a sticker'}</span>
            <span className="block text-xs font-semibold">{sticker ? 'Tap to change' : 'Optional · No extra flies'}</span>
          </span>
          {sticker ? <ChevronRight size={18} /> : <Plus size={21} strokeWidth={2.5} />}
        </button>
        {sticker && <button type="button" aria-label="Remove sticker" disabled={busy}
          onClick={() => { setSticker(undefined); setIssue(''); }}
          className="mr-1 grid size-11 shrink-0 place-items-center rounded-full hover:bg-black/5">
          <X size={18} />
        </button>}
      </div>
    </div>
    {!recipient && <p className={cn(hint, 'mt-4 text-balance')}>You pay now. The first person to open the gift gets it. Share the link privately.</p>}
  </GiftPanel>;
}
