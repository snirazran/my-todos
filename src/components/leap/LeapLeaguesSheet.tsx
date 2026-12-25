'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { CloseButton } from '@/components/ui/CloseButton';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { openPrizePeek } from '@/components/ui/win/prizePeek';
import { playTick } from '@/lib/catchSounds';
import { leapFocus } from '@/lib/plus/rewards';
import type { BonusReward, LeapView } from '@/lib/leap/types';
import { useUIStore } from '@/lib/uiStore';
import { LeagueLine } from './LeagueShowcase';
import { leagueLocked, leagueProgress, leapPlusChestWaiting, tasksWord } from './leapCopy';
import { leapPeek } from './leapPeek';
import { GiftPads, padGifts } from './moments/GiftPads';
import { MomentButton } from './moments/LeapMoment';
import { useLeapClaim } from './useLeapClaim';
import { useLeapDialog } from './useLeapDialog';
import { LeapLock } from './world/LeapLock';
import { ThroneMark } from './world/LeapThrone';
import { LeapWorld, leapMood } from './world/LeapWorld';
import styles from './LeapLeaguesSheet.module.css';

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
  const free = padGifts(view, current ? chest.rewards : league.weekRewards);
  const plus = padGifts(view, current ? chest.plusRewards : league.plusWeekRewards);
  const offer = !view.isPremium && !!plus.length && (!current || !chest.plusClaimed);
  const waiting = current && leapPlusChestWaiting(view);
  const ready = current && chest.landed && (!chest.claimed || (view.isPremium && !!plus.length && !chest.plusClaimed));
  const upgrade = () => useUIStore.getState().setPremiumModalOpen(true, 'leap_leagues', leapFocus(view, index));
  const open = () => { void claim().then((result) => { if (result) onClose(); }); };
  const peek = (pick: BonusReward, from: Element) => openPrizePeek({
    from,
    pick,
    entries: [
      ...leapPeek(view, index, 'free', free.map((gift) => gift.reward), { onOpen: open }),
      ...leapPeek(view, index, 'plus', plus.map((gift) => gift.reward), { onUpgrade: upgrade, onOpen: open }),
    ],
  });
  const left = Math.max(0, league.taskGoal - hops);
  const lead = !current || !chest.landed
    ? current && hops > 0 && left > 0 ? `${left} more ${left === 1 ? 'task' : 'tasks'} to win this week` : `Finish ${tasksWord(league.taskGoal)} a week to win`
    : chest.claimed ? 'You opened this week’s gift' : 'You won this week’s gift';

  return (
    <motion.div className="w-full max-w-[31rem]"
      initial={reduce ? false : { y: 48 }}
      animate={{ y: 0 }} exit={{ y: reduce ? 0 : 24 }}
      transition={{ duration: reduce ? 0 : 0.28, ease: [0.23, 1, 0.32, 1] }}>
      <LeapWorld mood={leapMood(index)} className={styles.sheet}>
        <span aria-hidden className={styles.shade} />
        <CloseButton onClick={onClose} ariaLabel="Close league gifts" className="size-10 bg-white/85 text-[#1b4a3d] hover:bg-white hover:text-[#1b4a3d]" />
        <div className={styles.scroll}>
          <h2 id="leap-prizes-title" className={styles.title}>League gifts</h2>
          <div role="group" aria-label="Choose a league to preview" className={styles.leagues}>
            {view.leagues.map((entry, i) => {
              const locked = leagueLocked(view, i);
              return (
                <button type="button" key={i} aria-pressed={i === index} className={styles.league}
                  onClick={() => { if (i !== index) playTick(); select(i); }}
                  aria-label={entry.label + (i === view.league ? ', your league' : locked ? ', locked' : '')}>
                  {i === view.league && <span className={styles.here}>You</span>}
                  <span className="relative block w-full">
                    <ThroneMark league={i} locked={locked} className={`${styles.mark} mx-auto`} />
                    {locked && <span className={styles.mini}><LeapLock /></span>}
                  </span>
                  {entry.label.replace(/^Lily\s+/, '')}
                </button>
              );
            })}
          </div>
          <motion.div key={index} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
            <div aria-live="polite">
              <h3 className={styles.name}>{league.label}</h3>
              <p className={styles.line}><LeagueLine view={view} league={index} /></p>
            </div>
            <p className={styles.lead}>
              {current && chest.claimed && <Check aria-hidden strokeWidth={4} className={styles.check} />}
              {lead}
            </p>
            <GiftPads view={view} gifts={free} local={free.length * 2} small={free.length > 2} still ready onPeek={peek} />
            {plus.length > 0 && (
              <div className={styles.plus}>
                <p className={styles.lead}><Icon name="frogPlus" />{!view.isPremium ? 'Plus adds these every week' : current && chest.plusClaimed ? 'Your Plus gift is open too' : 'Plus adds these too'}</p>
                <GiftPads view={view} gifts={plus} local={plus.length * 2} plus small still
                  sealed={offer} ready onPeek={peek} />
              </div>
            )}
          </motion.div>
          <div className={styles.actions}>
            {offer && (
              <PlusButton title={waiting ? 'Open it with Plus' : 'Get them with Plus'}
                sub={waiting ? 'You already reached the goal' : undefined} disabled={busy} onClick={upgrade} />
            )}
            {ready && (
              <MomentButton disabled={busy} onClick={open}>
                {busy ? 'Opening…' : view.isPremium && !chest.claimed && plus.length ? 'Open both gifts' : 'Open your gift'}
              </MomentButton>
            )}
          </div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          {index === view.league && (
            <p className={styles.note}>
              {!next ? 'Your place in the top league is safe.'
                : leagueProgress(view).promotes ? 'Extra tasks still count in the standings.'
                  : 'Missed a week? Your progress stays.'}
            </p>
          )}
        </div>
      </LeapWorld>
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
