'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/components/auth/AuthContext';
import { playCelebrate, playThwip, playTick } from '@/lib/catchSounds';
import type { ReceivedSticker, Sticker, StickerPlace } from '@/lib/friends/gifts';
import { hapticSuccess, hapticTick } from '@/lib/haptics';
import { useStickerPlacing } from './useStickerPlacing';
import { GiftPanel, pinAction, primary, quiet, useGiftInbox } from './GiftKit';
import { OPENING_S, StickerEnvelope, type EnvelopeStage } from './StickerEnvelope';
import { preloadSpots, StickerSpots } from './StickerSpots';

const REVEAL_CUE_MS = 460;

export function OpenSticker({ id, from, sticker, note, sealed = false, onClose }: {
  id: string; from: string; sticker: Sticker; note?: ReceivedSticker['note']; sealed?: boolean; onClose: () => void;
}) {
  preloadSpots();
  const reduce = !!useReducedMotion();
  const { user } = useAuth();
  const { data: inbox } = useGiftInbox(user?.uid);
  const [stage, setStage] = useState<EnvelopeStage>(sealed ? 'sealed' : 'open');
  const [kept, setKept] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const received = useRef(false);
  const hero = useRef<HTMLSpanElement>(null);
  const timers = useRef<number[]>([]);
  const place = usePathname() === '/friends' ? 'friends' : 'home';
  const spots = useStickerPlacing({
    id, hero, here: place, onClose,
    save: async (spot, on) => {
      if (received.current) return pinAction({ action: on ? 'pin' : 'unpin', id, place: spot });
      await pinAction({ action: 'open', id, display: true, place: spot });
      received.current = true;
    },
  });
  const { placed, busy, error, setError, toggle, open, leave } = spots;
  const anywhere = placed.home || placed.friends;
  const [pins] = useState(() => ({ home: inbox?.pin, friends: inbox?.friendsPin }));

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  function unseal() {
    if (stage !== 'sealed') return;
    hapticTick();
    playTick();
    const reveal = () => {
      hapticSuccess();
      playCelebrate();
    };
    if (reduce) {
      setStage('open');
      reveal();
      return;
    }
    setStage('opening');
    timers.current = [
      window.setTimeout(() => playThwip({ duration: 0.24, reach: 0.8 }), 110),
      window.setTimeout(reveal, REVEAL_CUE_MS),
      window.setTimeout(() => setStage('open'), OPENING_S * 1000),
    ];
  }

  async function keep() {
    if (keeping || busy) return;
    setKeeping(true);
    setError('');
    try {
      if (!received.current) await pinAction({ action: 'open', id, display: false });
      received.current = true;
      hapticTick();
      setKept(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setKeeping(false);
    }
  }

  const revealed = stage === 'open';
  return (
    <GiftPanel title={'A sticker from ' + from} open={open} onClose={leave} busy={busy || keeping}
      footer={
        <>
          {error && <p role="alert" className="mb-3 text-center text-sm font-semibold text-destructive">{error}</p>}
          {!revealed ? (
            <button key="open" type="button" className={primary + ' min-h-[51px]'} disabled={stage === 'opening'} onClick={unseal}>Open it</button>
          ) : anywhere || kept || received.current ? (
            <motion.button key="done" type="button" className={primary + ' min-h-[51px]'} onClick={leave}
              initial={reduce ? false : { scale: 0.94, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.4 }}>
              Done
            </motion.button>
          ) : (
            <button key="keep" type="button" className={quiet + ' min-h-[51px] w-full'} disabled={keeping || busy} onClick={() => void keep()}>
              {keeping ? 'Saving…' : 'Keep it for later'}
            </button>
          )}
        </>
      }>
      <StickerEnvelope sticker={sticker} stage={stage} celebrate={sealed} heroRef={hero} onOpen={unseal} label={`Open the sticker from ${from}`} />
      <AnimatePresence initial={false}>
        {revealed && (
          <motion.div key="details" initial={reduce || !sealed ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            transition={{ duration: 0.36, ease: [0.32, 0.72, 0, 1] }} className="-mx-3 overflow-hidden px-3">
            <div className="text-center">
              <p className="text-balance text-xl font-black leading-tight tracking-tight">{sticker.name}</p>
              {note && <p className="mt-1 text-balance text-[15px] font-bold text-primary">“{note}”</p>}
            </div>
            {kept ? (
              <p role="status" className="mx-auto mb-1 mt-4 max-w-[300px] text-balance rounded-2xl bg-primary/10 px-4 py-3.5 text-center text-[15px] font-bold leading-snug text-primary">
                Saved! Find it on your Friends page for the next 24 hours.
              </p>
            ) : (
              <div className="pb-2 pt-4">
                <p className="text-center text-[16px] font-black leading-tight">Tap where to stick it</p>
                <p className="mb-3.5 mt-0.5 text-center text-[13px] font-semibold text-muted-foreground">It sits beside your frog for 24 hours</p>
                <StickerSpots sticker={sticker} source={hero} placed={placed} pins={pins} busy={busy} onToggle={(spot: StickerPlace) => void toggle(spot)} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </GiftPanel>
  );
}
