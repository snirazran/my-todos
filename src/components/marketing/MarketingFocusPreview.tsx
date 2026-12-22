'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { ClockFace, FocusIsland, FocusTrack, formatTime, CTA_BASE, CTA_FOCUS, CTA_QUIET } from '@/components/ui/FocusDisplay';
import { FlyIcon, FlyPriceChip } from '@/components/ui/FlyAmount';
import { DurationDial, DurationWheel } from '@/components/ui/DurationDial';
import { FOCUS_PRESETS } from '@/lib/frogodoroStore';
import { DEFAULT_BACKGROUND_IMAGES } from '@/lib/backgrounds/constants';
import { focusPhaseCatches, focusPhaseMarks } from '@/lib/focusFlies';
import sheet from '@/components/ui/FrogodoroSheet.module.css';
import s from './PondHome.module.css';

const previewMs = 15000;
const frog = { skin: 0, hat: 0, body: 0, hand_item: 0 };

export function MarketingFocusPreview({ reduced }: { reduced: boolean }) {
  const [minutes, setMinutes] = useState(25);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [custom, setCustom] = useState(false);
  const [entered, setEntered] = useState(false);
  const elapsedAtStart = useRef(0);
  const counter = useRef<HTMLSpanElement>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const timer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current = document.getElementById('main-scroll');
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= .28) setEntered(true);
      if (!entry.isIntersecting) setRunning(false);
    }, { threshold: [0, .28] });
    if (timer.current) observer.observe(timer.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const start = performance.now() - elapsedAtStart.current;
    const id = window.setInterval(() => {
      const next = Math.min(previewMs, performance.now() - start);
      setElapsed(next);
      if (next === previewMs) setRunning(false);
    }, 100);
    return () => window.clearInterval(id);
  }, [running]);

  const finished = elapsed === previewMs;
  const active = elapsed > 0 || running;
  const total = minutes * 60;
  const seconds = Math.floor(total * elapsed / previewMs);
  const left = total - seconds;
  const phase = {
    sessionFocusSeconds: seconds, phaseElapsedSeconds: seconds,
    phaseFullSeconds: total, priorFocusSeconds: 0,
  };
  const { caught, potential, nextCatchIn } = focusPhaseCatches({ ...phase, onFocusPhase: !finished });

  return <section className={s.focus} id="focus">
    <div className={s.split} id="features">
      <div className={s.copy}>
        <h2>One task.<br /><em>One focus timer.</em></h2>
        <p>Set aside a few minutes for a single task. Your frog catches flies as you focus, even if the task takes more than one session.</p>
        <p>Try a whole session here in 15 seconds.</p>
      </div>
      <div ref={timer} className={s.timerWrap}>
        <div className={'pond-panel ' + s.timer} data-entered={entered || reduced}
          onFocusCapture={() => setEntered(true)}>
          <Image unoptimized fill alt="" src={DEFAULT_BACKGROUND_IMAGES.mobile} className={s.scenery} />
          <span className="sr-only" role="status">
            {finished ? 'Focus complete.' : active && !running ? 'Paused.' : running ? 'Focusing.' : ''}
            {active && (' Flies caught: ' + caught)}
          </span>
          <span className={s.currency} ref={counter} aria-label={caught + ' flies caught'}>
            <FlyIcon textPx={16} />{caught}
          </span>
          <div className={sheet.stage}>
            <div className={sheet.readout + ' ' + s.readout}>
              <div className={sheet.subject + ' bg-card/95 shadow-sm'}>
                <Icon name="clock" className="size-6" /> Read 10 pages
              </div>
              {custom ? <DurationWheel minutes={minutes} onChange={setMinutes} onDone={() => setCustom(false)} /> :
                <span role="timer" aria-label={formatTime(left)}><ClockFace seconds={left} /></span>}
            </div>
            {(entered || reduced) && <FocusIsland indices={frog} running={running && !reduced}
              showFlies={!reduced} caught={caught} fliesPotential={potential}
              preview={!active || reduced} counterRef={counter} scrollContainerRef={scroller}
              trackMovingTarget allowCameraFollow={false} localClock flapWhenIdle={!active && !reduced} />}
          </div>
          <div className={sheet.controls + ' ' + s.timerControls}>
            {!active ? <DurationDial minutes={minutes} onChange={value => { setCustom(false); setMinutes(value); }}
              presets={FOCUS_PRESETS} customOpen={custom} onCustom={() => setCustom(!custom)} /> :
              <div className={s.progress}>
                <div className={s.line}>
                  <span>{finished ? 'Focus complete!' : nextCatchIn === null ? 'Keep going!' : 'Next fly in ' + formatTime(nextCatchIn)}</span>
                  <button className={sheet.secondary} onClick={() => { setRunning(false); setElapsed(0); }}>
                    <RotateCcw size={15} /> Reset
                  </button>
                </div>
                <FocusTrack percent={elapsed / previewMs} markList={focusPhaseMarks(phase)} reached={caught} onBreak={false} animate={false} />
              </div>}
            <button className={CTA_BASE + ' ' + (running ? CTA_QUIET : CTA_FOCUS)} onClick={() => {
              setCustom(false);
              if (finished) setElapsed(0);
              elapsedAtStart.current = finished ? 0 : elapsed;
              setRunning(!running);
            }}>
              {running ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
              {running ? 'Pause' : finished ? 'Replay' : active ? 'Resume' : 'Start focus'}
              {!active && potential > 0 && <span aria-hidden><FlyPriceChip inset amount={'+' + potential} /></span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
