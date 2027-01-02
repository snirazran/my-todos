'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Icon } from '@/components/ui/Icon';
import { PlacePicker } from '@/components/ui/deferredSheets';
import { PLACE_BY_HREF, usePlacePicker } from '@/lib/places';
import { useAuth } from '@/components/auth/AuthContext';
import useSWR from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useWardrobeBadges } from '@/hooks/useWardrobeBadges';
import { useFriendPondBadge } from '@/hooks/useFriendPondBadge';
import { TRADE_MIN_ITEM_COUNT } from '@/lib/skins/catalog';
import { hapticTick } from '@/lib/haptics';
import { showHomeToday } from '@/lib/homeToday';
import { cn } from '@/lib/utils';
import { useSettled } from '@/lib/settled';
import { useSheetStore } from '@/lib/sheetStore';
import { GiftBadge } from '@/components/ui/GiftBadge';
import { useLeapView } from '@/components/leap/useLeapView';
import { leapChestState } from '@/components/leap/leapCopy';

const NAV_STUCK_MS = 5000;
const badge = 'absolute -top-2 -right-3 flex min-w-5 h-5 items-center justify-center rounded-full border-2 border-background px-1 text-[10px] font-bold text-white shadow-sm animate-in zoom-in duration-300';
const alertBadge = `${badge} bg-rose-500 dark:bg-rose-400 dark:text-rose-950`;
const rewardBadge = `${badge} bg-amber-500 dark:bg-amber-300 dark:text-amber-950`;

export default function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const settled = useSettled();
  const { inventoryBadge, shopGiftReady } = useWardrobeBadges();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const picker = usePlacePicker();

  const pathnameRef = useRef(pathname);
  const stuckTimerRef = useRef<number | null>(null);
  const clearStuckTimer = useCallback(() => {
    if (stuckTimerRef.current === null) return;
    window.clearTimeout(stuckTimerRef.current);
    stuckTimerRef.current = null;
  }, []);
  const watchNavigation = useCallback(
    (href: string) => {
      clearStuckTimer();
      stuckTimerRef.current = window.setTimeout(() => {
        stuckTimerRef.current = null;
        if (pathnameRef.current === href.split('?')[0]) return;
        if (navigator.onLine === false) return;
        // A sheet opened since the tap means the user moved on. Reloading out
        // from under it would throw away whatever they are in the middle of.
        if (useSheetStore.getState().count > 0) return;
        window.location.href = href;
      }, NAV_STUCK_MS);
    },
    [clearStuckTimer],
  );

  useEffect(() => {
    pathnameRef.current = pathname;
    clearStuckTimer();
    setPendingHref(null);
  }, [pathname, clearStuckTimer]);

  useEffect(() => clearStuckTimer, [clearStuckTimer]);

  const { data: questsData } = useSWR<{
    claimableCount?: number;
  }>(
    user ? `/api/quests?view=home&timezone=${encodeURIComponent(timezone)}` : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const questClaimableCount = questsData?.claimableCount ?? 0;

  const { data: friendRequestsData } = useSWR<{ incoming?: { id: string }[] }>(
    user ? '/api/friends/request' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const { data: buddyInvitesData } = useSWR<{ incoming?: unknown[] }>(
    user ? '/api/buddy/invite' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const friendRequestCount =
    (friendRequestsData?.incoming?.length ?? 0) +
    (buddyInvitesData?.incoming?.length ?? 0);

  const friendClaimable = useFriendPondBadge();

  const { data: leapView } = useLeapView(!!user);
  const leapState = leapView?.enabled ? leapChestState(leapView) : null;
  const leapGiftReady = leapState === 'ready' || leapState === 'plusReady';

  if (
    pathname === '/welcome' ||
    pathname === '/try' ||
    pathname === '/fly-catch' ||
    pathname?.startsWith('/vote/') ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/onboarding' ||
    pathname === '/terms' ||
    pathname === '/privacy' ||
    pathname?.startsWith('/auth/') ||
    pathname?.startsWith('/admin')
  ) return null;

  const navItems = [
    {
      href: '/',
      label: 'Today',
      iconName: 'home' as const,
    },
    {
      href: '/quests',
      label: 'Quests',
      iconName: 'quests' as const,
      protected: true,
    },
    {
      href: '/leap',
      label: 'Leap',
      iconName: 'leap' as const,
      protected: true,
    },
    {
      href: '/shop',
      label: 'Shop',
      iconName: 'store' as const,
      protected: true,
    },
    {
      href: '/friends',
      label: 'Friends',
      iconName: 'community' as const,
      protected: true,
    },
    {
      href: '/wardrobe',
      label: 'Closet',
      iconName: 'wardrobe' as const,
      protected: true,
    },
  ];

  return (
    <>
      <nav
        data-app-bottom-nav
        className="fixed bottom-0 left-0 z-50 w-full bg-background dark:shadow-[0_-1px_0_hsl(var(--border)/0.65)] md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-6 h-[76px] py-2.5">
          {navItems.map((item) => {
            const target = item.protected && !user ? '/login' : item.href;
            const place = target === item.href ? PLACE_BY_HREF[item.href] : undefined;
            const isPicking = !!place && picker.target?.place === place;
            const isActive = picker.target ? isPicking : (pendingHref ?? pathname) === item.href;
            const isPending = pendingHref === item.href && pathname !== item.href;

            const content = (
              <div className={`flex flex-col items-center gap-0.5 px-[clamp(8px,calc(3.6vw-3.5px),12px)] py-1 rounded-2xl transition-colors ${isActive ? 'bg-primary/10' : ''}`}>
                <div
                  data-inventory-target={item.href === '/wardrobe' ? '' : undefined}
                  className={cn('relative', isPending && 'animate-pulse [animation-delay:250ms]')}
                >
                  <Icon
                    name={item.iconName}
                    label={item.label}
                    className={cn('w-9 h-9', item.label === 'Friends' && 'scale-125')}
                  />
                  {item.href === '/wardrobe' && inventoryBadge > 0 ? (
                    <span className={alertBadge}>
                      {inventoryBadge > 9 ? '9+' : inventoryBadge}
                    </span>
                  ) : null}
                  {item.href === '/shop' && shopGiftReady ? (
                    <GiftBadge className="absolute -top-1.5 -right-2 animate-in zoom-in duration-300" />
                  ) : null}
                  {item.label === 'Quests' && questClaimableCount > 0 ? (
                    <span className={rewardBadge}>
                      {questClaimableCount > 99 ? '99+' : questClaimableCount}
                    </span>
                  ) : null}
                  {item.href === '/leap' && leapGiftReady ? (
                    <span className={rewardBadge}>
                      1
                    </span>
                  ) : null}
                  {item.label === 'Friends' && friendClaimable > 0 ? (
                    <span className={rewardBadge}>
                      {friendClaimable > 9 ? '9+' : friendClaimable}
                    </span>
                  ) : item.label === 'Friends' && friendRequestCount > 0 ? (
                    <span className={alertBadge}>
                      {friendRequestCount > 9 ? '9+' : friendRequestCount}
                    </span>
                  ) : null}
                </div>
                <span className={`text-[10px] font-bold ${isActive ? 'text-primary' : ''}`}>{item.label}</span>
              </div>
            );

            return (
              <Link
                key={item.href}
                href={target}
                prefetch={settled}
                aria-haspopup={place ? 'dialog' : undefined}
                aria-expanded={place ? isPicking : undefined}
                onClick={(event) => {
                  hapticTick();
                  if (picker.ask(event, place)) return;
                  if (pathname !== target) watchNavigation(target);
                  else if (target === '/') showHomeToday();
                  if (target === item.href && pathname !== item.href) {
                    setPendingHref(item.href);
                  }
                }}
                className={`flex flex-col items-center justify-center w-full h-full transition-[color,transform] active:scale-95 ${
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </nav>
      <PlacePicker
        open={!!picker.target}
        target={picker.target}
        onClose={picker.close}
        onPick={(href) => {
          picker.close();
          const path = href.split('?')[0];
          if (pathname !== path) {
            watchNavigation(href);
            setPendingHref(path);
          }
          router.push(href);
        }}
      />
    </>
  );
}

