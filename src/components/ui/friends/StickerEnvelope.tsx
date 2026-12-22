import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { Sticker } from '@/lib/friends/gifts';
import { cn } from '@/lib/utils';
import { Burst, Glow } from './MailFx';
import styles from './Moment.module.css';
import { PondSticker } from './PondSticker';

export type EnvelopeStage = 'sealed' | 'opening' | 'out';

export const ENVELOPE_MS = { swoosh: 380, out: 880 };

export const FLAP = 'M9 13Q13 6 23 6H277Q287 6 291 13L166 112Q150 124 134 112Z';
export const PAPER = 'absolute inset-0 size-full overflow-visible';

export function Seal() {
  return <>
    <circle cx="24" cy="24" r="20" fill="#f16988" stroke="#fff" strokeWidth="4" />
    <path d="M24 34C18 30 13 26 14 20Q17 13 24 19Q31 13 34 20C35 26 30 30 24 34Z" fill="#fff" />
  </>;
}

export function MiniEnvelope({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 36" aria-hidden className={className}>
      <rect x="1.5" y="1.5" width="45" height="33" rx="7" fill="#ffecbd" stroke="#fff" strokeWidth="3" />
      <path d="M4 5Q5 3 8 3H40Q43 3 44 5L27 19Q24 21 21 19Z" fill="#ffd27a" />
      <circle cx="24" cy="20" r="7.5" fill="#f16988" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

function Part({ stage, className, children }: { stage: EnvelopeStage; className: string; children: ReactNode }) {
  return (
    <motion.div aria-hidden className={cn('absolute left-0 top-0 size-full', className)}
      initial={false}
      animate={stage === 'sealed' ? { y: '0%', scaleX: 1, scaleY: 1 }
        : stage === 'opening' ? { y: ['0%', '5%', '-3%', '0%', '6%', '3%'], scaleX: [1, 1.05, 0.98, 1, 1.02, 1], scaleY: [1, 0.9, 1.04, 1, 0.96, 1] }
          : { y: '380%', scaleX: 0.9, scaleY: 0.9 }}
      transition={stage === 'out' ? { duration: 0.5, ease: [0.5, 0, 0.9, 0.5] } : { duration: 0.86, times: [0, 0.14, 0.28, 0.42, 0.62, 1], ease: 'easeInOut' }}>
      {children}
    </motion.div>
  );
}

export function StickerEnvelope({ sticker, stage, onOpen, label, reduce }: {
  sticker: Sticker; stage: EnvelopeStage; onOpen: () => void; label: string; reduce: boolean;
}) {
  const sealed = stage === 'sealed';
  const out = stage === 'out';
  return (
    <>
      {out && <Glow />}
      <div className={cn(styles.deliver, 'relative isolate aspect-[300/206] w-[var(--u)]')}>
        <div className={cn('absolute inset-0', sealed && styles.swing)}>
          {!(out && reduce) && <Part stage={stage} className="z-0">
            <svg viewBox="0 0 300 206" className={PAPER}>
              <rect x="3" y="3" width="294" height="200" rx="24" fill="#e2a64c" stroke="#fff" strokeWidth="6" />
            </svg>
            <motion.svg viewBox="0 0 300 206" className={PAPER} style={{ transformOrigin: '50% 4%' }}
              initial={false} animate={{ scaleY: sealed ? 0 : -0.9 }} transition={{ duration: 0.16, delay: 0.27, ease: 'easeOut' }}>
              <path d={FLAP} fill="#f3c671" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
            </motion.svg>
          </Part>}
          <div className={cn('absolute inset-0 grid place-items-center', out ? 'z-40' : 'z-10')}>
            <motion.div role="img" aria-label={out ? sticker.name : undefined} aria-hidden={!out}
              className="relative size-[calc(var(--u)*.84)] shrink-0 [&_svg]:size-full"
              initial={false}
              animate={sealed ? { y: '3%', scale: 0.54, rotate: 0 }
                : out ? { y: '0%', scale: 1, rotate: 0 }
                  : { y: ['3%', '3%', '6%', '-76%'], scale: [0.54, 0.54, 0.54, 0.72], rotate: [0, 0, 0, -8] }}
              transition={reduce ? { duration: 0 } : out ? { type: 'spring', duration: 0.7, bounce: 0.48 }
                : { duration: 0.86, times: [0, 0.42, 0.55, 1], ease: ['linear', 'easeOut', [0.2, 0.8, 0.3, 1]] }}>
              <div className={cn('size-full', out && styles.float, sealed && 'invisible')}><PondSticker id={sticker.id} size={280} /></div>
            </motion.div>
          </div>
          {!(out && reduce) && <Part stage={stage} className="z-20">
            <svg viewBox="0 0 300 206" className={PAPER}>
              <path d="M6 30L132 122Q150 134 168 122L294 30V180Q294 200 274 200H26Q6 200 6 180Z" fill="#ffecbd" />
              <path d="M14 192L116 111M286 192L184 111" stroke="#efca7e" strokeWidth="4.5" strokeLinecap="round" />
            </svg>
            <motion.svg viewBox="0 0 300 206" className={PAPER} style={{ transformOrigin: '50% 4%' }}
              initial={false} animate={{ scaleY: sealed ? 1 : 0 }} transition={{ duration: 0.13, delay: 0.14, ease: 'easeIn' }}>
              <path d={FLAP} fill="#ffdc8d" stroke="#efbf63" strokeWidth="4" strokeLinejoin="round" />
            </motion.svg>
            <motion.svg viewBox="0 0 48 48" className="absolute left-[38.5%] top-[41%] w-[23%] drop-shadow-[0_3px_1px_rgba(90,50,20,.25)]"
              initial={false} animate={sealed ? { scale: 1, rotate: 0 } : { scale: [1, 1.35, 0], rotate: [0, -10, 40] }} transition={{ duration: 0.24 }}>
              <Seal />
            </motion.svg>
          </Part>}
        </div>
        {out && <Burst />}
      </div>
      {sealed && <button type="button" aria-label={label} onClick={onOpen}
        className="absolute inset-0 z-50 cursor-pointer touch-manipulation outline-none" />}
    </>
  );
}
