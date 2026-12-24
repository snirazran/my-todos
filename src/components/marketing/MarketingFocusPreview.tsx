'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Waves } from 'lucide-react';
import { FrogClock } from '@/components/ui/focus/FrogClock';
import { DiveScene, type Climb } from '@/components/ui/focus/DiveScene';
import { formatTime, CTA_BASE, CTA_FOCUS, CTA_QUIET } from '@/components/ui/FocusDisplay';
import { FlyPriceChip } from '@/components/ui/FlyAmount';
import { DurationWheel } from '@/components/ui/DurationDial';
import { focusPhaseCatches } from '@/lib/focusFlies';
import s from './PondHome.module.css';

const previewMs = 15000;
const frog = { skin: 0, hat: 0, body: 0, hand_item: 0 };

export function MarketingFocusPreview({ reduced }: { reduced: boolean }) {
  const [minutes, setMinutes] = useState(25);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [custom, setCustom] = useState(false);
  const [seen, setSeen] = useState(false);
  const [climb, setClimb] = useState<Climb | null>(null);
  const [landed, setLanded] = useState(false);
  const clock = useRef({ from: 0, startedAt: 0, running: false });
  const timer = useRef<HTMLDivElement>(null);

  const played = useCallback(() => {
    const { from, startedAt, running: live } = clock.current;
    return Math.min(previewMs, live ? from + performance.now() - startedAt : from);
  }, []);
  const pause = useCallback(() => {
    clock.current = { from: played(), startedAt: 0, running: false };
    setElapsed(clock.current.from);
    setRunning(false);
  }, [played]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setSeen(entry.isIntersecting);
      if (!entry.isIntersecting) pause();
    });
    if (timer.current) observer.observe(timer.current);
    return () => observer.disconnect();
  }, [pause]);

  const total = minutes * 60;
  const { potential } = focusPhaseCatches({
    sessionFocusSeconds: 0, phaseElapsedSeconds: 0, phaseFullSeconds: total, priorFocusSeconds: 0, onFocusPhase: true,
  });

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const next = played();
      setElapsed(next);
      if (next < previewMs) return;
      pause();
      setClimb({ key: String(Date.now()), flies: potential });
    }, 100);
    return () => window.clearInterval(id);
  }, [running, played, pause, potential]);

  const start = () => {
    setCustom(false);
    clock.current = { from: clock.current.from, startedAt: performance.now(), running: true };
    setRunning(true);
  };
  const reset = () => {
    clock.current = { from: 0, startedAt: 0, running: false };
    setElapsed(0);
    setRunning(false);
    setClimb(null);
    setLanded(false);
  };

  const finished = !!climb;
  const active = elapsed > 0 || running;
  const left = total - Math.floor(total * elapsed / previewMs);

  return <section className={s.focus} id="focus">
    <div className={s.split} id="features">
      <div className={s.copy}>
        <h2>One task.<br /><em>One focus timer.</em></h2>
        <p>Set aside a few minutes for a single task. Your frog dives while you focus, then comes up and catches flies for the time you put in.</p>
        <p>Try a whole session here in 15 seconds.</p>
      </div>
      <div ref={timer} className={s.timerWrap}>
        <div className={'pond-panel ' + s.timer} data-dive-stage>
          <DiveScene mode={finished ? 'break' : active ? 'dive' : 'setup'} minutes={minutes}
            elapsed={() => played() / previewMs * minutes} indices={frog} water={0} top={84} bottom={100}
            still={!seen} climb={climb} inPage
            onMinutes={value => { setCustom(false); setMinutes(value); }} onFineTune={() => setCustom(!custom)}
            onLanded={() => setLanded(true)} />
          <span className="sr-only" role="status">
            {landed ? `Focus complete. ${potential} flies caught.` : finished ? '' : active && !running ? 'Paused.' : running ? 'Focusing.' : ''}
          </span>
          {!active ? <div className={s.timerSubject}><FrogClock minutes={minutes} className="size-12" /> Read 10 pages</div> :
            !finished && <div className={s.timerReadout}>
              <p>Read 10 pages</p>
              <span role="timer" aria-label={formatTime(left)}>{formatTime(left)}</span>
            </div>}
          {active && <button type="button" aria-label="Start over" className={s.timerReset} onClick={reset}><RotateCcw size={18} strokeWidth={2.75} /></button>}
          <div className={s.timerControls}>
            {custom && !active && <div className={s.timerWheel}><DurationWheel minutes={minutes} onChange={setMinutes} onDone={() => setCustom(false)} /></div>}
            {(!finished || landed) && <button type="button" className={CTA_BASE + ' ' + (running ? CTA_QUIET : CTA_FOCUS)} onClick={() => {
              if (finished) reset();
              else if (running) pause();
              else start();
            }}>
              {running ? <Pause size={20} fill="currentColor" /> : finished ? <Waves size={20} strokeWidth={2.75} /> : active && <Play size={20} fill="currentColor" />}
              {running ? 'Pause' : finished ? 'Dive again' : active ? 'Resume' : 'Dive'}
              {!active && potential > 0 && <span aria-hidden><FlyPriceChip inset amount={'+' + potential} /></span>}
            </button>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}
