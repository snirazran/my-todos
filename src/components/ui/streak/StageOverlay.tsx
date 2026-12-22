'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { SheetEnteredContext } from '@/lib/sheetEntered';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { STAGE_CLOSE } from './PromiseCard';

export function StageOverlay({
  open,
  label,
  onClose,
  closeLabel = 'Close',
  showClose = true,
  children,
}: {
  open: boolean;
  label: string;
  onClose: () => void;
  closeLabel?: string;
  showClose?: boolean;
  children: React.ReactNode;
}) {
  const [entered, setEntered] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useRegisterOpenSheet(open);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
      setEntered(false);
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setEntered(true);
          }}
          className="sheet-backdrop-in pointer-events-auto fixed inset-0 z-[1400] overflow-hidden"
        >
          <div className="absolute inset-0 bg-[#fdf1d8] dark:bg-[#1d2a1f] md:bg-black/60 md:dark:bg-black/60" />
          <div
            className="absolute inset-0 md:flex md:items-center md:justify-center md:p-6"
            onClick={onClose}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={label}
              onClick={(event) => event.stopPropagation()}
              className="relative mx-auto flex h-full w-full flex-col overflow-hidden md:h-[min(40rem,calc(100dvh-3rem))] md:w-[min(100%,54rem)] md:rounded-[32px] md:shadow-2xl"
            >
              <SheetEnteredContext.Provider value={entered}>
                {children}
              </SheetEnteredContext.Provider>
              {showClose && (
                <button
                  type="button"
                  aria-label={closeLabel}
                  onClick={onClose}
                  className={`absolute right-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 md:top-4 ${STAGE_CLOSE}`}
                >
                  <X className="h-5 w-5" strokeWidth={3} />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
