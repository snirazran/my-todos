'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, LockKeyhole } from 'lucide-react';
import { CloseButton } from '@/components/ui/CloseButton';
import { leapFocus } from '@/lib/plus/rewards';
import type { LeapView } from '@/lib/leap/types';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import { leagueArt, leagueLocked, leagueProgress, leapPlusChestWaiting, tasksWord } from './leapCopy';
import { LeagueWeeks } from './LeapTaskTrail';
import { LeapBundle } from './LeapBundle';
import { LeapPondArt } from './LeapPondArt';
import { useLeapDialog } from './useLeapDialog';
import { useLeapClaim } from './useLeapClaim';
import { PlusButton } from '@/components/ui/plus/PlusButton';

function LeagueGifts({ view, focus, onClose }: {
  view: LeapView;
  focus: number;
  onClose: () => void;
}) {
  const [selected, select] = useState(focus);
  const reduce = useReducedMotion();
  const { claim, busy, error } = useLeapClaim();
  const index = view.leagues[selected] ? selected : view.league;
  const league = view.leagues[index];
  const { chest, hops } = view.week;
  const current = index === chest.league;
  const next = view.leagues[index + 1];
  const free = current ? chest.rewards : league.weekRewards;
  const plus = current ? chest.plusRewards : league.plusWeekRewards;
  const offer = !view.isPremium && !!plus.length && (!current || !chest.plusClaimed);
  const waiting = current && leapPlusChestWaiting(view);
  const ready = current && chest.landed && (!chest.claimed || (view.isPremium && !!plus.length && !chest.plusClaimed));
  const upgrade = () => useUIStore.getState().setPremiumModalOpen(true, 'leap_leagues', leapFocus(view, index));

  return (
    <motion.div
      initial={reduce ? false : { y: 32 }}
      animate={{ y: 0 }} exit={{ y: reduce ? 0 : 16 }}
      transition={{ duration: reduce ? 0 : 0.24, ease: [0.23, 1, 0.32, 1] }}
      className="relative flex max-h-[94dvh] w-full max-w-[31rem] flex-col overflow-hidden rounded-t-[28px] bg-card text-card-foreground shadow-2xl sm:rounded-[28px]"
    >
      <CloseButton onClick={onClose} ariaLabel="Close league gifts" className="size-11 bg-[#063632]/75 text-white hover:bg-[#063632] hover:text-white" />
      <div className="min-h-0 overflow-y-auto overscroll-contain pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <header className="relative isolate pb-9 pt-5 text-white">
          <LeapPondArt shade="deep" className="-z-10" />
          <h2 id="leap-prizes-title" className="px-14 text-center text-[22px] font-black leading-tight tracking-tight [text-shadow:0_2px_5px_#073731]">
            League gifts
          </h2>
          <div role="group" aria-label="Choose a league to preview"
            className="mt-3 flex flex-wrap justify-center px-2 py-1">
            {view.leagues.map((entry, i) => (
              <button type="button" key={i}
                onClick={() => select(i)} aria-pressed={i === index}
                aria-label={entry.label + (i === view.league ? ', your league' : leagueLocked(view, i) ? ', locked' : '') + ', ' + tasksWord(entry.taskGoal)}
                className={cn('relative flex min-w-[54px] flex-1 flex-col items-center rounded-2xl pb-2 pt-1 text-xs font-bold tabular-nums transition-colors focus-visible:outline-offset-[-2px] narrow:text-[11px]',
                  i === index ? 'bg-[#effad8] text-[#184e29]' : 'hover:bg-white/10')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={leagueArt(i)} alt="" className={cn('h-12 w-full object-contain object-bottom narrow:h-10', leagueLocked(view, i) && 'brightness-[.6] saturate-[.7]')} />
                <span className="mt-1 max-w-full truncate px-0.5">{entry.label.replace(/^Lily\s+/, '')}</span>
                <span className="text-[10px] font-semibold">{tasksWord(entry.taskGoal)}</span>
                {i === view.league && <span className="absolute -top-0.5 right-0.5 rounded-full bg-primary p-0.5 text-primary-foreground">
                  <Check aria-hidden className="size-3" strokeWidth={4} />
                </span>}
                {leagueLocked(view, i) && <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-[#ffd45c] p-1 text-[#1d3a2a] shadow-[0_2px_0_rgb(10_24_32/45%)]">
                  <LockKeyhole aria-hidden className="size-3.5" strokeWidth={3} />
                </span>}
              </button>
            ))}
          </div>
        </header>
        <div className="relative -mt-5 rounded-t-[24px] bg-card px-4 pt-4 narrow:px-3">
          <div aria-live="polite" className="text-center">
            <h3 className="text-xl font-black tracking-tight">{league.label}</h3>
            <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">
              {current ? (chest.landed ? 'Weekly goal complete' : hops + ' of ' + tasksWord(league.taskGoal) + ' this week')
                : tasksWord(league.taskGoal) + (leagueLocked(view, index) ? ' per week once you unlock it' : ' per week in this league')}
            </p>
            {current && <LeagueWeeks view={view} />}
          </div>
          <motion.div key={index} initial={reduce ? false : { opacity: 0.5, y: 5 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }} className={cn('mt-4 grid gap-2.5', plus.length && 'grid-cols-2')}>
            <div className="min-w-0 rounded-2xl bg-primary/[0.09] px-1.5 py-3.5 text-[#295f30] dark:text-green-200">
              <LeapBundle large view={view} rewards={free} title={current && chest.claimed ? 'Collected' : 'Free'} claimed={current && chest.claimed} />
            </div>
            {!!plus.length && (
              <div className="min-w-0 rounded-2xl bg-[#fff0c5] px-1.5 py-3.5 text-[#714308] dark:bg-[#3e341e] dark:text-amber-100">
                <LeapBundle large plus view={view} rewards={plus} title={current && chest.plusClaimed ? 'Plus collected' : 'Plus adds'} claimed={current && chest.plusClaimed} />
              </div>
            )}
          </motion.div>
          {ready && (
            <button type="button" disabled={busy} onClick={async () => {
              const result = await claim();
              if (result) onClose();
            }} className="mt-4 min-h-12 w-full rounded-2xl bg-primary font-bold text-primary-foreground active:scale-[0.98] disabled:opacity-60">
              {busy ? 'Opening…' : view.isPremium && !chest.claimed && plus.length ? 'Open both gifts' : 'Open your gift'}
            </button>
          )}
          {error && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
          {offer && (ready ? (
            <button type="button" onClick={upgrade} disabled={busy} className="mt-1 min-h-11 w-full text-sm font-bold text-primary">
              Explore your extra Plus gift
            </button>
          ) : (
            <PlusButton title={waiting ? 'Unlock your Plus gift' : 'Explore Plus'}
              sub={waiting ? 'Your weekly goal is complete' : 'One weekly goal, two gifts'}
              onClick={upgrade} className="mt-5" />
          ))}
          <p className="mx-auto mt-4 max-w-[34ch] text-center text-xs font-medium leading-relaxed text-muted-foreground">
            {!next
              ? 'Earn the top gift each week you meet the goal. Your place here is safe.'
              : current && leagueProgress(view).promotes
                ? `You’ll move to ${next.label} next week. Extra tasks still count in the standings.`
                : `Reach ${next.label} by meeting the goal in ${league.weeksToAdvance === 1 ? 'one week' : `any ${league.weeksToAdvance} weeks`}. Missed weeks never erase progress.`}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export function LeapLeaguesSheet({ view, open, focus, onClose }: {
  view: LeapView;
  open: boolean;
  focus: number;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const dialog = useLeapDialog(open, onClose);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="leap-prizes-title"
          initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.18 }}
          className="fixed inset-0 z-[1320] flex select-none items-end justify-center bg-black/55 outline-none sm:items-center sm:p-5"
          onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
          <LeagueGifts view={view} focus={focus} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>, document.body,
  );
}
