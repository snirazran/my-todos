import { PondLilyPad } from '@/components/auth/FirstPond';

export function LilyPadArt({ className }: { className?: string }) {
  return (
    <svg viewBox="56 66 388 140" className={className} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path fill="#06343a" opacity=".22" d="M66 146Q82 180 194 194C300 204 414 190 435 146Q440 176 368 196C260 214 102 206 66 168Z" />
      <PondLilyPad />
    </svg>
  );
}

export function LockArt() {
  return (
    <svg viewBox="0 0 116 138" fill="none" aria-hidden>
      <path d="M30 62V40a28 28 0 0 1 56 0v22" stroke="#2b3350" strokeWidth="25" />
      <path d="M30 62V40a28 28 0 0 1 56 0v22" stroke="#cfd7e8" strokeWidth="13" />
      <rect x="7" y="56" width="102" height="76" rx="22" fill="#ffc43a" stroke="#5b2f05" strokeWidth="8" />
      <path d="M18 74q2-9 12-9h56q10 0 12 9" stroke="#fff3bf" strokeWidth="6" strokeLinecap="round" />
      <path d="M58 82a10 10 0 0 1 6 18l3 14H49l3-14a10 10 0 0 1 6-18Z" fill="#5b2f05" />
    </svg>
  );
}
