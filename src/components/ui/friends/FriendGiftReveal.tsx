'use client';

import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { mutateRoomState } from '@/hooks/useFurniture';
import { playBoxPop, playBoxShake, playCelebrate, playThwip } from '@/lib/catchSounds';
import type { GiftItem, GiftNote, IncomingGift, Sticker, ThankYouNote } from '@/lib/friends/gifts';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { cn } from '@/lib/utils';
import { giftAction } from './GiftKit';
import { Burst, Glow } from './MailFx';
import styles from './Moment.module.css';
import { FriendNote, MomentArt, MomentCopy, MomentFooter, momentLine, momentPrimary, momentQuiet, MomentStage, useMomentStage } from './MomentStage';
import { PondSticker } from './PondSticker';
import { StickerPicker } from './StickerPicker';
import { preloadSpots } from './StickerSpots';
import { StickerSteps } from './StickerSteps';

type Present = { contents: GiftItem; from: string; note?: GiftNote; attachedSticker?: Sticker };
type Phase = 'wrapped' | 'opening' | 'rising' | 'out';

const LID_OFF_MS = 640;
const RISE_MS = 380;

export function FriendGiftReveal({ gift, onClose }: { gift: IncomingGift; onClose: () => void }) {
  return (
    <MomentStage label={'A gift from ' + gift.from} onClose={onClose}>
      <GiftSteps gift={gift} />
    </MomentStage>
  );
}

function GiftSteps({ gift }: { gift: IncomingGift }) {
  const reduce = !!useReducedMotion();
  const { cheer, close, setBusy } = useMomentStage();
  const [phase, setPhase] = useState<Phase>('wrapped');
  const [step, setStep] = useState<'gift' | 'sticker'>('gift');
  const [choosing, setChoosing] = useState(false);
  const [thanks, setThanks] = useState<{ sticker: Sticker; note: ThankYouNote }>();
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [present, setPresent] = useState<Present>();
  const [error, setError] = useState('');
  const requested = useRef(false);
  const opening = phase === 'opening' || phase === 'rising';

  useEffect(() => { setBusy(opening); }, [opening, setBusy]);

  async function unwrap() {
    if (requested.current) return;
    requested.current = true;
    setError('');
    setPhase('opening');
    hapticImpact();
    playBoxShake();
    try {
      const result = await giftAction<Present>({ action: 'open', id: gift.id });
      if (result.attachedSticker) preloadSpots();
      const item = result.contents;
      const art = item.kind === 'furniture' ? item.image : ITEM_ART[`${item.slot}:${item.riveIndex}`];
      if (art) preload(art, { as: 'image' });
      if (item.kind === 'furniture') void mutateRoomState();
      setPresent(result);
    } catch (e) {
      requested.current = false;
      setPhase('wrapped');
      setError(e instanceof Error ? e.message : 'Could not open your gift. Please try again.');
    }
  }

  useEffect(() => {
    if (!present || phase !== 'opening') return;
    // Time the reveal from Rive's box_open state. A missing asset or event must
    // never leave an already delivered gift stuck in the wrapping.
    const delay = reduce ? 0 : !ready ? 450 : started ? LID_OFF_MS : 1500;
    const timer = window.setTimeout(() => {
      if (!reduce) playThwip({ duration: 0.3, reach: 0.9 });
      setPhase(reduce ? 'out' : 'rising');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [present, phase, ready, started, reduce]);

  useEffect(() => {
    if (phase !== 'rising') return;
    const timer = window.setTimeout(() => setPhase('out'), RISE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'out') return;
    hapticSuccess();
    playCelebrate();
    cheer('celebrate');
  }, [phase, cheer]);

  const sayThanks = thanks ? (
    <button type="button" className={momentPrimary} onClick={close}>Done</button>
  ) : <>
    <button type="button" className={momentPrimary} onClick={() => { setError(''); setChoosing(true); }}>Say thanks</button>
    <button type="button" className={momentQuiet} onClick={close}>Done</button>
  </>;

  const picker = choosing && present && (
    <StickerPicker onClose={() => setChoosing(false)}
      purpose={{ kind: 'thanks', giftId: gift.id, name: present.from, onSent: (sticker, note) => {
        setThanks({ sticker, note });
        setChoosing(false);
        cheer('love');
      } }} />
  );

  if (thanks) {
    return (
      <>
        <MomentCopy title="Thanks sent!"><p className={momentLine}>“{thanks.note}”</p></MomentCopy>
        <MomentArt>
          <Glow />
          <div className={cn(styles.pop, 'size-[calc(var(--u)*.7)] [&_svg]:size-full')}><PondSticker id={thanks.sticker.id} size={220} /></div>
        </MomentArt>
        <MomentFooter>{sayThanks}</MomentFooter>
      </>
    );
  }

  if (step === 'sticker' && present?.attachedSticker) {
    return (
      <>
        <StickerSteps auto owned id={gift.id} sticker={present.attachedSticker} from={present.from} indices={gift.fromIndices}
          heading="And a sticker, too!" after={sayThanks} />
        {picker}
      </>
    );
  }

  const out = phase === 'out';
  const item = present?.contents;
  const showItem = !!item && (phase === 'rising' || out);
  return (
    <>
      <MomentCopy title={out && item ? item.name : `${gift.from} sent you a gift`}>
        {out && item && <>
          <p className={cn(momentLine, 'text-[#cdf49a]')}>
            <Check size={17} strokeWidth={4} aria-hidden />{item.kind === 'item' ? 'Added to your wardrobe' : 'Added to your furniture'}
          </p>
          {present.note && <FriendNote from={present.from} indices={gift.fromIndices} note={present.note} />}
        </>}
      </MomentCopy>
      <MomentArt>
        {out && <Glow />}
        <div className={cn(styles.deliver, 'relative grid size-[var(--u)] place-items-center')}>
          <motion.div aria-hidden className="absolute inset-0" initial={false}
            animate={out ? { y: '70%', scale: 0.8, opacity: 0 } : { y: '0%', scale: 1, opacity: 1 }} transition={{ duration: reduce ? 0 : 0.3, ease: [0.5, 0, 0.9, 0.5] }}>
            {(!ready || reduce) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/gift1.webp" alt="" className="absolute left-[14%] top-[2%] w-[72%] object-contain" />
            )}
            {!reduce && <div className={cn('pointer-events-none absolute -top-[56%] left-1/2 h-[164%] w-[122%] -translate-x-1/2', !ready && 'opacity-0')}>
              <GiftRive color={0} ambient="jump" eager triggerOpen={!!present} onReady={() => setReady(true)}
                onOpenStart={() => { setStarted(true); playBoxPop(); }} />
            </div>}
          </motion.div>
          {showItem && (
            <div className="absolute -inset-x-[20%] -top-[60%] bottom-0" style={out ? undefined : { clipPath: 'polygon(0 0, 100% 0, 100% 60%, 50% 65%, 0 60%)' }}>
              <motion.div role="img" aria-label={item.name} className="absolute bottom-[4%] left-1/2 -ml-[calc(var(--u)*.46)] size-[calc(var(--u)*.92)]"
                initial={reduce ? false : { y: '22%', scale: 0.42, rotate: -8 }}
                animate={out ? { y: '0%', scale: 1, rotate: 0 } : { y: '-42%', scale: 0.62, rotate: 6 }}
                transition={reduce ? { duration: 0 } : out ? { type: 'spring', duration: 0.7, bounce: 0.46 } : { duration: RISE_MS / 1000, ease: [0.2, 0.8, 0.3, 1] }}>
                <div className={cn('relative size-full drop-shadow-[0_10px_10px_rgba(3,28,26,.35)]', out && styles.float)}>
                  {item.kind === 'item' ? <ItemArt item={item} /> :
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" src={item.image} className="size-full object-contain" />}
                </div>
              </motion.div>
            </div>
          )}
          {out && <Burst />}
        </div>
        {!showItem && <button type="button" onClick={unwrap} disabled={opening} aria-label={'Unwrap gift from ' + gift.from}
          className="absolute inset-0 z-40 cursor-pointer touch-manipulation outline-none" />}
      </MomentArt>
      <MomentFooter error={error}>
        {out ? <div className={styles.rise}>
          {present?.attachedSticker
            ? <button type="button" className={momentPrimary} onClick={() => { hapticTick(); setStep('sticker'); }}>Next: your sticker</button>
            : sayThanks}
        </div> : <button type="button" className={momentPrimary} disabled={opening} onClick={unwrap}>
          {opening ? 'Unwrapping…' : error ? 'Try again' : 'Open gift'}
        </button>}
      </MomentFooter>
      {picker}
    </>
  );
}
