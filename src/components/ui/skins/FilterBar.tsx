'use client';

import React, { useRef } from 'react';
import {
  Sparkles,
  Paintbrush,
  Crown,
  Shirt,
  Hand,
  Gift,
  Heart,
  Image as ImageIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type FilterCategory =
  | 'all'
  | 'container'
  | 'skin'
  | 'hat'
  | 'body'
  | 'held'
  | 'background'
  | 'looks';

const CATEGORY_CONFIG: Record<
  FilterCategory,
  { label: string; icon: React.ReactNode }
> = {
  all: { label: 'All', icon: <Sparkles className="w-5 h-5" /> },
  container: { label: 'Packs', icon: <Gift className="w-5 h-5" /> },
  skin: { label: 'Skins', icon: <Paintbrush className="w-5 h-5" /> },
  hat: { label: 'Hats', icon: <Crown className="w-5 h-5" /> },
  body: { label: 'Body', icon: <Shirt className="w-5 h-5" /> },
  held: { label: 'Held', icon: <Hand className="w-5 h-5" /> },
  background: { label: 'Backgrounds', icon: <ImageIcon className="w-5 h-5" /> },
  looks: { label: 'Outfits', icon: <Heart className="w-5 h-5" /> },
};

export interface FilterOption {
  id: string;
  label: string;
  icon: React.ReactNode;
  hint?: string;
}

export function FilterBar({
  active,
  onChange,
  badges,
  options,
  badgeClassName,
  fallbackBadges,
  fallbackBadgeClassName,
  centerActiveOnMount = true,
  compact = false,
}: {
  active: string;
  onChange: (s: any) => void;
  badges?: Partial<Record<string, number>>;
  options?: FilterOption[];
  badgeClassName?: string;
  fallbackBadges?: Partial<Record<string, number>>;
  fallbackBadgeClassName?: string;
  centerActiveOnMount?: boolean;
  compact?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Drag Logic Refs (No re-renders!)
  const isDown = useRef(false);
  const startX = useRef(0);
  const scrollLeft = useRef(0);
  const isDragging = useRef(false);

  // Use provided options or default categories (mapped to FilterOption format)
  const displayOptions: FilterOption[] = options ?? [
    {
      id: 'all',
      label: CATEGORY_CONFIG.all.label,
      icon: CATEGORY_CONFIG.all.icon,
    },
    {
      id: 'container',
      label: CATEGORY_CONFIG.container.label,
      icon: CATEGORY_CONFIG.container.icon,
    },
    {
      id: 'skin',
      label: CATEGORY_CONFIG.skin.label,
      icon: CATEGORY_CONFIG.skin.icon,
    },
    {
      id: 'hat',
      label: CATEGORY_CONFIG.hat.label,
      icon: CATEGORY_CONFIG.hat.icon,
    },
    {
      id: 'body',
      label: CATEGORY_CONFIG.body.label,
      icon: CATEGORY_CONFIG.body.icon,
    },
    {
      id: 'held',
      label: CATEGORY_CONFIG.held.label,
      icon: CATEGORY_CONFIG.held.icon,
    },
  ];

  /* --- Mouse Event Handlers (Desktop Drag) --- */

  const onMouseDown = (e: React.MouseEvent) => {
    if (!scrollRef.current) return;
    isDown.current = true;
    isDragging.current = false; // Reset drag status
    startX.current = e.pageX - scrollRef.current.offsetLeft;
    scrollLeft.current = scrollRef.current.scrollLeft;
  };

  const onMouseLeave = () => {
    isDown.current = false;
    isDragging.current = false;
  };

  const onMouseUp = () => {
    isDown.current = false;
    // We don't reset isDragging immediately here,
    // so the onClick handler has time to check it.
    setTimeout(() => {
      isDragging.current = false;
    }, 0);
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDown.current || !scrollRef.current) return;

    e.preventDefault();
    const x = e.pageX - scrollRef.current.offsetLeft;

    // 1. Calculate distance moved
    const walk = (x - startX.current) * 1; // 1:1 Speed (Fixed "Too Fast")

    // 2. Threshold Check (Fixed "Can't Click")
    // Only count as dragging if moved more than 5 pixels
    if (Math.abs(x - startX.current) > 5) {
      isDragging.current = true;
      scrollRef.current.scrollLeft = scrollLeft.current - walk;
    }
  };

  // Auto-scroll to active item on load
  const mountedRef = useRef(false);
  React.useEffect(() => {
    const firstRun = !mountedRef.current;
    mountedRef.current = true;
    if (firstRun && !centerActiveOnMount) return;
    if (scrollRef.current) {
      const activeEl = scrollRef.current.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center',
        });
      }
    }
  }, [active, centerActiveOnMount]);

  return (
    <div className="relative w-full group">
      <div
        ref={scrollRef}
        // Bind Mouse Events
        onMouseDown={onMouseDown}
        onMouseLeave={onMouseLeave}
        onMouseUp={onMouseUp}
        onMouseMove={onMouseMove}
        className={cn(
          // Layout
          'flex items-center gap-2 overflow-x-auto',
          // Mobile Layout (Full Bleed)
          '-mx-4 px-4 w-[calc(100%+2rem)] md:mx-0 md:px-0 md:w-full md:pr-8',
          '[mask-image:linear-gradient(to_right,transparent,#000_1rem,#000_calc(100%-1.5rem),transparent)]',
          'md:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)]',
          // Scroll & Interaction
          'pt-1 pb-2 touch-pan-x cursor-grab active:cursor-grabbing',
          // Hide Scrollbars
          'no-scrollbar',
        )}
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        <style jsx>{`
          div::-webkit-scrollbar {
            display: none;
          }
        `}</style>

        {displayOptions.map((opt) => {
          const isActive = active === opt.id;
          const showLabel = !compact || isActive;
          const badgeCount = badges?.[opt.id] ?? 0;
          const fallbackCount = fallbackBadges?.[opt.id] ?? 0;

          return (
            <button
              key={opt.id}
              data-hint={opt.hint}
              data-active={isActive}
              // The Click Guard
              onClick={(e) => {
                if (isDragging.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  return;
                }
                onChange(opt.id);
              }}
              aria-pressed={isActive}
              title={showLabel ? undefined : opt.label}
              className={cn(
                'relative flex h-10 flex-none select-none items-center justify-center gap-1.5 rounded-full border transition-colors duration-150',
                showLabel ? 'px-3.5' : 'w-10 px-0',
                'whitespace-nowrap text-[13px] font-black',
                isActive
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border/60 bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground',
              )}
            >
              <span
                className={cn(
                  'flex shrink-0',
                  compact ? '[&>svg]:h-6 [&>svg]:w-6' : '[&>svg]:h-4 [&>svg]:w-4',
                  compact && isActive && 'chip-pop',
                )}
                aria-hidden
              >
                {opt.icon}
              </span>
              <span
                className={cn(
                  !showLabel && 'sr-only',
                  compact && isActive && 'chip-label-in',
                )}
              >
                {opt.label}
              </span>
              {badgeCount > 0 ? (
                <span className={cn("absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center text-[10px] font-bold rounded-full border-2 border-background shadow-sm animate-in zoom-in", badgeClassName || "text-white dark:bg-rose-400 dark:text-rose-950 bg-rose-500")}>
                  {badgeCount}
                </span>
              ) : fallbackCount > 0 ? (
                <span className={cn("absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center text-[10px] font-bold rounded-full border-2 border-background shadow-sm", fallbackBadgeClassName || "text-white bg-muted-foreground/50")}>
                  {fallbackCount}
                </span>
              ) : null}
            </button>
          );
        })}

        {/* Spacer for mobile padding */}
        <div className="flex-none w-2 md:hidden" />
      </div>
    </div>
  );
}
