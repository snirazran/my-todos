'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Clock3, Heart, Sparkle } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { STICKERS, STICKER_LIFETIME, type StickerPin } from '@/lib/friends/gifts';
import { GiftPanel, primary, quiet, useGiftInbox } from './GiftKit';
import { PondSticker } from './PondSticker';

function TimeLeft({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(0, expiresAt - now);
  const step = remaining <= 60000 ? 1000 : 60000;
  useEffect(() => {
    if (!remaining) return;
    const update = () => setNow(Date.now());
    const timer = window.setTimeout(update, remaining % step || step);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [now, remaining, step]);
  const minutes = Math.ceil(remaining / 60000);
  const label = remaining <= 60000 ? Math.ceil(remaining / 1000) + 's'
    : minutes < 60 ? minutes + 'm' : Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
  return <div className="mx-auto mt-5 max-w-[216px]">
    <p role="timer" className="flex items-center justify-center gap-1.5 text-sm font-bold tabular-nums text-primary">
      <Clock3 size={16} strokeWidth={2.5} aria-hidden />{label} left
    </p>
    <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-primary/10">
      <div className="h-full origin-left rounded-full bg-primary"
        style={{ transform: 'scaleX(' + Math.min(1, remaining / STICKER_LIFETIME) + ')' }} />
    </div>
  </div>;
}

export default function StickerPopup({ pin, onClose, onManage }: {
  pin: StickerPin; onClose: () => void; onManage?: () => void;
}) {
  const { user } = useAuth();
  const { data, error, mutate, isValidating } = useGiftInbox(user?.uid);
  // A sticker design may have been sent several times, with different notes.
  const received = data?.stickers.find(entry => entry.id === pin.id);
  const reduce = useReducedMotion();
  const name = STICKERS.find(item => item.id === pin.sticker)?.name ?? 'Your sticker';
  return <GiftPanel title={name} onClose={onClose} footer={
    <button type="button" className={primary} onClick={() => { onClose(); onManage?.(); }}>
      {onManage ? 'Manage stickers' : 'Done'}
    </button>
  }>
    <div className="relative mx-auto max-w-[340px] pb-1 text-center">
      <div aria-hidden className="relative z-10 mx-auto -mb-5 grid w-60 place-items-center">
        <Heart className="absolute left-5 top-7 size-5 -rotate-12 fill-rose-400 text-rose-400" />
        <Sparkle className="absolute right-4 top-10 size-6 fill-amber-300 text-amber-400" />
        <Sparkle className="absolute bottom-11 left-2 size-3.5 fill-amber-300 text-amber-400" />
        <Heart className="absolute bottom-10 right-8 size-3 rotate-12 fill-rose-300 text-rose-300" />
        <motion.div initial={reduce ? false : { y: 8, rotate: -10, scale: .82 }}
          animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ type: 'spring', duration: .46, bounce: .28, delay: .1 }}>
          <PondSticker id={pin.sticker} size={134} />
        </motion.div>
      </div>
      <div aria-live="polite" className="relative grid min-h-[110px] content-center gap-1.5 rounded-2xl bg-[#fff4d7] px-5 pb-5 pt-8 text-[#604326] shadow-[0_3px_0_#edd49b] dark:bg-[#433522] dark:text-[#fff3ce] dark:shadow-[0_3px_0_#2c2118]">
        <span aria-hidden className="absolute -left-1 top-1 h-4 w-14 -rotate-[23deg] bg-[#ffc870]/75" />
        <span aria-hidden className="absolute -right-1 top-1 h-4 w-14 rotate-[23deg] bg-[#ffc870]/75" />
        {received ? <>
          {received.note && <blockquote className="text-balance text-xl font-black leading-tight tracking-tight">“{received.note}”</blockquote>}
          <p className="break-words text-[15px] font-semibold">From <bdi className="font-black">{received.from}</bdi></p>
        </> : isValidating ? <p className="text-sm font-semibold">Opening your note…</p>
          : <button type="button" className={quiet} onClick={() => void mutate()}>
            {error ? 'Couldn’t load your note. Try again' : 'Refresh sticker details'}
          </button>}
      </div>
      <TimeLeft expiresAt={pin.expiresAt} />
    </div>
  </GiftPanel>;
}
