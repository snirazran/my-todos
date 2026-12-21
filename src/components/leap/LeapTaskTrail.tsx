'use client';

import { motion, useReducedMotion } from 'framer-motion';
import type { LeapView } from '@/lib/leap/types';
import { leagueProgress, nextLeagueName } from './leapCopy';
import { LilyInk } from '@/components/ui/TaskAdornments';
import { Check } from 'lucide-react';

export function LeapTaskTrail({ score, target, reached }: {
  score: number;
  target: number;
  reached: boolean;
}) {
  const reduce = useReducedMotion();
  const fraction = reached ? 1 : Math.min(1, score / Math.max(target, 1));
  const travel = { duration: reduce ? 0 : 0.25, ease: 'linear' as const };

  return (
    <div className="relative mb-3 mx-4 mt-4 h-3 rounded-full bg-[#072f33]/80 ring-1 ring-white/30"
      role="progressbar" aria-label="Weekly task goal" aria-valuemin={0}
      aria-valuemax={target} aria-valuenow={Math.min(score, target)}
      aria-valuetext={`${score} of ${target} tasks completed`}>
      <motion.div className="absolute inset-0 origin-left rounded-full bg-[#ffcf4c] shadow-[inset_0_-3px_0_#df9329]"
        initial={false} animate={{ scaleX: fraction }} transition={travel} />
      <motion.div aria-hidden className="absolute inset-0 mr-8" initial={false} animate={{ x: `${fraction * 100}%` }} transition={travel}>
        <motion.img src="/icons/Home.svg" alt="" className="absolute -left-5 -top-3.5 size-10 drop-shadow-md"
          initial={false} animate={{ x: reached ? 32 : 0, y: reduce ? 0 : [0, -10, 0] }}
          transition={{ duration: reduce ? 0 : 0.25, ease: 'easeInOut' }} />
      </motion.div>
      {!reached && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src="/gift1.webp" alt="" className="absolute -right-4 -top-3 size-8 object-contain drop-shadow-md" />
      )}
    </div>
  );
}

export function LeagueWeeks({ view, pond = false }: { view: LeapView; pond?: boolean }) {
  const next = nextLeagueName(view);
  const { earned, required } = leagueProgress(view);
  if (!next || !required) return null;
  return (
    <div className={`mt-5 flex items-center justify-center gap-2 text-balance text-center text-[13px] font-semibold tabular-nums ${pond ? 'text-[#ccf3de]' : 'text-primary'}`}>
      {pond && <LilyInk index={view.league + 1} ink={20} />}
      {required <= 6 && (!pond || required > 1) && (
        <span className="flex shrink-0 gap-1" aria-hidden>
          {Array.from({ length: required }, (_, index) => index < earned ? (
            <Check key={index} className="size-4 rounded-full bg-[#ffcf4c] p-0.5 text-[#154434]" strokeWidth={4} />
          ) : (
            <span key={index} className="size-4 rounded-full border-2 border-current opacity-60" />
          ))}
        </span>
      )}
      <span>
        {required === 1
          ? earned ? `${next} unlocked for next week` : `Reach your goal to join ${next} next week`
          : `${earned} of ${required} weeks toward ${next}`}
      </span>
    </div>
  );
}
