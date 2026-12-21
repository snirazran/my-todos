import { cn } from '@/lib/utils';
import Fly from './fly';

export function GiftBadge({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Free flies ready to claim"
      className={cn('pointer-events-none grid size-6 place-items-center rounded-full bg-[#ffdb64] shadow-[inset_0_-2px_0_#e7a837] ring-2 ring-background', className)}
    >
      <Fly className="absolute" size={30} y={-4} oversample={2} paused interactive={false} />
    </span>
  );
}
