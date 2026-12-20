'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { CampaignCanvasView } from './CampaignCanvasView';
import type { CampaignElement, CampaignPayload } from '@/lib/campaigns/types';
import type { RiveSignal } from './CampaignRiveArt';

/**
 * A campaign popup is a dialog, not a sheet: the artwork sits centred over a
 * darkened page, the same on a phone and on the web. Sheets read as "something
 * I opened"; this has to read as "something the app is telling me".
 */
export function CampaignModal({
  campaign,
  onActivate,
  onDismiss,
  onSignal,
}: {
  campaign: CampaignPayload;
  onActivate: (element: CampaignElement) => void;
  onDismiss: () => void;
  onSignal?: (signal: RiveSignal) => void;
}) {
  useRegisterOpenSheet(true);
  const dialog = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
      if (event.key !== 'Tab' || !dialog.current) return;
      const targets = Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"], a[href]'));
      const index = targets.indexOf(document.activeElement as HTMLElement);
      if (index === -1 || (event.shiftKey ? index === 0 : index === targets.length - 1)) {
        event.preventDefault();
        (event.shiftKey ? targets[targets.length - 1] : targets[0])?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="campaign-modal"
        className="fixed inset-0 z-[1750] flex items-center justify-center px-4 py-[max(env(safe-area-inset-top),1rem)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0 : 0.18 }}
      >
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onClick={onDismiss}
          aria-hidden
        />
        <motion.div
          ref={dialog}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={campaign.name}
          className="relative flex max-h-full w-full items-center justify-center outline-none"
          style={campaign.offer.layout && !campaign.offer.customArtwork ? undefined : {
            maxWidth: 'min(' + campaign.canvas.maxWidth + 'px, calc((100dvh - 2 * max(env(safe-area-inset-top), 1rem)) * ' + campaign.canvas.aspect + '))',
          }}
          initial={{ opacity: 0, scale: 0.92, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
        >
          <CampaignCanvasView
            campaign={campaign}
            onActivate={onActivate}
            onDismiss={onDismiss}
            onSignal={onSignal}
          />
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}
