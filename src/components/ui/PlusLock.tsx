import { cn } from '@/lib/utils';

export function PlusLock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <circle cx="12" cy="12" r="12" fill="#3a2700" />
      <path d="M8.6 11V8.7a3.4 3.4 0 0 1 6.8 0V11" fill="none" stroke="#f5c84c" strokeWidth="2.3" strokeLinecap="round" />
      <rect x="6.4" y="10.4" width="11.2" height="8.6" rx="2.3" fill="#f5c84c" />
      <circle cx="12" cy="14.1" r="1.35" fill="#3a2700" />
      <rect x="11.35" y="14.4" width="1.3" height="2.4" rx="0.65" fill="#3a2700" />
    </svg>
  );
}

export function PlusLockTag({ label = 'Plus', className }: { label?: string; className?: string }) {
  return (
    <span
      className={cn(
        'flex h-6 items-center gap-1 rounded-full border-2 border-white bg-[#f5c84c] pl-1 pr-2.5 text-[10.5px] font-black uppercase tracking-[0.06em] text-[#3a2700] shadow-[0_0_0_1.5px_#a87a0e,0_2px_0_1.5px_#a87a0e] dark:border-[#fff6d6]',
        className,
      )}
    >
      <PlusLock className="h-[18px] w-[18px] shrink-0" />
      {label}
    </span>
  );
}
