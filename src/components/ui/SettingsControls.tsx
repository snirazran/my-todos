'use client';

import type { ReactNode } from 'react';
import { ChevronRight, Pencil } from 'lucide-react';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { cn } from '@/lib/utils';
import { FrogSnapshot } from './FrogSnapshot';
import { SwitchThumb } from './switch';
import { HOME_CARD_SURFACE } from './taskSurfaces';

export function ProfileButton({
  displayName,
  frogName,
  isPremium,
  onClick,
  compact = false,
  active = false,
}: {
  displayName: string;
  frogName: string;
  isPremium: boolean;
  onClick: () => void;
  compact?: boolean;
  active?: boolean;
}) {
  const { indices } = useWardrobeIndices(true);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Edit profile"
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex w-full items-center overflow-hidden bg-[#e3f6df] text-left text-[#193c27] dark:bg-[#193c32] dark:text-foreground',
        'focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-primary',
        compact ? 'min-h-24 rounded-2xl pl-3' : 'min-h-[108px] pl-4',
        active && 'ring-2 ring-inset ring-primary',
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-[72%] max-w-[300px] bg-[url('/pond/pond-scene.webp')] bg-cover bg-[center_31%] [mask-image:linear-gradient(to_right,transparent_6%,black_80%)] dark:brightness-[0.55]"
      />
      <span className="relative min-w-0 flex-1 py-3">
        <span className={cn(
          'flex items-baseline font-black leading-tight tracking-tight',
          compact ? 'gap-1 text-base' : 'gap-1.5 text-[22px] narrow:text-lg',
        )}>
          <span className="truncate">{displayName}</span>
          <span className="text-primary">&amp;</span>
          <span className="truncate">{frogName}</span>
        </span>
        <span className="mt-2 flex items-center gap-1.5">
          <span className={cn(
            'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-card font-bold text-primary shadow-[0_2px_0_hsl(var(--primary)/0.25)]',
            'transition-[transform,box-shadow] group-hover:shadow-[0_3px_0_hsl(var(--primary)/0.35)] group-active:translate-y-0.5 group-active:shadow-none motion-reduce:transition-none',
            compact ? 'h-8 px-2 text-xs' : 'h-9 px-3 text-[13px] narrow:px-2',
          )}>
            <Pencil aria-hidden size={14} strokeWidth={2.5} className={compact && isPremium ? 'hidden' : undefined} />
            Edit profile
          </span>
          {isPremium && (
            <span className="plus-club-chip rounded-lg px-1.5 py-1 text-[11px] leading-none">Plus</span>
          )}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          'pointer-events-none relative shrink-0 select-none',
          compact ? 'mr-1 h-[92px] w-[94px]' : 'mr-2.5 h-[108px] w-[156px] narrow:mr-1 narrow:w-32',
        )}
      >
        <span className="absolute inset-x-0 -bottom-1.5 aspect-[3/2] narrow:bottom-0 md:bottom-0 bg-[url('/pond/first-lily.webp')] bg-contain bg-no-repeat">
          <span className="absolute inset-x-1/4 top-[60%] h-[7%] rounded-full bg-[#345719]/50 blur-[2px]" />
          <span className="absolute bottom-[36%] left-1/2 -translate-x-1/2">
            <FrogSnapshot indices={indices} width={compact ? 80 : 96} height={compact ? 90 : 108} />
          </span>
        </span>
      </span>
    </button>
  );
}

// Match the green fills and grey outlines of the app's illustrated shortcut icons.
export function SettingsIcon({ name }: { name: 'bell' | 'integrations' | 'preferences' | 'moon' | 'eye' | 'streak' }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" className="size-full" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" stroke="#6C6C6C" fill="white">
      {name === 'bell' && (
        <>
          <circle cx="18" cy="26" r="4.5" fill="#70B548" stroke="#1F621C" />
          <path d="M16 8V6a2 2 0 0 1 4 0v2" />
          <path d="M6 23c3-3 3-5 3.5-9a8.6 8.6 0 0 1 17 0c.5 4 .5 6 3.5 9 1 1.2.4 3-1.5 3h-21C5.6 26 5 24.2 6 23Z" />
          <path d="M13.5 16q.2-4 4-5" fill="none" stroke="#70B548" strokeWidth="2.4" />
        </>
      )}
      {name === 'integrations' && (
        <>
          <rect x="5" y="7" width="10" height="10" rx="3" />
          <rect x="5" y="20" width="10" height="10" rx="3" />
          <rect x="18" y="20" width="10" height="10" rx="3" />
          <rect x="20" y="5" width="10" height="10" rx="3" transform="rotate(16 25 10)" fill="#70B548" stroke="#1F621C" />
        </>
      )}
      {name === 'preferences' && (
        <>
          <path d="M5 10h26M5 18h26M5 26h26" />
          <circle cx="13" cy="10" r="3.6" />
          <circle cx="24" cy="18" r="3.6" fill="#70B548" stroke="#1F621C" />
          <circle cx="15" cy="26" r="3.6" />
        </>
      )}
      {name === 'moon' && (
        <>
          <path d="M15 5C8 6.5 4 12 4 18.5a13.5 13.5 0 0 0 26 5C18 26 10 16 15 5Z" />
          <path d="M25 4Q26 9 31 10Q26 11 25 16Q24 11 19 10Q24 9 25 4Z" fill="#70B548" stroke="#1F621C" strokeWidth="1.2" />
        </>
      )}
      {name === 'eye' && (
        <>
          <path d="M3 18C10 5 26 5 33 18C26 31 10 31 3 18Z" />
          <circle cx="18" cy="18" r="6" fill="#70B548" stroke="none" />
          <circle cx="18" cy="18" r="2.7" fill="#1F621C" stroke="none" />
        </>
      )}
      {name === 'streak' && (
        <>
          <path d="M17 3C17 10 10 13 13 19Q9 18 9 13C2 22 8 32 18 32C30 32 33 20 26 12Q26 15 23 16C24 10 21 6 17 3Z" />
          <path d="M18 17C18 20 13 21 13 24.5a5 5 0 0 0 10 0Q23 21 18 17Z" fill="#F59A42" stroke="none" />
        </>
      )}
    </svg>
  );
}

export function MenuSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 px-1">
        <h3 className="min-w-0 break-words text-[17px] font-black tracking-tight">{title}</h3>
        {hint && <span className="text-xs font-semibold text-muted-foreground">{hint}</span>}
      </div>
      <div className={cn(HOME_CARD_SURFACE, 'divide-y divide-border/60 overflow-hidden')}>
        {children}
      </div>
    </section>
  );
}

export function MenuValue({ children, enabled }: { children: ReactNode; enabled?: boolean }) {
  return (
    <span className={cn('max-w-[44%] text-right text-[13px] font-bold', enabled ? 'text-primary' : 'text-muted-foreground')}>
      {children}
    </span>
  );
}

export function MenuRow({
  icon,
  label,
  description,
  trailing,
  onClick,
  checked,
  ariaLabel,
  busy,
}: {
  icon: ReactNode;
  label: string;
  description?: string;
  trailing?: ReactNode;
  onClick: () => void;
  checked?: boolean;
  ariaLabel?: string;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={busy ? undefined : onClick}
      aria-busy={busy}
      aria-disabled={busy || undefined}
      role={checked === undefined ? undefined : 'switch'}
      aria-checked={checked}
      aria-label={ariaLabel}
      className="group flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-primary/5 focus-visible:bg-primary/5 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-primary active:bg-primary/10 narrow:gap-2 narrow:px-3"
    >
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center [&>svg]:shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-tight [overflow-wrap:anywhere]">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[12.5px] font-semibold leading-snug text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      {checked === undefined ? (
        <>
          {trailing}
          <ChevronRight aria-hidden className="size-[18px] shrink-0 text-muted-foreground group-hover:text-primary" strokeWidth={2.5} />
        </>
      ) : (
        trailing ?? <SwitchThumb checked={checked} />
      )}
    </button>
  );
}
