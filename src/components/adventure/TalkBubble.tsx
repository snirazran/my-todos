'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Pointer } from 'lucide-react';
import { hapticSelect } from '@/lib/haptics';

export function TalkBubble({
  text,
  label,
  onOpen,
  action,
  leaving = false,
}: {
  text: string;
  label: string;
  onOpen: () => void;
  action?: React.ReactNode;
  leaving?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="pointer-events-none absolute left-1/2 top-0 z-[100] h-0 w-0">
      <div className="absolute bottom-0 left-1 w-max -translate-x-1/2">
        <motion.button
          type="button"
          aria-description={label}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
          animate={leaving ? { opacity: 0, scale: reduceMotion ? 1 : 0.94, y: 0 } : { opacity: 1, scale: 1, y: 0 }}
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          transition={{
            opacity: { duration: 0.14, ease: 'easeOut' },
            default: { type: 'spring', stiffness: 520, damping: 26, mass: 0.8 },
          }}
          style={{ transformOrigin: '50% 100%' }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            hapticSelect();
            onOpen();
          }}
          className="frog-bubble group pointer-events-auto flex cursor-pointer flex-col items-center focus-visible:outline-none"
        >
          <span className="flex max-w-[min(13.5rem,70vw)] flex-col items-center gap-1 rounded-[18px] bg-card px-3.5 py-2 text-balance text-center text-sm font-bold leading-tight text-foreground group-focus-visible:ring-2 group-focus-visible:ring-primary">
            {text}
            <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4de] px-2.5 py-1 text-xs font-extrabold leading-none text-[#33652c] group-hover:underline dark:bg-[#30492f] dark:text-[#c6efb0]">
              {action ?? (
                <>
                  <Pointer aria-hidden className="h-3.5 w-3.5" strokeWidth={2.5} />
                  <span className="[@media(pointer:fine)]:hidden">Tap to chat</span>
                  <span className="hidden [@media(pointer:fine)]:inline">Click to chat</span>
                </>
              )}
            </span>
          </span>
          <svg aria-hidden width="22" height="9" viewBox="0 0 30 12" className="-mt-px block fill-card">
            <path d="M0 0C7.4 0 10.9 2.5 12.9 9.1c.8 2.5 3.4 2.5 4.2 0C19.1 2.5 22.6 0 30 0Z" />
          </svg>
        </motion.button>
      </div>
    </div>
  );
}
