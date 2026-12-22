'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useRegisterOpenSheet } from '@/lib/sheetStore';

export const STAGE_PRIMARY =
  'inline-flex h-14 w-full touch-manipulation items-center justify-center gap-2.5 rounded-2xl bg-[#a4dc5c] text-[17px] font-black text-[#1d3f18] shadow-[0_4px_0_#5f9a35] transition-transform active:translate-y-[3px] active:shadow-[0_1px_0_#5f9a35] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
export const STAGE_SECONDARY =
  'inline-flex h-12 w-full items-center justify-center rounded-2xl bg-white text-[15px] font-black text-[#1d3a17] shadow-[0_3px_0_0_rgba(10,40,24,.35)] transition-transform active:translate-y-0.5 active:shadow-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setSize({ width: node.clientWidth, height: node.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export function StageShell({ open, label, onClose, zIndex = 1400, busy = false, covered = false, children }: {
  open: boolean;
  label: string;
  onClose: () => void;
  zIndex?: number;
  busy?: boolean;
  covered?: boolean;
  children: ReactNode;
}) {
  useRegisterOpenSheet(open);
  const [mounted, setMounted] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const close = () => { if (!busy) onClose(); };
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const launcher = document.activeElement;
    return () => {
      if (launcher instanceof HTMLElement && launcher.isConnected) launcher.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || covered) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab' || !dialog.current?.contains(document.activeElement)) return;
      const controls = Array.from(dialog.current.querySelectorAll<HTMLElement>('button:enabled')).filter((control) => !control.closest('[inert]'));
      const first = controls[0], last = controls.at(-1);
      const onControl = controls.includes(document.activeElement as HTMLElement);
      if (event.shiftKey && (document.activeElement === first || !onControl)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, covered]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          onClick={close}
          style={{ zIndex }}
          className="fixed inset-0 bg-black/70"
        />
      )}
      {open && (
        <motion.div key="stage" style={{ zIndex: zIndex + 1 }} className="pointer-events-none fixed inset-0 flex md:items-center md:justify-center md:p-4">
          <motion.div
            ref={dialog}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            aria-busy={busy}
            inert={covered}
            variants={{
              hidden: { y: reduceMotion ? 0 : '100%', opacity: reduceMotion ? 0 : 1 },
              visible: { y: 0, opacity: 1 },
              exit: { y: reduceMotion ? 0 : '100%', opacity: reduceMotion ? 0 : 1 },
            }}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={{ type: 'tween', duration: reduceMotion ? 0.1 : 0.36, ease: [0.32, 0.72, 0, 1] }}
            className="pointer-events-auto relative h-full w-full overflow-hidden bg-[#2f7a6a] md:h-[min(54rem,calc(100dvh-2rem))] md:w-[29rem] md:rounded-[32px] md:shadow-2xl"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
