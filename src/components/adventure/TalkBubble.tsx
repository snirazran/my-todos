'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TrainFront } from 'lucide-react';
import { TICKETS_PER_GIFT } from '@/lib/adventure/adventure';
import { FlyIcon } from '@/components/ui/FlyAmount';
import { hapticSelect } from '@/lib/haptics';
import { cn } from '@/lib/utils';

const SPARKLE = 'M12 0c1.2 7.4 4.6 10.8 12 12-7.4 1.2-10.8 4.6-12 12-1.2-7.4-4.6-10.8-12-12C7.4 10.8 10.8 7.4 12 0Z';

function Sparkle({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn('talk-sparkle absolute', className)}>
      <path d={SPARKLE} />
    </svg>
  );
}

export function TalkBubble({
  text,
  label,
  tickets,
  flies,
  onOpen,
}: {
  text: string;
  tickets: number;
  flies: number;
  label: string;
  onOpen: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const giftNext = tickets + 1 >= TICKETS_PER_GIFT;
  return (
    <div className="pointer-events-none absolute left-1/2 top-0 z-[100] h-0 w-0">
      <div className="absolute bottom-0 left-1 w-max -translate-x-1/2">
        <motion.button
          type="button"
          aria-description={label}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
          transition={{
            opacity: { duration: 0.14, ease: 'easeOut' },
            default: { type: 'spring', duration: 0.5, bounce: 0.3 },
          }}
          style={{ transformOrigin: '50% 100%' }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            hapticSelect();
            onOpen();
          }}
          className="group pointer-events-auto block cursor-pointer focus-visible:outline-none"
        >
          <span className="talk-bubble relative flex flex-col items-center pb-[11px]">
            <span aria-hidden className="frog-bubble absolute inset-0 flex flex-col items-center">
              <span className="w-full flex-1 rounded-[24px] bg-card group-focus-visible:ring-2 group-focus-visible:ring-primary" />
              <svg width="30" height="12" viewBox="0 0 30 12" className="-mt-px block shrink-0 fill-card">
                <path d="M0 0C7.4 0 10.9 2.5 12.9 9.1c.8 2.5 3.4 2.5 4.2 0C19.1 2.5 22.6 0 30 0Z" />
              </svg>
            </span>
            <Sparkle className="-right-2 -top-2.5 h-6 w-6" />
            <Sparkle className="-left-2 top-5 h-4 w-4 [animation-delay:-1.3s]" />
            <span className="relative flex max-w-[min(13.75rem,72vw)] flex-col items-center gap-2.5 px-3 pb-3.5 pt-3">
              <span className="text-balance px-1.5 text-center text-[17px] font-black leading-[1.2] tracking-[-0.01em] text-foreground">
                {text}
              </span>
              <motion.span
                initial={reduceMotion ? false : { opacity: 0, y: 8, rotate: -4 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ delay: 0.12, type: 'spring', duration: 0.5, bounce: 0.3 }}
                className="talk-ticket block"
              >
                <span className="talk-ticket-sheet relative flex h-10 items-center overflow-hidden">
                  <TrainFront aria-hidden className="ml-4 mr-2.5 h-[18px] w-[18px]" strokeWidth={2.6} />
                  <span aria-hidden className="h-6 border-l-2 border-dashed border-[color:var(--ticket-rule)]" />
                  <span className="whitespace-nowrap pl-2.5 pr-[18px] text-[15px] font-black leading-none">
                    {giftNext ? 'Get my gift' : 'Hear the story'}
                  </span>
                  <span aria-hidden className="talk-ticket-shine absolute inset-y-0 left-0 w-1/4" />
                </span>
              </motion.span>
              <span className="flex items-center gap-2.5 text-[13px] font-black leading-none text-foreground/80">
                {flies > 0 && (
                  <span className="flex items-center gap-0.5">
                    <FlyIcon textPx={14} />+{flies}
                  </span>
                )}
                <span className="flex items-center gap-[3px]" role="img" aria-label={`${tickets} of ${TICKETS_PER_GIFT} tickets`}>
                  {Array.from({ length: TICKETS_PER_GIFT }, (_, i) => (
                    <span key={i} className={cn('h-3 w-2 rounded-[3px]', i < tickets ? 'bg-[#f8b73c]' : 'bg-foreground/15')} />
                  ))}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/gift1.webp" alt="" className="ml-0.5 h-[18px] w-[18px] object-contain" />
                </span>
              </span>
            </span>
          </span>
        </motion.button>
      </div>
    </div>
  );
}
