import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';

export function seasonTileTone(lane: 'free' | 'plus') {
  return lane === 'plus'
    ? 'border-[#f2c75c] bg-gradient-to-b from-[#fff7df] to-[#ffe9ad] shadow-[0_4px_0_#e0b043] dark:border-amber-400/50 dark:from-amber-400/20 dark:to-amber-500/10 dark:shadow-[0_4px_0_rgba(180,120,20,0.5)]'
    : 'border-[#bcd9a9] bg-gradient-to-b from-[#f3faee] to-[#dcedcf] shadow-[0_4px_0_#a9cb93] dark:border-white/15 dark:from-white/[0.09] dark:to-white/[0.04] dark:shadow-[0_4px_0_rgba(0,0,0,0.4)]';
}

export function SeasonLanePill({
  lane,
  isPremium = false,
  onUpgrade,
}: {
  lane: 'free' | 'plus';
  isPremium?: boolean;
  onUpgrade?: () => void;
}) {
  if (lane === 'free') {
    return (
      <span className="inline-flex h-8 items-center rounded-[11px] bg-[var(--season-accent)] px-4 text-[15px] font-black text-[var(--season-on-accent)] ring-[3px] ring-white">
        Free
      </span>
    );
  }
  const className = 'relative isolate inline-flex h-8 items-center px-0 text-[15px] font-black text-[#3a2700]';
  const content = (
    <>
      <svg aria-hidden viewBox="0 0 124 32" className="absolute left-1/2 top-0 -z-20 h-8 w-[124px] -translate-x-1/2 overflow-visible" stroke="#fff" strokeWidth="3" strokeLinejoin="round" fill="#dc9a2c">
        <path d="M34 6H4l8 10-8 10h30zM90 6h30l-8 10 8 10H90z" />
      </svg>
      <span className="inline-flex h-8 items-center gap-1 rounded-[11px] bg-[#f5c84c] pl-1.5 pr-3 ring-[3px] ring-white">
        <Icon name="frogPlus" className="size-7 shrink-0" />
        Plus
      </span>
    </>
  );
  return !isPremium && onUpgrade ? (
    <button
      type="button"
      onClick={onUpgrade}
      aria-label="Unlock the Plus reward track"
      className={cn(className, 'touch-manipulation transition-transform after:absolute after:-inset-2 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--season-band)]')}
    >
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
  );
}
