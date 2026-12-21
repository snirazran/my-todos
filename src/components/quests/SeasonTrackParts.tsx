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
      <span className="inline-flex h-9 items-center rounded-[12px] bg-[#e3efdb] px-4 text-[13px] font-black text-[#2f6b1f] dark:bg-white/[0.07] dark:text-foreground/80">
        Free
      </span>
    );
  }
  const className =
    'inline-flex h-9 items-center gap-1 rounded-[12px] bg-[#fff1c7] pl-1 pr-3.5 text-[13px] font-black text-[#7a5410] dark:bg-amber-400/15 dark:text-amber-200';
  const content = (
    <>
      <Icon name="frogPlus" className="-my-1 h-8 w-8 shrink-0" />
      Plus
    </>
  );
  return !isPremium && onUpgrade ? (
    <button
      type="button"
      onClick={onUpgrade}
      aria-label="Unlock the Plus reward track"
      className={cn(
        className,
        'touch-manipulation transition-colors hover:bg-[#ffe9a8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
      )}
    >
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
  );
}
