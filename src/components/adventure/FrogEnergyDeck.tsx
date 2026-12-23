'use client';

import React from 'react';
import { Check, ChevronRight, ChevronsRight, Clock3, MessageCircle, Zap } from 'lucide-react';
import { PondMeter, TrainMarker } from '@/components/ui/PondMeter';
import { cn } from '@/lib/utils';
import {
  ADVENTURE_TASK_BOOST_MS,
  ADVENTURE_TRIP_MS,
  formatTripLeft,
  type AdventurePhase,
  type AdventureStatus,
} from '@/lib/adventure/adventure';

const BAR = 'flex h-9 w-full items-center gap-2 rounded-[18px] bg-[#103a37]/85 px-3 text-left text-[13px] font-extrabold leading-none text-white shadow-[inset_0_1px_0_#ffffff29,0_2px_0_#103a3740] backdrop-blur-[6px] [container-type:inline-size]';
const WELCOME_MS = 3200;
const BOOST_MINUTES = ADVENTURE_TASK_BOOST_MS / 60_000;

export function FrogEnergyDeck({
  status,
  phase,
  now,
  frogName,
  className,
  covered = false,
  onTalk,
}: {
  status: AdventureStatus | null;
  phase: AdventurePhase | null;
  now: number;
  frogName?: string | null;
  className?: string;
  covered?: boolean;
  onTalk?: () => void;
}) {
  const previous = React.useRef<AdventureStatus | null>(null);
  const [flash, setFlash] = React.useState<{ phase: AdventurePhase; text: string } | null>(null);

  React.useEffect(() => {
    const prev = previous.current;
    previous.current = status;
    if (!status || !prev || !phase) return;
    const gained = status.energy - prev.energy;
    const boosts = status.boosts - prev.boosts;
    if (phase === 'charging' && prev.day === status.day && gained > 0) {
      setFlash({ phase, text: `+${gained} energy` });
    } else if ((phase === 'away' || phase === 'returning') &&
        prev.startedAt === status.startedAt && boosts > 0) {
      setFlash({ phase, text: `${boosts * BOOST_MINUTES} min sooner` });
    }
  }, [status, phase]);

  React.useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), flash.phase === 'charging' ? 2600 : 1600);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const home = phase === 'rested' && !onTalk;
  const justBack = phase === 'returning' || (phase === 'rested' && !!onTalk);
  const [welcome, setWelcome] = React.useState(false);

  React.useEffect(() => {
    if (justBack) setWelcome(true);
  }, [justBack]);

  React.useEffect(() => {
    if (!home || !welcome || covered) return;
    const timer = window.setTimeout(() => setWelcome(false), WELCOME_MS);
    return () => window.clearTimeout(timer);
  }, [home, welcome, covered]);

  const who = frogName || 'Your frog';
  const shell = { 'data-fly-hero-card': '', 'data-hint': 'energy-bar' };
  const feedback = flash?.phase === phase ? flash.text : null;
  if (!status || !phase) return <div {...shell} aria-hidden className={cn(BAR, className)} />;

  // An unread story can survive midnight while today's energy starts filling.
  if (onTalk && (phase === 'rested' || phase === 'charging')) {
    return (
      <button
        {...shell}
        type="button"
        onClick={onTalk}
        className={cn(BAR, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-safe:transition-transform motion-safe:active:scale-[0.98]', className)}
      >
        <MessageCircle aria-hidden className="h-4 w-4 shrink-0 text-amber-300" />
        <span className="min-w-0 truncate">{who} is back!</span>
        {phase === 'charging' && (
          <span className="ml-auto flex shrink-0 items-center gap-1 text-amber-300" aria-label={`${status.energy} of ${status.max} energy`}>
            <Zap aria-hidden className="h-3 w-3 fill-current" />{status.energy}/{status.max}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-0.5 text-amber-200">
          Let’s chat <ChevronRight aria-hidden className="h-4 w-4" strokeWidth={3} />
        </span>
      </button>
    );
  }

  if (home) {
    return (
      <div {...shell} className={cn('flex h-9 w-full items-center justify-center', className)}>
        <div
          className={cn(
            BAR,
            'relative justify-center overflow-hidden px-0 motion-safe:transition-[width,height,background-color] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]',
            !welcome && 'h-7 w-[7.25rem] bg-[#103a37]/70 text-[12px]',
          )}
        >
          <span
            aria-hidden={!welcome}
            className={cn(
              'absolute inset-x-3 flex items-center gap-2 motion-safe:transition-opacity motion-safe:duration-200',
              !welcome && 'opacity-0',
            )}
          >
            <Check aria-hidden className="h-4 w-4 shrink-0 text-amber-300" strokeWidth={3} />
            <span className="truncate">{who} is home</span>
          </span>
          <span
            aria-hidden={welcome}
            className={cn(
              'flex shrink-0 items-center gap-1.5 whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-300',
              welcome ? 'opacity-0' : 'motion-safe:delay-200',
            )}
          >
            <TrainMarker className="h-[18px] w-[22px] shrink-0" />
            <span className="sr-only">Next trip </span>Tomorrow
          </span>
        </div>
      </div>
    );
  }

  const remaining = status.max - status.energy;
  const timeLeft = Math.max(0, (status.endsAt ?? now) - now);
  const left = formatTripLeft(timeLeft);
  // Each boost advances the train by 1/8 of the full ride, even just after departure.
  const progress = Math.max(0, 1 - timeLeft / ADVENTURE_TRIP_MS);
  const tasks = `${remaining} ${remaining === 1 ? 'task' : 'tasks'}`;
  const ride = frogName && frogName.length <= 9 ? `${frogName}’s train ride` : 'a train ride';

  return (
    <div {...shell} className={cn(BAR, className)} aria-live="polite" aria-atomic="true">
      {phase === 'charging' ? (
        <>
          <Zap aria-hidden className="h-4 w-4 shrink-0 fill-amber-300 text-amber-300" />
          {/* Reserve the same space for progress and feedback so the meter never resizes. */}
          <span
            className={cn('w-[8em] shrink-0 whitespace-nowrap [@container(min-width:32rem)]:w-[21em]', feedback && 'text-amber-200')}
          >
            {feedback ?? (remaining === 0 ? 'Ready to ride!' : (
              <>
                <span className="[@container(min-width:32rem)]:hidden">{tasks} to ride</span>
                <span className="hidden [@container(min-width:32rem)]:inline">{tasks} for {ride}</span>
              </>
            ))}
          </span>
          <div
            role="meter"
            aria-label={`Energy for ${ride}`}
            aria-valuemin={0}
            aria-valuemax={status.max}
            aria-valuenow={status.energy}
            className="flex h-2.5 flex-1 gap-1"
          >
            {Array.from({ length: status.max }, (_, i) => (
              <span key={i} className="relative flex-1 overflow-hidden rounded-full bg-white/20 shadow-[inset_0_1px_2px_#062b3280]">
                <span className={cn(
                  'absolute inset-0 origin-left rounded-full bg-gradient-to-b from-[#ffe891] to-[#ffb923] shadow-[inset_0_-2px_0_#c97820] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out',
                  i < status.energy ? 'scale-x-100' : 'scale-x-0',
                )} />
              </span>
            ))}
          </div>
          <span className="w-[2em] text-right tabular-nums text-amber-200">{status.energy}/{status.max}</span>
          <TrainMarker className="h-5 w-6 shrink-0" />
        </>
      ) : (
        <>
          {feedback ? (
            <ChevronsRight aria-hidden className="h-4 w-4 shrink-0 text-amber-200" strokeWidth={3} />
          ) : (
            <Clock3 aria-hidden className="h-4 w-4 shrink-0 text-[#a5f4df]" strokeWidth={2.5} />
          )}
          <span className={cn('w-[9em] shrink-0 whitespace-nowrap tabular-nums', feedback && 'text-amber-200')}>
            {feedback ?? (phase === 'returning' ? 'Arriving' : `Back in ${left}`)}
          </span>
          <div role="progressbar" aria-label="Train journey" aria-valuenow={Math.round(progress * 100)}
            aria-valuetext={phase === 'returning' ? 'Arriving' : `Back in ${left}`} className="min-w-0 flex-1">
            <PondMeter fraction={progress} journey boosted={!!feedback} />
          </div>
        </>
      )}
    </div>
  );
}
