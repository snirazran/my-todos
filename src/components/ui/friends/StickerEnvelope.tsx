import type { ReactNode, RefObject } from 'react';
import { motion } from 'framer-motion';
import type { Sticker } from '@/lib/friends/gifts';
import { cn } from '@/lib/utils';
import { Burst, Sunburst } from './MailFx';
import { PondSticker } from './PondSticker';

export type EnvelopeStage = 'sealed' | 'opening' | 'open';

export const OPENING_S = 0.66;
const HERO = 132;
const FLAP = 'M8 14Q12 6 22 6H156Q166 6 170 14L100 74Q89 83 78 74Z';
const PAPER = 'absolute inset-0 size-full overflow-visible';

function Layer({ sealed, className, children }: { sealed: boolean; className: string; children: ReactNode }) {
  return (
    <motion.div aria-hidden className={cn('absolute h-[122px] w-[178px]', className)}
      initial={{ y: 26, scale: 0.8, rotate: -5, opacity: 0 }}
      animate={sealed ? { y: 12, scale: 1, rotate: 0, opacity: 1 }
        : { y: [12, 20, 12, 12, 128], scaleX: [1, 1.07, 1, 1, 0.9], scaleY: [1, 0.9, 1, 1, 0.9], opacity: [1, 1, 1, 1, 0] }}
      transition={sealed ? { type: 'spring', duration: 0.6, bounce: 0.4 } : { duration: OPENING_S, times: [0, 0.14, 0.32, 0.6, 1], ease: 'easeInOut' }}>
      <motion.div className="absolute inset-0"
        animate={sealed ? { rotate: [0, -4, 4, -3, 2, 0], y: [0, -7, 0, -4, 0, 0] } : { rotate: 0, y: 0 }}
        transition={sealed ? { duration: 0.7, delay: 1.1, repeat: Infinity, repeatDelay: 2.2 } : { duration: 0.1 }}>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function StickerEnvelope({ sticker, stage, celebrate, heroRef, onOpen, label }: {
  sticker: Sticker; stage: EnvelopeStage; celebrate: boolean; heroRef: RefObject<HTMLSpanElement | null>;
  onOpen: () => void; label: string;
}) {
  const sealed = stage === 'sealed';
  const open = stage === 'open';
  return (
    <div className="relative isolate mx-auto grid h-[184px] w-full max-w-[340px] place-items-center short:h-[150px]">
      {open && <Sunburst />}
      {!open && <>
        <Layer sealed={sealed} className="z-0">
          <svg viewBox="0 0 178 122" className={PAPER}>
            <rect x="3" y="3" width="172" height="116" rx="16" fill="#e9b35c" stroke="#fff" strokeWidth="6" />
          </svg>
          {!sealed && <motion.svg viewBox="0 0 178 122" className={PAPER} style={{ transformOrigin: '50% 6%' }}
            initial={{ scaleY: 0 }} animate={{ scaleY: -0.86 }} transition={{ duration: 0.13, delay: 0.21, ease: 'easeOut' }}>
            <path d={FLAP} fill="#f3c671" stroke="#e9b35c" strokeWidth="3" strokeLinejoin="round" />
          </motion.svg>}
        </Layer>
        <Layer sealed={sealed} className="z-20">
          <svg viewBox="0 0 178 122" className={PAPER}>
            <path d="M6 22L74 74Q89 84 104 74L172 22V103Q172 116 159 116H19Q6 116 6 103Z" fill="#ffecbd" />
            <path d="M11 111L66 68M167 111L112 68" stroke="#f0cd84" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
          <motion.svg viewBox="0 0 178 122" className={PAPER} style={{ transformOrigin: '50% 6%' }}
            initial={false} animate={{ scaleY: sealed ? 1 : 0 }} transition={{ duration: 0.11, delay: 0.1, ease: 'easeIn' }}>
            <path d={FLAP} fill="#ffdf96" stroke="#f0c169" strokeWidth="3" strokeLinejoin="round" />
          </motion.svg>
          <motion.svg viewBox="0 0 48 48" className="absolute left-1/2 top-[56%] -ml-[23px] -mt-[23px] size-[46px] drop-shadow-[0_2px_1px_rgba(90,50,20,.25)]"
            initial={false} animate={sealed ? { scale: 1, opacity: 1 } : { scale: [1, 1.35, 0], opacity: [1, 1, 0], rotate: 24 }}
            transition={{ duration: 0.2 }}>
            <circle cx="24" cy="24" r="20" fill="#f16988" stroke="#fff" strokeWidth="4" />
            <path d="M24 34C18 30 13 26 14 20Q17 13 24 19Q31 13 34 20C35 26 30 30 24 34Z" fill="#fff" />
          </motion.svg>
        </Layer>
      </>}
      <motion.span ref={heroRef} role="img" aria-label={sealed ? undefined : sticker.name} aria-hidden={sealed}
        className="relative z-10 block " style={{ width: HERO, height: HERO }}
        initial={sealed ? { opacity: 0, scale: 0.4, y: 26 } : { opacity: 0, scale: 0.3, y: 30, rotate: -24 }}
        animate={sealed ? { opacity: 0, scale: 0.4, y: 26 }
          : stage === 'opening' ? { opacity: 1, scale: [0.4, 0.62, 1.1], y: [30, -34, -26], rotate: [0, -10, 9] }
            : { opacity: 1, scale: 1, y: 0, rotate: 0 }}
        transition={stage === 'opening' ? { duration: 0.36, delay: 0.28, ease: 'easeOut', opacity: { duration: 0.01, delay: 0.24 } } : { type: 'spring', duration: 0.62, bounce: 0.5 }}>
        <PondSticker id={sticker.id} size={HERO} />
      </motion.span>
      {open && celebrate && <Burst />}
      {sealed && <button type="button" aria-label={label} onClick={onOpen}
        className="absolute inset-0 z-30 touch-manipulation rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary" />}
    </div>
  );
}
