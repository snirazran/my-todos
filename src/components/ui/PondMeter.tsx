import { Icon } from './Icon';
import { cn } from '@/lib/utils';

export function TrainMarker() {
  return (
    <svg aria-hidden viewBox="0 0 36 30" className="h-6 w-8 drop-shadow-sm" stroke="#123431" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M23 12V6h-1V3h8v3h-1v6" fill="#ffca51" />
      <path d="M5 21V6h12v5h10a5 5 0 0 1 5 5v5Z" fill="#70c16a" />
      <path d="M8 8h6v6H8Z" fill="#e2f9ff" />
      <path d="M3 6V3h16v3Zm0 14h29l2 4H3Z" fill="#ffbb40" />
      <circle cx="11" cy="23" r="5" fill="#fff3c2" />
      <circle cx="25" cy="23" r="4" fill="#fff3c2" />
      <path d="M11 23h14" strokeLinecap="round" />
    </svg>
  );
}

/** The marker travels between inset endpoints so it never covers the count. */
export function PondMeter({ fraction, journey = false, boosted = false }: {
  fraction: number;
  journey?: boolean;
  boosted?: boolean;
}) {
  const progress = Math.max(0, Math.min(1, fraction));
  return (
    <span aria-hidden className="relative flex h-6 w-full items-center overflow-clip">
      <span className={cn('relative w-full overflow-hidden rounded-full',
        journey ? 'h-2 bg-white/20 shadow-[inset_0_1px_2px_#082c3280]' : 'h-2.5 bg-primary/15 shadow-[inset_0_1px_2px_#183f2429]')}>
        <span className={cn('absolute inset-0 origin-left rounded-full bg-gradient-to-b motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out',
          !journey ? 'from-[#82cf56] to-[#419146]' : boosted ? 'from-amber-100 to-amber-400' : 'from-[#b5fbf2] to-[#54c9cb]')}
          style={{ transform: `scaleX(${progress})` }} />
        {journey && <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_10px,#0a363c40_10px_12px)]" />}
      </span>
      <span className={cn('absolute', journey ? 'inset-x-4' : 'inset-x-3.5')}>
        <span className="relative block motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out"
          style={{ transform: `translateX(${progress * 100}%)` }}>
          <span className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">
            {journey ? <TrainMarker /> : <Icon name="home" className="size-8 drop-shadow-sm" />}
          </span>
        </span>
      </span>
    </span>
  );
}
