'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { hapticSelect } from '@/lib/haptics';

export function TalkBubble({
  text,
  label,
  onOpen,
}: {
  text: string;
  label: string;
  onOpen: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="pointer-events-none absolute left-1/2 top-0 z-[100] h-0 w-0">
      <div className="absolute bottom-0 left-1 w-max -translate-x-1/2">
        <motion.button
          type="button"
          aria-label={label}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.55, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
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
          <span className="relative flex w-[min(15.5rem,calc(100vw-2rem))] flex-col gap-2 rounded-[22px] bg-card px-3 pb-3 pt-2.5 group-focus-visible:ring-2 group-focus-visible:ring-primary">
            <span className="text-balance px-1 text-center text-[15px] font-semibold leading-[1.35] tracking-[-0.005em] text-foreground">
              {text}
            </span>
            <span className="flex w-full items-center justify-center gap-1 rounded-[14px] bg-[#447d3f] py-2 pl-4 pr-3 text-[15px] font-black tracking-tight text-white shadow-[0_3px_0_#2c511a]">
              Hear the story
              <motion.span
                aria-hidden
                animate={reduceMotion ? undefined : { x: [0, 4, 0] }}
                transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 0.9, ease: 'easeInOut' }}
                className="grid place-items-center"
              >
                <ChevronRight className="h-[18px] w-[18px]" strokeWidth={3} />
              </motion.span>
            </span>
          </span>
          <svg aria-hidden width="30" height="12" viewBox="0 0 30 12" className="-mt-px block fill-card">
            <path d="M0 0C7.4 0 10.9 2.5 12.9 9.1c.8 2.5 3.4 2.5 4.2 0C19.1 2.5 22.6 0 30 0Z" />
          </svg>
        </motion.button>
      </div>
    </div>
  );
}
