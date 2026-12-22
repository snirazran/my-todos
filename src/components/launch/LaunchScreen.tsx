'use client';

import { LaunchFrog } from '@/components/launch/LaunchFrog';
import { PondWordmark } from '@/components/ui/PondWordmark';
import { useEffect, useRef, useState } from 'react';
import { finishLaunch, isLaunchDone, onLaunchDone } from '@/lib/launchGate';
import { holdAutoPopups, releaseAutoPopups } from '@/lib/popupGate';

const HOLD = 'launch-screen';
const MAX_WAIT_MS = 12_000;
const LEAVE_MS = 860;
const LEAVE_REDUCED_MS = 380;
const SETTLE_MS = 160;

type Phase = 'show' | 'leaving' | 'gone';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function settle(root: HTMLElement | null) {
  if (!root || prefersReducedMotion()) return;
  root.querySelectorAll<HTMLElement>('[data-settle]').forEach((el) => {
    const { transform } = getComputedStyle(el);
    el.getAnimations().forEach((animation) => animation.cancel());
    el.animate([{ transform }, { transform: 'none' }], {
      duration: SETTLE_MS,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  });
  root.querySelectorAll<HTMLElement>('[data-ripple]').forEach((el) => {
    el.getAnimations().forEach(({ effect }) => {
      const iteration = effect?.getComputedTiming().currentIteration;
      effect?.updateTiming({ iterations: iteration == null ? 0 : iteration + 1 });
    });
  });
}

export function LaunchScreen() {
  const [phase, setPhase] = useState<Phase>(() => (isLaunchDone() ? 'gone' : 'show'));
  const frogRef = useRef<HTMLDivElement>(null);
  const visible = phase !== 'gone';

  useEffect(() => {
    if (!visible) return;
    holdAutoPopups(HOLD, MAX_WAIT_MS + LEAVE_MS + 1000);
    return () => releaseAutoPopups(HOLD);
  }, [visible]);

  useEffect(() => {
    if (phase !== 'show') return;
    const off = onLaunchDone(() => {
      settle(frogRef.current);
      setPhase('leaving');
    });
    const fallback = window.setTimeout(finishLaunch, MAX_WAIT_MS);
    return () => {
      off();
      window.clearTimeout(fallback);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = window.setTimeout(
      () => setPhase('gone'),
      prefersReducedMotion() ? LEAVE_REDUCED_MS : LEAVE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Loading Frogress"
      data-leaving={phase === 'leaving' ? '' : undefined}
      className="launch-screen fixed inset-0 z-[100000] bg-background"
    >
      <div className="launch-stage absolute left-1/2 top-1/2">
        <LaunchFrog ref={frogRef} />
        <PondWordmark curved className="launch-wordmark absolute left-1/2 text-[#447d3f] dark:text-[#9bd17a]" />
      </div>
    </div>
  );
}
