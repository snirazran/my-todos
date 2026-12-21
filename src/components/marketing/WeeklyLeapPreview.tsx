'use client';

import Image from 'next/image';
import { useState } from 'react';
import { DEFAULT_LEAP_LEAGUES } from '@/lib/leap/defaults';
import { LILY_LADDER_ART } from '@/components/leap/LeapRail';
import { LeapTaskTrail } from '@/components/leap/LeapTaskTrail';
import { LeapPondArt } from '@/components/leap/LeapPondArt';
import s from './PondHome.module.css';

export function WeeklyLeapPreview() {
  const [selected, select] = useState(0);
  const { label, taskGoal, weeksToAdvance } = DEFAULT_LEAP_LEAGUES[selected];
  const next = DEFAULT_LEAP_LEAGUES[selected + 1];
  const score = Math.floor(taskGoal * .7);

  return <section id="leap" className={s.leap}>
    <LeapPondArt shade="marsh" className="-z-20" />
    <div className="absolute inset-0 -z-10 bg-[#043a3f]/55" />
    <h2>Make your Weekly Leap.</h2>
    <p>Each task is one hop toward a weekly gift. Miss a week? You keep your place. Pick a lily pad to see how each league works.</p>
    <ol className={s.ladder} aria-label="Explore the Weekly Leap leagues">
      {DEFAULT_LEAP_LEAGUES.map((league, i) => <li key={league.label} data-lit={i === selected}>
        <button onClick={() => select(i)} aria-pressed={i === selected}>
          <Image unoptimized src={LILY_LADDER_ART[i]} width={210} height={175} alt="" />
          <strong>{league.label}</strong>
        </button>
      </li>)}
    </ol>
    <div className={s.week} aria-live="polite">
      <div className={s.line}><strong>{label}</strong><span>Example · {score} of {taskGoal} tasks</span></div>
      <LeapTaskTrail score={score} target={taskGoal} reached={false} />
      <p>{next ? 'Reach your goal in ' + (weeksToAdvance === 1 ? 'one week' : 'any ' + weeksToAdvance + ' weeks') + ' to join ' + next.label + '.' :
        'You’re in the top league. Each week brings another gift to work toward.'}</p>
    </div>
  </section>;
}
