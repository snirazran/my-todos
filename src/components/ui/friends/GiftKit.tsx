'use client';

import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import useSWR, { mutate } from 'swr';
import { ArrowLeft, Check, House, Share2, Users } from 'lucide-react';
import { CloseButton } from '@/components/ui/CloseButton';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { ItemArt, TILE_TONE } from '@/components/ui/skins/ItemArt';
import { Icon } from '@/components/ui/Icon';
import { mutateInventoryCaches } from '@/hooks/useInventory';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import { shareLink } from '@/lib/share';
import { SITE_URL } from '@/lib/seo';
import { cn } from '@/lib/utils';
import type { GiftContents, GiftInbox, GiftNote, Sticker, StickerPlace, ThankYouNote } from '@/lib/friends/gifts';
import { PondSticker } from './PondSticker';

export const GIFT_API = '/api/friends/gifts';
export const newOrder = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  byte => byte.toString(16).padStart(2, '0')).join('');
export const primary = 'flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#447d3f] px-3 py-2 text-[15px] font-black text-white shadow-[0_3px_0_#294e24] transition-transform duration-150 motion-safe:active:translate-y-0.5 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';
export const quiet = 'min-h-11 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-muted disabled:opacity-50';
export const giftButton = 'flex h-[52px] min-w-0 touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#fff0c8] px-2 text-[16px] font-black text-[#794315] shadow-[inset_0_0_0_1.5px_#f5cf77,0_4px_0_#e4b150] transition-[transform,box-shadow,background-color] duration-150 hover:bg-[#ffe6a6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 active:translate-y-[3px] active:shadow-[inset_0_0_0_1.5px_#f5cf77,0_1px_0_#e4b150] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none dark:bg-[#f6d695] narrow:gap-1 narrow:text-[15px] short:h-12';
export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export async function readGiftData(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not reach the pond.');
  return res.json();
}

export function useGiftInbox(uid?: string) {
  return useSWR<GiftInbox>(uid ? GIFT_API + '?inbox=' + encodeURIComponent(uid) : null, readGiftData,
    { revalidateOnFocus: true, refreshInterval: 30000 });
}

export async function giftAction<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch(GIFT_API, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Try again in a moment.');
  if (body.action !== 'preview') {
    // A wrapped gift celebrates when its contents appear.
    if (body.action !== 'open' || data.contents?.kind === 'sticker') {
      hapticSuccess();
      playSuccess();
    }
    if (body.action === 'open' || body.action === 'pin' || body.action === 'unpin') void mutate('/api/user');
    if (body.action !== 'pin' && body.action !== 'unpin') mutateInventoryCaches();
    mutateFriendsCaches();
  }
  return data;
}

export async function pinAction(body: Record<string, unknown>) {
  const res = await fetch(GIFT_API, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Try again in a moment.');
  void mutate('/api/user');
  mutateFriendsCaches();
}

export function StickerPlaces({ name, home, friends, busy, onToggle }: {
  name: string; home: boolean; friends: boolean; busy: boolean; onToggle: (place: StickerPlace) => void;
}) {
  return <div role="group" aria-label={'Show ' + name + ' on'} className="grid grid-cols-2 gap-2">
    {(['home', 'friends'] as const).map(place => {
      const active = place === 'home' ? home : friends;
      const Symbol = place === 'home' ? House : Users;
      return <button key={place} type="button" disabled={busy} aria-pressed={active}
        onClick={() => onToggle(place)}
        className={cn('flex min-h-11 touch-manipulation items-center justify-center gap-1.5 rounded-xl border text-[13px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary active:brightness-95',
          active ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted')}>
        <Symbol size={16} strokeWidth={2.4} aria-hidden />
        {place === 'home' ? 'Home' : 'Friends'}
        {active && <Check size={15} strokeWidth={3.5} aria-hidden />}
      </button>;
    })}
  </div>;
}

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus({ preventScroll: true });
}

export function dialogKeys(event: KeyboardEvent<HTMLElement>, busy: boolean, onClose: () => void) {
  if (event.key === 'Escape') {
    event.stopPropagation();
    if (!busy) onClose();
  }
  if (event.key !== 'Tab') return;
  const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:enabled, input:enabled, a[href]');
  const first = controls[0], last = controls[controls.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && (event.target === first || event.target instanceof HTMLHeadingElement)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && event.target === last) {
    event.preventDefault();
    first.focus();
  }
}

export function GiftPanel({ title, children, onClose, back, busy, footer, open = true }: {
  open?: boolean; title: string; children: ReactNode; onClose: () => void; back?: () => void;
  busy?: boolean; footer?: ReactNode;
}) {
  useEffect(() => {
    const trigger = document.activeElement;
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <BaseSheet open={open} zIndex={1800} onOpenChange={next => { if (!next && !busy) onClose(); }}
      className="max-h-[min(94dvh,740px)] sm:max-w-[420px]" showClose={false}>
      {({ bindScroll }) => (
        <div role="dialog" aria-modal="true" aria-label={title}
          onKeyDown={event => dialogKeys(event, !!busy, onClose)}
          className="flex min-h-0 flex-col pb-[calc(env(safe-area-inset-bottom)+1.2rem)] sm:pb-6">
          <div className="relative mb-2 grid min-h-11 shrink-0 grid-cols-1 place-items-center px-14 sm:mb-0 sm:min-h-16">
            <h2 key={title} tabIndex={-1} ref={focusHeading}
              className="line-clamp-2 min-w-0 max-w-full break-words text-center text-xl font-black leading-tight tracking-tight outline-none narrow:text-lg">{title}</h2>
            {back && <button type="button" onClick={back} disabled={busy} aria-label="Back"
              className="absolute left-3 grid size-11 place-items-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"><ArrowLeft size={20} /></button>}
            <CloseButton ariaLabel="Close gift panel" className="top-1/2 size-11 -translate-y-1/2" onClick={() => { if (!busy) onClose(); }} />
          </div>
          <div key={title} ref={bindScroll} className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-1 pt-1">
            {children}
          </div>
          {footer && <div className="shrink-0 px-5 pt-4">{footer}</div>}
        </div>
      )}
    </BaseSheet>
  );
}

export function GiftArt({ item, big = false, compact = false }: { item: GiftContents; big?: boolean; compact?: boolean }) {
  if (item.kind === 'sticker') return <PondSticker id={item.id} size={big ? 126 : 52} />;
  return (
    <span className={cn('relative block aspect-square shrink-0 overflow-hidden rounded-2xl',
      TILE_TONE[item.rarity], big ? 'size-28 rounded-full' : 'w-full', compact && 'short:size-[72px] short:rounded-2xl')}>
      {item.kind === 'item' ? <ItemArt item={item} /> :
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="" src={item.image} className="size-full object-contain p-1.5" />}
    </span>
  );
}

export function GiftMoment({ item, note, attachedSticker, wrapped = false, compact = false }: {
  item?: GiftContents; note?: GiftNote | ThankYouNote; attachedSticker?: Sticker; wrapped?: boolean; compact?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={cn('flex flex-col items-center text-center', compact && 'short:flex-row short:justify-center short:gap-3 short:text-left')}>
      <motion.div key={wrapped ? 'wrapped' : item?.id} className={cn('relative grid place-items-center',
        compact && 'short:mb-0 short:size-[72px]',
        item && !wrapped && item.kind !== 'sticker' ? 'mb-2 h-32 w-44' : 'h-40 w-full')}
        initial={reduce ? false : { opacity: 0, y: 10, scale: .92, rotate: -6 }}
        animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', duration: .5, bounce: .2 }}>
        {wrapped || !item ? <Icon name="closetGifts" className="size-32 -rotate-6" /> : <GiftArt item={item} big compact={compact} />}
        {item && !wrapped && item.kind !== 'sticker' && <span aria-hidden className={cn('absolute inset-0', compact && 'short:hidden')}>
          <svg aria-hidden="true" viewBox="0 0 176 128" className="pointer-events-none absolute inset-0 size-full" fill="#f4b534">
            <path d="M25 28Q26 40 35 41Q26 42 25 54Q24 42 15 41Q24 40 25 28M148 26Q149 35 156 36Q149 37 148 46Q147 37 140 36Q147 35 148 26"/>
            <circle cx="39" cy="19" r="3" fill="#f890a4"/><circle cx="19" cy="83" r="3" fill="#8cc971"/>
          </svg>
          <Icon name="closetGifts" className="absolute bottom-1 right-3 size-11 rotate-12" />
        </span>}
      </motion.div>
      {item && <p className="text-balance text-lg font-black leading-tight">{item.name}</p>}
      {(note || attachedSticker) && <div className="mt-2 flex items-center justify-center gap-3 text-balance font-bold text-primary">
        {note && <p>“{note}”</p>}
        {attachedSticker && <span role="img" aria-label={attachedSticker.name}><PondSticker id={attachedSticker.id} size={58} /></span>}
      </div>}
    </div>
  );
}

export function ShareGift({ id, code }: { id: string; code: string }) {
  const [status, setStatus] = useState('');
  const url = `${SITE_URL}/?friend=${encodeURIComponent(code)}#gift=${id}`;
  return <>
    <button type="button" className={primary} onClick={async () => {
      const result = await shareLink({ url, title: 'A gift for you', text: 'I wrapped a little surprise for your frog on Frogress!' });
      setStatus(result === 'copied' ? 'Link copied!' : result === 'failed' ? url : '');
    }}><Share2 size={18} />Share gift link</button>
    {status && <p role="status" className="mt-3 select-text break-all text-center text-sm font-bold">{status}</p>}
  </>;
}
