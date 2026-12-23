'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { cn } from '@/lib/utils';
import { LeapWorld, type LeapMood } from '../world/LeapWorld';
import { useLeapDialog } from '../useLeapDialog';
import styles from './Moments.module.css';

const CONFETTI = ['#ffd25e', '#ff8db4', '#93df6e', '#7fdcff', '#ffffff'];
const EASE = [0.23, 1, 0.32, 1] as const;

export function burstConfetti() {
  [0, 1].forEach((x) => void confetti({
    particleCount: 44, angle: x ? 120 : 60, spread: 60, startVelocity: 48, ticks: 170,
    origin: { x, y: 0.74 }, colors: CONFETTI, zIndex: 1500, disableForReducedMotion: true,
  }));
}

export function useBeats(active: boolean, times: readonly number[]) {
  const reduce = useReducedMotion();
  const last = times.length;
  const [beat, setBeat] = useState(0);
  const key = times.join();
  useEffect(() => {
    if (!active) {
      setBeat(0);
      return;
    }
    if (reduce) {
      setBeat(last);
      return;
    }
    setBeat(0);
    const timers = key.split(',').map((time, i) =>
      window.setTimeout(() => setBeat((now) => Math.max(now, i + 1)), Number(time)));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [active, key, last, reduce]);
  return { beat, done: beat >= last, skip: () => setBeat(last) };
}

export function useOnBeat(reached: boolean, run: () => void) {
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (reached) runRef.current();
  }, [reached]);
}

export function useEachStep(step: number, run: (step: number) => void) {
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (step > 0) runRef.current(step);
  }, [step]);
}

export function MomentTitle({ id, title, body }: { id: string; title: ReactNode; body?: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <div className={styles.heading} aria-live="polite">
      <AnimatePresence initial={!reduce}>
        <motion.div key={id}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.24, delay: 0.12, ease: 'easeOut' } }}
          exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.12, ease: 'easeOut' } }}>
          <h2>{title}</h2>
          {body && <p>{body}</p>}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function MomentFooter({ show, children }: { show: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={styles.footer} inert={!show}
      initial={false}
      animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: reduce ? 0 : 26 }}
      transition={{ type: 'spring', duration: 0.55, bounce: 0.18 }}>
      {children}
    </motion.div>
  );
}

export function MomentButton({ children, onClick, disabled, quiet = false }: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={quiet ? styles.quietButton : styles.button}>
      {children}
    </button>
  );
}

export function LeapMoment({ open, onClose, label, mood, onSkip, children, className }: {
  open: boolean;
  onClose: () => void;
  label: string;
  mood: LeapMood;
  onSkip?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const dialog = useLeapDialog(open, onClose);
  const reduce = useReducedMotion();
  const { entered, markEntered } = useEntrance(open);
  if (typeof document === 'undefined') return null;
  const content = (
    <>
      <div className={styles.column} onClick={onSkip}>{children}</div>
      <button type="button" aria-label="Close" onClick={onClose} className={styles.close}>
        <X className="size-5" strokeWidth={3} />
      </button>
    </>
  );
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
          className={cn(styles.overlay, STAGE_BACKDROP)}
          onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.26, ease: EASE }}
          onAnimationComplete={markEntered}>
          <SheetEnteredContext.Provider value={entered}>
            <LeapWorld mood={mood} art="framed" className={cn(styles.moment, STAGE_WINDOW, className)}>{content}</LeapWorld>
          </SheetEnteredContext.Provider>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
