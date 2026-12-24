'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { hapticSelect } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export type AskOption = { label: string; onPick: () => void; quiet?: boolean };

export function FrogAsk({ text, hint, options, busy = false }: {
  text: string;
  hint?: string;
  options: AskOption[];
  busy?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="pointer-events-none absolute left-1/2 top-0 z-[100] h-0 w-0">
      <div className="absolute bottom-0 left-1 w-max -translate-x-1/2">
        <motion.div
          role="group"
          aria-label={text}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{
            opacity: { duration: 0.14, ease: 'easeOut' },
            default: { type: 'spring', duration: 0.5, bounce: 0.3 },
          }}
          style={{ transformOrigin: '50% 100%' }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          className="frog-bubble pointer-events-auto flex flex-col items-center"
        >
          <div className="flex w-[min(16.5rem,80vw)] flex-col items-center gap-2.5 rounded-[24px] bg-card px-3 pb-3.5 pt-3">
            <p aria-live="polite" className="whitespace-pre-line text-balance px-1 text-center text-[16px] font-black leading-[1.25] tracking-[-0.01em] text-foreground">
              {text}
            </p>
            <div className={cn('grid w-full gap-2', options.length > 1 && 'grid-cols-2')}>
              {options.map(({ label, onPick, quiet }) => (
                <button
                  key={label}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    hapticSelect();
                    onPick();
                  }}
                  className={cn(
                    'min-h-11 touch-manipulation rounded-2xl px-2 text-[14px] font-black leading-tight transition-[transform,box-shadow] active:translate-y-0.5 active:shadow-none focus-visible:outline-primary focus-visible:outline-offset-2 disabled:opacity-70 motion-reduce:transition-none',
                    quiet
                      ? 'bg-[#e6f4de] text-[#33652c] shadow-[0_3px_0_#bcd9ad] dark:bg-[#30492f] dark:text-[#c6efb0] dark:shadow-[0_3px_0_#1f331e]'
                      : 'bg-primary text-primary-foreground shadow-[0_3px_0_#2c511a]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {hint && <p className="text-balance text-center text-[12px] font-semibold leading-snug text-muted-foreground">{hint}</p>}
          </div>
          <svg aria-hidden width="30" height="12" viewBox="0 0 30 12" className="-mt-px block shrink-0 fill-card">
            <path d="M0 0C7.4 0 10.9 2.5 12.9 9.1c.8 2.5 3.4 2.5 4.2 0C19.1 2.5 22.6 0 30 0Z" />
          </svg>
        </motion.div>
      </div>
    </div>
  );
}
