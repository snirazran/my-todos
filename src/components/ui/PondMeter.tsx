import { Icon } from './Icon';
import { cn } from '@/lib/utils';

export function TrainMarker({ className = 'h-6 w-8' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className={className} fill="white" stroke="#6C6C6C" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 12V6H29V12" />
      <path d="M5 21V6H17V11H26Q32 11 32 17V21Z" />
      <rect x="8" y="9" width="6" height="6" rx="1.5" fill="#70B548" stroke="none" />
      <path d="M3 6V4Q3 2 5 2H17Q19 2 19 4V6ZM22 6V3H30V6Z" fill="#70B548" stroke="#1F621C" />
      <path d="M3 21H33" />
      <g stroke="#1F621C" fill="#70B548">
        <circle cx="11" cy="23" r="5" />
        <circle cx="25" cy="23" r="4" />
      </g>
    </svg>
  );
}

/** Keep the train centered on the fill, clamping only when its edges would clip. */
export function PondMeter({ fraction, journey = false, boosted = false }: {
  fraction: number;
  journey?: boolean;
  boosted?: boolean;
}) {
  const progress = Math.max(0, Math.min(1, fraction));
  const position = `${progress * 100}%`;
  return (
    <span aria-hidden className="relative flex h-6 w-full items-center overflow-clip">
      <span className={cn('relative w-full overflow-hidden rounded-full',
        journey ? 'h-2 bg-white/20 shadow-[inset_0_1px_2px_#082c3280]' : 'h-2.5 bg-primary/15 shadow-[inset_0_1px_2px_#183f2429]')}>
        <span className={cn('absolute inset-0 origin-left rounded-full bg-gradient-to-b motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out',
          !journey ? 'from-[#82cf56] to-[#419146]' : boosted ? 'from-amber-100 to-amber-400' : 'from-[#b5fbf2] to-[#54c9cb]')}
          style={{ transform: `scaleX(${progress})` }} />
        {journey && <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_10px,#0a363c40_10px_12px)]" />}
      </span>
      <span className={cn('absolute', journey ? 'inset-x-0' : 'inset-x-3.5')}>
        <span className="relative block motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out"
          style={{ transform: `translateX(${journey ? `clamp(14px, ${position}, 100% - 14px)` : position})` }}>
          <span className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">
            {journey ? <TrainMarker /> : <Icon name="home" className="size-8 drop-shadow-sm" />}
          </span>
        </span>
      </span>
    </span>
  );
}
