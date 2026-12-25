import { PondLilyPad } from '@/components/auth/FirstPond';

export function LeapLily({ className, wake = false, shaded = true }: { className?: string; wake?: boolean; shaded?: boolean }) {
  return (
    <svg aria-hidden viewBox="56 60 388 142" className={className} strokeLinecap="round" strokeLinejoin="round">
      <path fill="#06303f" fillOpacity=".24" d="M72 140Q82 176 194 188C300 198 414 184 429 146Q440 176 368 192C260 210 102 200 72 164Z" />
      {wake && (
        <path fill="none" stroke="var(--ripple)" strokeWidth="4" strokeOpacity=".6" d="M66 158C96 188 300 206 392 178" />
      )}
      <PondLilyPad shaded={shaded} />
    </svg>
  );
}
