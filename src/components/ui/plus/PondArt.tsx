import { PondLilyPad } from '@/components/auth/FirstPond';

export function LilyPadArt({ className }: { className?: string }) {
  return (
    <svg viewBox="56 66 388 140" className={className} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path fill="#06343a" opacity=".22" d="M66 146Q82 180 194 194C300 204 414 190 435 146Q440 176 368 196C260 214 102 206 66 168Z" />
      <PondLilyPad />
    </svg>
  );
}
