'use client';

import { useEffect, useState } from 'react';
import { finishLaunch, isLaunchDone, onLaunchDone } from '@/lib/launchGate';
import { holdAutoPopups, releaseAutoPopups } from '@/lib/popupGate';

const HOLD = 'launch-screen';
const MAX_WAIT_MS = 12_000;
const LEAVE_MS = 420;

type Phase = 'show' | 'leaving' | 'gone';

export function LaunchScreen() {
  const [phase, setPhase] = useState<Phase>(() => (isLaunchDone() ? 'gone' : 'show'));

  useEffect(() => {
    if (phase !== 'show') return;
    holdAutoPopups(HOLD, MAX_WAIT_MS + LEAVE_MS + 1000);
    const off = onLaunchDone(() => setPhase('leaving'));
    const fallback = window.setTimeout(finishLaunch, MAX_WAIT_MS);
    return () => {
      off();
      window.clearTimeout(fallback);
      releaseAutoPopups(HOLD);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const timer = window.setTimeout(() => setPhase('gone'), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === 'gone') return null;

  return (
    <div
      role="status"
      aria-label="Loading Frogress"
      data-leaving={phase === 'leaving' ? '' : undefined}
      className="launch-screen fixed inset-0 z-[100000] bg-background"
    >
      <div className="launch-stage absolute left-1/2 top-1/2">
        <div aria-hidden className="launch-shadow" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/Home.svg"
          alt=""
          width={128}
          height={128}
          draggable={false}
          fetchPriority="high"
          className="launch-tile block h-full w-full select-none"
        />
        <svg
          aria-hidden
          viewBox="0 0 220 34"
          className="launch-wordmark absolute left-1/2 text-[#447d3f] dark:text-[#9bd17a]"
        >
          <path id="launch-wordmark-arc" d="M 36 22 Q 110 6 184 22" fill="none" />
          <text
            fill="currentColor"
            fontSize="20"
            fontWeight="800"
            textAnchor="middle"
            style={{
              fontFamily:
                '"Arial Rounded MT Bold", "Avenir Next Rounded", ui-rounded, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            }}
          >
            <textPath href="#launch-wordmark-arc" startOffset="50%">
              Frogress
            </textPath>
          </text>
        </svg>
      </div>
    </div>
  );
}
