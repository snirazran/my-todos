'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '@/components/auth/AuthContext';
import { playCelebrate, playPop, playThwip, playTick } from '@/lib/catchSounds';
import type { IncomingGift, ReceivedSticker, Sticker, StickerPlace } from '@/lib/friends/gifts';
import type { FrogIndices } from '@/lib/friends/indices';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { pinAction, useGiftInbox } from './GiftKit';
import styles from './Moment.module.css';
import { FriendNote, MomentArt, MomentCopy, MomentFooter, momentLine, momentPrimary, momentQuiet, MomentStage, useMomentStage } from './MomentStage';
import { ENVELOPE_MS, StickerEnvelope, type EnvelopeStage } from './StickerEnvelope';
import { preloadSpots, StickerSpots } from './StickerSpots';
import { useStickerPlacing, type PlacedSpots, type StuckNodes } from './useStickerPlacing';
import { PondSticker } from './PondSticker';

const DELIVER_MS = 820;
const FLIGHT_MS = 640;

function placedCopy({ home, friends }: PlacedSpots) {
  if (home && friends) return { title: 'It’s in both places!', line: 'Look for it for the next 24 hours.' };
  return home ? { title: 'It’s on your Home!', line: 'Want it on Friends too? Tap it.' }
    : { title: 'It’s in your pond!', line: 'Want it on your Home too? Tap it.' };
}

export function StickerSteps({ id, sticker, from, indices, note, heading, auto = false, owned = false, after }: {
  id: string; sticker: Sticker; from: string; indices?: FrogIndices; note?: ReceivedSticker['note'];
  heading: string; auto?: boolean; owned?: boolean; after?: ReactNode;
}) {
  preloadSpots();
  const reduce = !!useReducedMotion();
  const { user } = useAuth();
  const { data: inbox } = useGiftInbox(user?.uid);
  const { cheer, close, setBusy: setStageBusy, setFrog } = useMomentStage();
  const [envelope, setEnvelope] = useState<EnvelopeStage>('sealed');
  const [step, setStep] = useState<'reveal' | 'place' | 'kept'>('reveal');
  const [keeping, setKeeping] = useState(false);
  const [settled, setSettled] = useState(false);
  const [hovered, setHovered] = useState<StickerPlace>();
  const received = useRef(owned);
  const hero = useRef<HTMLDivElement>(null);
  const flyFrom = useRef<DOMRect | null>(null);
  const stuck = useRef<StuckNodes>({});
  const spots = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const [pins] = useState(() => ({ home: inbox?.pin, friends: inbox?.friendsPin }));
  const { placed, busy, error, setError, toggle } = useStickerPlacing({
    id, stuck, here: usePathname() === '/friends' ? 'friends' : 'home',
    save: async (place, on) => {
      if (received.current) await pinAction({ action: on ? 'pin' : 'unpin', id, place });
      else await pinAction({ action: 'open', id, display: true, place });
      received.current = true;
    },
  });
  const anywhere = placed.home || placed.friends;

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const unseal = useCallback(() => {
    const reveal = () => {
      setEnvelope('out');
      hapticSuccess();
      playCelebrate();
      cheer('celebrate');
    };
    timers.current.forEach(window.clearTimeout);
    if (reduce) {
      reveal();
      return;
    }
    setEnvelope('opening');
    hapticTick();
    playTick();
    timers.current = [
      window.setTimeout(() => playThwip({ duration: 0.3, reach: 0.9 }), ENVELOPE_MS.swoosh),
      window.setTimeout(reveal, ENVELOPE_MS.out),
    ];
  }, [cheer, reduce]);

  useEffect(() => {
    const landing = window.setTimeout(() => hapticImpact(), reduce ? 0 : 390);
    const opening = auto ? window.setTimeout(unseal, reduce ? 0 : DELIVER_MS) : 0;
    timers.current = [landing, opening];
  }, [auto, reduce, unseal]);

  useEffect(() => {
    setFrog(step === 'place' ? 'away' : 'center');
  }, [step, setFrog]);

  useEffect(() => () => setFrog('center'), [setFrog]);

  useEffect(() => {
    if (!anywhere) {
      setSettled(false);
      return;
    }
    const timer = window.setTimeout(() => setSettled(true), reduce ? 0 : FLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [anywhere, reduce]);

  function choose(next: StickerPlace) {
    const source = placed.home ? stuck.current.home : placed.friends ? stuck.current.friends : hero.current;
    flyFrom.current = source?.getBoundingClientRect() ?? null;
    void toggle(next);
  }

  function spotAt(x: number, y: number) {
    return Array.from(spots.current?.querySelectorAll<HTMLElement>('[data-spot]') ?? []).find(node => {
      const box = node.getBoundingClientRect();
      return x > box.left && x < box.right && y > box.top && y < box.bottom;
    })?.dataset.spot as StickerPlace | undefined;
  }

  async function keep() {
    if (keeping || busy) return;
    setKeeping(true);
    setStageBusy(true);
    setError('');
    try {
      if (!received.current) await pinAction({ action: 'open', id, display: false });
      received.current = true;
      hapticTick();
      playPop(2);
      setStep('kept');
      cheer('love');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setKeeping(false);
      setStageBusy(false);
    }
  }

  const finish = after ?? <button type="button" className={momentPrimary} disabled={busy} onClick={close}>Done</button>;
  const later = (
    <button type="button" className={cn(momentQuiet, 'mt-auto')} disabled={keeping || busy} onClick={() => void keep()}>
      {keeping ? 'Saving…' : 'Keep it for later'}
    </button>
  );

  if (step === 'place') {
    const done = anywhere && settled ? placedCopy(placed) : undefined;
    return (
      <>
        <MomentCopy title={done?.title ?? 'Where should it go?'}>
          <p className={momentLine}>{done?.line ?? 'Drag your sticker, or tap a place.'}</p>
        </MomentCopy>
        <div className="absolute inset-x-0 bottom-[var(--foot)] top-[calc(var(--copy)-3cqh)] z-20 flex flex-col items-center justify-center">
          <motion.div initial={false} animate={{ height: done ? 0 : 'auto' }} transition={{ duration: reduce ? 0 : 0.34, ease: [0.32, 0.72, 0, 1] }} className="relative z-30">
            <motion.div layoutId={reduce ? undefined : 'moment-sticker'} transition={{ type: 'spring', duration: 0.55, bounce: 0.25 }}
              className="mb-[2.4cqh] size-[min(38cqw,17cqh,150px)]">
              <motion.div ref={hero} drag={!anywhere && !busy} dragSnapToOrigin dragElastic={1} dragMomentum={false} whileDrag={{ scale: 1.08, rotate: -6 }}
                onDragStart={() => { hapticTick(); playTick(); }}
                onDrag={event => {
                  const point = event as PointerEvent;
                  setHovered(spotAt(point.clientX, point.clientY));
                }}
                onDragEnd={event => {
                  const point = event as PointerEvent;
                  const next = spotAt(point.clientX, point.clientY);
                  setHovered(undefined);
                  if (next) choose(next);
                }}
                className={cn('size-full cursor-grab touch-none active:cursor-grabbing [&_svg]:size-full', anywhere && 'invisible')}>
                <PondSticker id={sticker.id} size={150} />
              </motion.div>
            </motion.div>
          </motion.div>
          <div ref={spots} className={styles.rise}>
            <StickerSpots sticker={sticker} from={flyFrom} stuck={stuck} placed={placed} pins={pins} hovered={hovered} busy={busy} onToggle={choose} />
          </div>
        </div>
        <MomentFooter error={error}>{done ? finish : anywhere ? null : later}</MomentFooter>
      </>
    );
  }

  const out = envelope === 'out';
  const kept = step === 'kept';
  return (
    <>
      <MomentCopy title={kept ? 'Saved for later' : out ? sticker.name : heading}>
        {kept ? <p className={momentLine}>It’s on your Friends page for 24 hours.</p> : out && <FriendNote from={from} indices={indices} note={note} />}
      </MomentCopy>
      <MomentArt>
        {kept ? (
          <div className="size-[calc(var(--u)*.7)] [&_svg]:size-full"><PondSticker id={sticker.id} size={220} /></div>
        ) : (
          <motion.div layoutId={reduce || !out ? undefined : 'moment-sticker'} className="grid place-items-center">
            <StickerEnvelope sticker={sticker} stage={envelope} reduce={reduce} onOpen={unseal} label={`Open the sticker from ${from}`} />
          </motion.div>
        )}
      </MomentArt>
      <MomentFooter error={error}>
        {kept ? finish : out ? <>
          <button type="button" className={cn(momentPrimary, styles.rise)} disabled={keeping} onClick={() => { hapticTick(); playTick(); setStep('place'); }}>Stick it</button>
          {later}
        </> : !auto && <button type="button" className={momentPrimary} disabled={envelope !== 'sealed'} onClick={unseal}>Open it</button>}
      </MomentFooter>
    </>
  );
}

export function StickerMoment({ gift, sticker, onClose }: { gift: IncomingGift; sticker: Sticker; onClose: () => void }) {
  return (
    <MomentStage label={'A sticker from ' + gift.from} onClose={onClose}>
      <StickerSteps id={gift.id} sticker={sticker} from={gift.from} indices={gift.fromIndices} note={gift.thankYouNote ?? gift.note}
        heading={`${gift.from} sent you a sticker`} />
    </MomentStage>
  );
}
