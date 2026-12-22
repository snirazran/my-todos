'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { usePathname } from 'next/navigation';
import { preload } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Heart, Sparkle } from 'lucide-react';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { mutateRoomState } from '@/hooks/useFurniture';
import { playBoxPop, playBoxShake, playCelebrate, playPop } from '@/lib/catchSounds';
import type { GiftItem, GiftNote, IncomingGift, Sticker, ThankYouNote } from '@/lib/friends/gifts';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { cn } from '@/lib/utils';
import { giftAction, GiftArt, GiftPanel, pinAction, primary, quiet } from './GiftKit';
import { Burst, POP, Sunburst } from './MailFx';
import { PondSticker } from './PondSticker';
import { StickerPicker } from './StickerPicker';
import { preloadSpots, StickerSpots } from './StickerSpots';
import { useStickerPlacing } from './useStickerPlacing';

type Present = { contents: GiftItem; from: string; note?: GiftNote; attachedSticker?: Sticker };

const pop = { type: 'spring', duration: .5, bounce: .2 } as const;
const LETTER_DELAY = .5;
function GiftLetter({ from, note, sticker, reduce, stickerRef }: {
  stickerRef: RefObject<HTMLSpanElement | null>; from: string; note?: GiftNote; sticker?: Sticker; reduce: boolean;
}) {
  return (
    <div aria-live="polite" aria-atomic="true" className="relative mx-auto mb-1 mt-3 flex min-h-[88px] w-full max-w-[340px] items-center gap-3 rounded-2xl bg-[#fff4d7] px-4 py-3 text-left text-[#604326] shadow-[0_3px_0_#edd49b] dark:bg-[#433522] dark:text-[#fff3ce] dark:shadow-[0_3px_0_#2c2118]">
      <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-16 -translate-x-1/2 -rotate-3 bg-[#ffc870]/75" />
      <div className="min-w-0 flex-1 break-words">
        {note && <motion.blockquote className="mb-1 text-balance text-[17px] font-black leading-tight tracking-tight"
          initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ ...pop, delay: LETTER_DELAY - .1 }}>“{note}”</motion.blockquote>}
        <motion.p layout={reduce ? false : 'position'} transition={pop} className="text-[15px] font-semibold">
          From <bdi className="font-black">{from}</bdi>
        </motion.p>
      </div>
      <motion.span ref={stickerRef} key={sticker?.id ?? note ?? 'mail'} className="shrink-0" initial={(!note && !sticker) || reduce ? false : { rotate: -30, scale: 1.9, opacity: 0 }}
        animate={{ rotate: 6, scale: 1, opacity: 1 }} transition={{ ...POP, delay: LETTER_DELAY }}>
        <PondSticker id={sticker?.id ?? (note ? 'hug' : 'mail')} size={sticker ? 74 : 60} />
      </motion.span>
    </div>
  );
}

export function FriendGiftReveal({ gift, onClose }: { gift: IncomingGift; onClose: () => void }) {
  const [reply, setReply] = useState<'initial' | 'choosing' | 'returned'>('initial');
  const [thanks, setThanks] = useState<{ sticker: Sticker; note: ThankYouNote }>();
  const spots = useRef<HTMLDivElement>(null);
  const letterSticker = useRef<HTMLSpanElement>(null);
  const here = usePathname() === '/friends' ? 'friends' : 'home';
  const { placed, busy: pinning, error, setError, toggle, open, leave } = useStickerPlacing({
    id: gift.id, hero: letterSticker, here, onClose,
    save: (place, on) => pinAction({ action: on ? 'pin' : 'unpin', id: gift.id, place }),
  });
  const reduce = !!useReducedMotion() || reply !== 'initial';
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [pending, setPending] = useState(false);
  const [present, setPresent] = useState<Present>();
  const [revealed, setRevealed] = useState(false);
  const requested = useRef(false);
  const opening = pending || (!!present && !revealed);
  const showRive = !reduce && (!present || ready);

  async function unwrap() {
    if (requested.current) return;
    requested.current = true;
    setError('');
    setPending(true);
    hapticImpact();
    playBoxShake();
    try {
      const result = await giftAction<Present>({ action: 'open', id: gift.id });
      if (result.attachedSticker) preloadSpots();
      setPresent(result);
      const item = result.contents;
      const art = item.kind === 'furniture' ? item.image : ITEM_ART[`${item.slot}:${item.riveIndex}`];
      if (art) preload(art, { as: 'image' });
      if (item.kind === 'furniture') void mutateRoomState();
    } catch (e) {
      requested.current = false;
      setError(e instanceof Error ? e.message : 'Could not open your gift. Please try again.');
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    if (!present || revealed) return;
    // Time the reveal from Rive's box_open state. A missing asset or event must
    // never leave an already delivered gift stuck in the wrapping.
    const delay = reduce ? 0 : !ready ? 450 : started ? 710 : 1500;
    const timer = window.setTimeout(() => {
      setRevealed(true);
      hapticSuccess();
      playCelebrate();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [present, ready, started, revealed, reduce]);

  const [sticking, setSticking] = useState(false);
  const attached = revealed && !!present?.attachedSticker;
  useEffect(() => {
    if (!attached) return;
    const timer = window.setTimeout(() => setSticking(true), reduce ? 0 : LETTER_DELAY * 1000 + 420);
    return () => window.clearTimeout(timer);
  }, [attached, reduce]);

  const lettered = revealed && !!(present?.note || present?.attachedSticker);
  useEffect(() => {
    if (!lettered || reduce) return;
    const timer = window.setTimeout(() => {
      playPop(2);
      hapticTick();
    }, LETTER_DELAY * 1000 + 130);
    return () => window.clearTimeout(timer);
  }, [lettered, reduce]);

  const reward = revealed ? present : undefined;
  if (reward && reply === 'choosing') {
    return <StickerPicker onClose={() => setReply('returned')}
      purpose={{ kind: 'thanks', giftId: gift.id, name: reward.from, onSent: (sticker, note) => {
        setThanks({ sticker, note });
        setReply('returned');
      } }} />;
  }
  return <GiftPanel title="A gift for you!" open={open} onClose={leave} busy={opening || pinning}
    footer={<>
      {error && <p role="alert" className="mb-3 text-center text-sm font-bold text-destructive">{error}</p>}
      {thanks ? <div className="flex items-center gap-3">
        <div role="status" className="flex min-w-0 flex-1 items-center gap-2 text-sm font-bold text-primary">
          <PondSticker id={thanks.sticker.id} size={44} />
          <span className="min-w-0">
            <span className="block font-black">Thanks sent!</span>
            <span className="block truncate text-xs text-muted-foreground">“{thanks.note}”</span>
          </span>
        </div>
        <button type="button" className={cn(primary, 'w-auto px-6')} disabled={pinning} onClick={leave}>Done</button>
      </div> : reward ? <div className="flex items-center gap-2">
        <button type="button" className={quiet} disabled={pinning} onClick={leave}>Done</button>
        <button type="button" className={cn(primary, 'min-w-0 flex-1 py-0')} disabled={pinning}
          onClick={() => { setError(''); setReply('choosing'); }}>
          <PondSticker id="hug" size={42} />Say thanks
        </button>
      </div> : <button type="button" className={cn(primary, 'min-h-[52px] text-base')} disabled={opening || pinning}
        onClick={unwrap}>
        {opening ? 'Unwrapping…' : error ? 'Try again' : 'Open gift'}
      </button>}
    </>}>
    <div className={cn('relative isolate mx-auto grid min-h-[232px] place-items-center transition-[min-height] duration-[360ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none',
      sticking ? 'min-h-[186px] short:min-h-[154px]' : 'short:min-h-[184px]')}>
      <motion.span aria-hidden initial={false} animate={{ opacity: reward ? 0 : 1 }} transition={{ duration: .18 }}
        className="absolute -z-10 size-44 rounded-full bg-primary/[.07]" />
      <Sparkle aria-hidden className="absolute left-[calc(50%-105px)] top-[27%] size-6 fill-amber-300 text-amber-400" />
      <Sparkle aria-hidden className="absolute right-[calc(50%-96px)] top-[16%] size-4 fill-amber-300 text-amber-400" />
      <Heart aria-hidden className="absolute right-[calc(50%-110px)] top-[56%] size-5 rotate-12 fill-[#f77a91] text-[#f77a91]" />
      <AnimatePresence>
        {!reward && <motion.button key="parcel" type="button" onClick={unwrap} disabled={opening} aria-label={'Unwrap gift from ' + gift.from}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 48, scale: .92 }} transition={{ duration: reduce ? 0 : .3 }}
          className="absolute inset-0 grid place-items-center rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
          {!ready || reduce ? <motion.span className="absolute" aria-hidden initial={false}
            animate={present && !reduce ? { rotate: [0, -8, 8, -5, 0], y: [0, -4, -10, -3, 0] } : { rotate: 0, y: 0 }}
            transition={{ duration: .45 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/gift1.webp" alt="" className="size-32 translate-y-3 object-contain" />
          </motion.span> : null}
          {showRive && <div className={cn('pointer-events-none absolute inset-x-0 -top-[40%] h-[134%]', !ready && 'opacity-0')}>
            <GiftRive color={0} ambient="jump" triggerOpen={!!present} onReady={() => setReady(true)} onOpenStart={() => { setStarted(true); playBoxPop(); }} />
          </div>}
        </motion.button>}
      </AnimatePresence>
      {reward && <>
        {!reduce && <><Sunburst /><Burst /></>}
        <div className="relative flex min-w-0 flex-col items-center gap-2 text-center" role="status">
          <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, y: 64, scale: .35, rotate: -18 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} transition={reduce ? { duration: .15 } : { ...POP, opacity: { duration: .08 } }}>
            <GiftArt item={reward.contents} big compact={!!reward.attachedSticker} />
          </motion.div>
          <motion.div className="max-w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: reduce ? 0 : .28, duration: .16 }}>
            <p className="break-words text-xl font-black leading-tight tracking-tight">{reward.contents.name}</p>
            <p className="mt-2 flex items-center justify-center gap-1 text-sm font-bold text-primary">
              <Check size={16} strokeWidth={3} aria-hidden />
              {reward.contents.kind === 'item' ? 'Added to your wardrobe' : 'Added to your furniture'}
            </p>
          </motion.div>
        </div>
      </>}
    </div>
    <GiftLetter from={reward?.from || gift.from} note={reward?.note} sticker={reward?.attachedSticker} reduce={reduce} stickerRef={letterSticker} />
    {sticking && reward?.attachedSticker && <motion.div initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
      ref={spots} onAnimationComplete={() => spots.current?.scrollIntoView({ block: 'end', behavior: reduce ? 'auto' : 'smooth' })}
      transition={{ duration: .36, ease: [.32, .72, 0, 1] }} className="-mx-5 overflow-hidden px-5">
      <div className="mx-auto max-w-[340px] pb-2 pt-4">
        <p className="mb-3 text-center text-[16px] font-black leading-tight">Tap where to stick your sticker</p>
        <StickerSpots sticker={reward.attachedSticker} source={letterSticker} placed={placed} busy={pinning} onToggle={place => void toggle(place)} />
      </div>
    </motion.div>}
  </GiftPanel>;
}
