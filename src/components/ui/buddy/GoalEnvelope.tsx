import { motion, useReducedMotion } from 'framer-motion';
import { FLAP, PAPER, Seal } from '@/components/ui/friends/StickerEnvelope';
import styles from '@/components/ui/invite/Invite.module.css';
import { cn } from '@/lib/utils';

export type EnvelopeState = 'open' | 'sealed' | 'gone';

export const ENVELOPE_RATIO = 206 / 300;
const LAND_DELAY = '520ms';

export function GoalEnvelope({ layer, state, width }: { layer: 'back' | 'front'; state: EnvelopeState; width: number }) {
  const reduce = useReducedMotion();
  const open = state === 'open';
  const gone = state === 'gone';
  const height = width * ENVELOPE_RATIO;
  const delay = gone ? undefined : { animationDelay: LAND_DELAY };
  return (
    <>
      {layer === 'back' && (
        <span className={cn(gone ? styles.shadowOut : styles.shadow, 'absolute rounded-[50%] bg-[#173a12]/45 blur-[4px]')}
          style={{ ...delay, width: width * 0.96, height: height * 0.24, left: -width * 0.48, top: -height * 0.08 }} />
      )}
      <span className={cn(gone ? styles.takeoff : styles.box, 'absolute block')} style={{ ...delay, width, height, left: -width / 2, top: -height * 0.92 }}>
        {layer === 'back' ? (
          <>
            <svg viewBox="0 0 300 206" className={PAPER}>
              <rect x="3" y="3" width="294" height="200" rx="24" fill="#e2a64c" stroke="#fff" strokeWidth="6" />
            </svg>
            <motion.svg viewBox="0 0 300 206" className={PAPER} style={{ transformOrigin: '50% 4%' }}
              initial={false} animate={{ scaleY: open ? -0.9 : 0 }} transition={{ duration: reduce ? 0 : 0.12, ease: 'easeIn' }}>
              <path d={FLAP} fill="#f3c671" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
            </motion.svg>
          </>
        ) : (
          <>
            <svg viewBox="0 0 300 206" className={PAPER}>
              <path d="M6 30L132 122Q150 134 168 122L294 30V180Q294 200 274 200H26Q6 200 6 180Z" fill="#ffecbd" />
              <path d="M14 192L116 111M286 192L184 111" stroke="#efca7e" strokeWidth="4.5" strokeLinecap="round" />
            </svg>
            <motion.svg viewBox="0 0 300 206" className={PAPER} style={{ transformOrigin: '50% 4%' }}
              initial={false} animate={{ scaleY: open ? 0 : 1 }} transition={{ duration: reduce ? 0 : 0.15, delay: reduce ? 0 : 0.12, ease: 'easeOut' }}>
              <path d={FLAP} fill="#ffdc8d" stroke="#efbf63" strokeWidth="4" strokeLinejoin="round" />
            </motion.svg>
            <motion.svg viewBox="0 0 48 48" className="absolute left-[38.5%] top-[41%] w-[23%]"
              initial={false} animate={{ scale: open ? 0 : 1 }} transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.35, bounce: 0.5, delay: 0.24 }}>
              <Seal />
            </motion.svg>
          </>
        )}
      </span>
    </>
  );
}
