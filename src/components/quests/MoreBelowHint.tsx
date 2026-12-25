'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, Gift } from 'lucide-react';
import { hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { QUEST_CLAIM_STYLE } from '@/components/ui/QuestCards';

const TAB_BAR_HEIGHT = 76;
const WAITING = '[data-reward-waiting]';
const SECTION = '#achievements';

export function MoreBelowHint({ waiting, hidden }: { waiting: string; hidden: boolean }) {
  const reduceMotion = useReducedMotion();
  const [below, setBelow] = useState<HTMLElement[]>([]);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(true);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true, once: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>(`${WAITING}, ${SECTION}`));
    const hiddenBelow = new Set<HTMLElement>();
    const tabBar = window.matchMedia('(min-width: 768px)').matches ? 0 : TAB_BAR_HEIGHT;
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, intersectionRatio, boundingClientRect } of entries) {
        const needed = target.matches(WAITING) ? 0.6 : 0;
        const visible = isIntersecting && intersectionRatio >= needed;
        if (!visible && boundingClientRect.bottom > window.innerHeight - tabBar) hiddenBelow.add(target as HTMLElement);
        else hiddenBelow.delete(target as HTMLElement);
      }
      setBelow(targets.filter((target) => hiddenBelow.has(target)));
    }, { rootMargin: `0px 0px -${tabBar}px 0px`, threshold: [0, 0.6] });
    targets.forEach((target) => observer.observe(target));
    return () => {
      observer.disconnect();
      setBelow([]);
    };
  }, [waiting]);

  const rewards = below.filter((element) => element.matches(WAITING));
  const count = rewards.reduce((sum, element) => sum + Number(element.dataset.rewardWaiting), 0);
  const ready = count > 0;
  const target = ready ? rewards[0] : scrolled ? undefined : below[0];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+0.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center md:bottom-6">
      <AnimatePresence>
        {target && !hidden && (
          <motion.button
            type="button"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ type: 'tween', duration: 0.18, ease: 'easeOut' }}
            onClick={() => {
              hapticTick();
              target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: ready ? 'center' : 'start' });
            }}
            className={cn(
              'pointer-events-auto inline-flex h-11 touch-manipulation items-center gap-2 rounded-[14px] px-4 text-sm font-black focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:translate-y-0.5',
              ready
                ? QUEST_CLAIM_STYLE
                : 'bg-[#e2f5d6] text-[#285c32] shadow-[0_3px_0_#94bd80] hover:bg-[#d6efc6] active:shadow-none',
            )}
          >
            {ready && <Gift aria-hidden className="size-4" strokeWidth={2.75} />}
            {ready ? `${count} ${count === 1 ? 'reward' : 'rewards'} below` : 'Achievements'}
            <ArrowDown aria-hidden className="size-4 motion-safe:animate-bounce" strokeWidth={3} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
