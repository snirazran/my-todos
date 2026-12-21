'use client';

import { preload } from 'react-dom';
import { cn } from '@/lib/utils';

const POND_MOBILE = '/leap/leap-pond-bg-mobile.webp';
const POND_WEB = '/leap/leap-pond-bg-web.webp';
const WEB_MEDIA = '(min-width: 768px)';

export function usePreloadLeapPond() {
  preload(POND_MOBILE, { as: 'image', fetchPriority: 'high', media: '(max-width: 767px)' });
  preload(POND_WEB, { as: 'image', fetchPriority: 'high', media: WEB_MEDIA });
}

// A shallow bank at the edge of the scene. Leave the open water in the
// middle free for the player's lily, reflections, and landing ripples.
function MarshEdge({ right = false }: { right?: boolean }) {
  return (
    <svg viewBox="0 0 124 130" fill="none" className={cn(
      'absolute top-0 w-[28%] max-w-40 origin-top',
      right ? '-right-2 -scale-x-100 scale-y-75' : '-left-1',
    )}>
      <g fill="#174e44" opacity=".58">
        <ellipse cx="23" cy="62" rx="36" ry="8" />
        <ellipse cx="63" cy="46" rx="19" ry="5" />
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M-12 71Q32 78 58 68M73 55Q87 55 90 50M85 88h13M95 84h11" stroke="#daf7c2" strokeWidth="1.5" opacity=".65" />
        <path d="M-8 83Q15 86 29 81M40 98h9M91 34h16" stroke="#b9f4cd" opacity=".44" strokeWidth="2" />
      </g>
      <g fill="#408347">
        <path d="M73 43l11 2c-1 8-37 8-40-1-4-11 36-13 40-3Z" />
        <path d="M39 55l22-3c-7-11-53-9-55 3-1 12 46 15 56 2Z" />
      </g>
      <path fill="#91bb44" d="M72 41l12 2c-3 7-37 7-40-1-3-11 36-13 40-3Z" />
      <path fill="#afc84b" d="M39 53l22-3c-7-11-53-9-55 3-1 12 46 15 56 2Z" />
      <path fill="#dde77e" d="M47 39q10-8 30-3-16-2-30 3M12 51q19-12 39-4-20-5-39 4" />
      <path fill="#23634a" d="M6 62Q3 20 44 2 21 29 12 61M17 63Q26 26 62 25 26 38 22 64M0 59Q-2 32 32-10L7 59" />
      <path d="M13 60Q23 36 42 18M7 51L11 2" stroke="#7a8534" strokeWidth="3.5" />
      <path d="M43 16l9-14 M11 16L12-2" stroke="#804520" strokeWidth="9" strokeLinecap="round" />
      <path d="M41 15l9-14M9 15L10-3" stroke="#dc973c" strokeWidth="3" strokeLinecap="round" />
      <path fill="#6aa53f" d="M6 64Q5 27 25 5 10 31 11 61Q20 41 48 34 27 46 20 63Z" />
      <g fill="#c5d95e">
        <ellipse cx="42" cy="72" rx="4" ry="2.1" /><ellipse cx="50" cy="75" rx="2.8" ry="1.5" />
        <ellipse cx="72" cy="26" rx="5" ry="2.5" /><ellipse cx="83" cy="29" rx="3" ry="2" />
        <ellipse cx="30" cy="100" rx="4" ry="2.2" /><ellipse cx="24" cy="104" rx="2" ry="1.5" />
      </g>
    </svg>
  );
}

export function LeapPondArt({ className, shade = 'top' }: {
  className?: string;
  shade?: 'top' | 'bottom' | 'deep' | 'marsh';
}) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 isolate overflow-hidden bg-[#196254]', className)}>
      <picture>
        <source media={WEB_MEDIA} srcSet={POND_WEB} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={POND_MOBILE} alt="" fetchPriority="high" decoding="async"
          className="absolute inset-0 size-full object-cover object-center saturate-[1.15]" />
      </picture>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_22%,transparent_12%,rgba(6,65,57,0.58)_85%)] dark:bg-[#072f3f]/50" />
      <MarshEdge />
      <MarshEdge right />
      <div className={cn('absolute inset-0',
        shade === 'marsh' && 'bg-[linear-gradient(180deg,transparent_23%,rgba(3,48,42,0.66)_49%,rgba(3,47,49,0.74)_100%)]',
        shade === 'deep' && 'bg-[linear-gradient(180deg,rgba(4,49,42,0.1),rgba(6,53,49,0.78)_31%,rgba(6,42,48,0.52)_100%)]',
        shade === 'top' && 'bg-[#083732]/45',
        shade === 'bottom' && 'bg-gradient-to-t from-[#073934]/60 to-transparent',
      )} />
    </div>
  );
}
