'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Fly from '@/components/ui/fly';
import { Check, Clock3, Repeat2, RotateCcw } from 'lucide-react';
import { FirstPond } from '@/components/auth/FirstPond';
import { CatchOverlay } from '@/components/auth/CatchOverlay';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { OPEN_GOAL_FLY } from '@/components/ui/taskSurfaces';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { useFrogTongue } from '@/hooks/useFrogTongue';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { MarketingFocusPreview } from './MarketingFocusPreview';
import { MarketingWardrobePreview } from './MarketingWardrobePreview';
import { WeeklyLeapPreview } from './WeeklyLeapPreview';
import s from './PondHome.module.css';

type Task = { id: string; title: string; time: string; daily: boolean; done: boolean };
const samples: Task[] = [
  { id: 'plants', title: 'Water the plants', time: '08:30', daily: false, done: false },
  { id: 'read', title: 'Read 10 pages', time: '', daily: true, done: false },
  { id: 'walk', title: 'Go for a walk', time: '17:00', daily: false, done: false },
];
const initialLook = { skin: 0, hat: 0, body: 0, hand_item: 0 };

function TaskFly() {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={loaded ? undefined : s.flyFallback}>
      <Fly size={40} y={-3} interactive={false} paused alwaysPlay onFirstFrame={() => setLoaded(true)} />
    </span>
  );
}

export function PondDemo({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState(samples);
  const [ready, setReady] = useState(false);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const frogRef = useRef<FrogHandle>(null);
  const frogBoxRef = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const scroll = useRef<HTMLElement | null>(null);
  useEffect(() => { scroll.current = document.getElementById('main-scroll'); }, []);
  const tongue = useFrogTongue({
    frogRef, frogBoxRef, flyRefs, scrollContainerRef: scroll, durationMs: 920,
    originYOffset: 0, trackMovingTarget: true, reactAfterSwallow: true, allowCameraFollow: false,
  });
  const done = tasks.filter(t => t.done).length;
  const complete = done === tasks.length;
  function finish(task: Task) {
    if (tongue.cinematic || task.done) return;
    const mark = () => setTasks(list => list.map(t => t.id === task.id ? { ...t, done: true } : t));
    if (!ready || reduced || (frogBoxRef.current?.getBoundingClientRect().bottom ?? 0) < 70) mark();
    else void tongue.triggerTongue({ key: task.id, completed: false, onPersist: mark });
  }

  return <>
    <section className={s.hero}>
      {children}
      <div className={s.shore} aria-hidden>
        <svg viewBox="0 0 1440 85" preserveAspectRatio="none">
          <path fill="currentColor" d="M0 27Q95 8 244 49T599 45T915 21T1196 40T1440 8V85H0Z" />
        </svg>
      </div>
      <div className={s.stage} id="how-it-works">
        <div className={s.habitat} aria-hidden>
          <FirstPond scene="welcome" />
          <div ref={frogBoxRef} className={s.pet}>
            <Frog ref={frogRef} width="100%" height="100%" visualOffsetY={0}
              indices={initialLook} mouthOffset="auto" mouthOpen={!!tongue.grab}
              placeholder={<StarterFrogFrame />}
              onDressed={() => setReady(true)} paused={reduced} ambientBreathing />
          </div>
          <svg className={s.spark} viewBox="0 0 66 64" fill="#ffc848">
            <path d="M26 0Q28 25 51 27Q28 30 26 54Q22 31 0 27Q23 24 26 0M55 40Q56 50 66 51Q56 53 55 64Q53 53 43 51Q53 50 55 40" />
          </svg>
        </div>

        <div className={s.today}>
          <div className={s.line}>
            <h2>Today <span aria-live="polite">{done} of {tasks.length} done</span></h2>
            {done > 0 && <button className={s.textLink} disabled={tongue.cinematic} onClick={() => setTasks(samples)}>
              <RotateCcw size={16} /> Reset
            </button>}
          </div>
          <ul>
            {tasks.map(task => {
              const checked = task.done || tongue.visuallyDone.has(task.id);
              return <li key={task.id} data-done={checked} className={s.row}>
                <div className={s.details}>
                  <GoalArt text={task.title} taskRow />
                  <span>
                    <strong dir="auto">{task.title}</strong>
                    {(task.time || task.daily) && <small>
                      {task.time && <><Clock3 size={13} />{task.time}</>}
                      {task.daily && <><Repeat2 size={14} />Daily</>}
                    </small>}
                  </span>
                </div>
                <button className={s.fly + ' ' + (checked ? s.checked : OPEN_GOAL_FLY)}
                  disabled={tongue.cinematic || checked} onClick={() => finish(task)}
                  aria-label={(checked ? 'Finished ' : 'Finish ') + task.title}>
                  {checked ? <Check strokeWidth={3.5} /> : <span ref={el => { flyRefs.current[task.id] = el; }}><TaskFly /></span>}
                </button>
              </li>;
            })}
          </ul>
          <div className={s.hint} hidden={tongue.cinematic} aria-live="polite">
            {!done ? <>Tap a fly!
              <svg aria-hidden viewBox="0 0 100 60" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M90 5Q75 51 21 41M32 29L13 40L28 55" />
              </svg>
            </> : complete ? 'All done!' : 'Yum!'}
          </div>
        </div>
      </div>
    </section>
    <CatchOverlay catchState={tongue} />
    <MarketingFocusPreview reduced={reduced} />
    <WeeklyLeapPreview />
    <MarketingWardrobePreview reduced={reduced} />
  </>;
}
