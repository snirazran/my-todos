// components/SiteHeader.tsx
'use client';

import { PondWordmark } from '@/components/ui/PondWordmark';
import { useMemoryAlbum } from '@/lib/friends/memoryAlbum';
import { plusTrialOffered } from '@/lib/plus/trialOffer';
import { NotificationPreferences } from './NotificationPreferences';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthContext';
import { useReport, useWeek } from '@/components/insights/useReport';
import { usePathname, useRouter } from 'next/navigation';
import {
  LogIn,
  LogOut,
} from 'lucide-react';
import { TRADE_MIN_ITEM_COUNT } from '@/lib/skins/catalog';
import { Icon } from '@/components/ui/Icon';
import { showHomeToday } from '@/lib/homeToday';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { CloseButton } from './CloseButton';
import { HOME_CARD_SURFACE } from './taskSurfaces';
import {
  MenuRow,
  MenuSection,
  MenuValue,
  ProfileButton,
  SettingsIcon,
} from './SettingsControls';
import { SwitchThumb } from './switch';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import {
  useRouteHistory,
  WardrobeMobileChrome,
} from '@/components/ui/skins/WardrobeMobileChrome';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { useUIStore } from '@/lib/uiStore';
import { WEEK_START_LABEL, type WeekStartDay } from '@/lib/weekStart';
import { clearSessionCookie } from '@/lib/authCookie';
import { signOutNativeGoogle } from '@/lib/googleAuth';
import { signOutNativeApple } from '@/lib/appleAuth';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { useInventory } from '@/hooks/useInventory';
import { useFriendPondBadge } from '@/hooks/useFriendPondBadge';
import { useCalendarConnections } from '@/hooks/useCalendarSync';
import { useAiConnections } from '@/hooks/useAiConnections';
import { deferred } from '@/lib/deferred';
import {
  SkinRotationRow,
  StyleShuffleHeaderButton,
} from '@/components/ui/SkinRotation';
import { openStyleShuffle } from '@/lib/skins/styleShuffleClient';
import { PlacePicker, PlusUpgradeModal } from '@/components/ui/deferredSheets';
import { PLACE_BY_HREF, usePlacePicker } from '@/lib/places';
import { useWardrobeBadges } from '@/hooks/useWardrobeBadges';
import useSWR, { mutate as swrMutate } from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import {
  motion,
  AnimatePresence,
  useAnimationControls,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import { ShieldCheck, Tags } from 'lucide-react';
import { openPrivacyOptions, privacyOptionsAvailable, subscribeAdConsent } from '@/lib/ads';
import { ThornHopIcon } from '@/components/fly-game/ThornHopIcon';
import { FlyCounter } from '@/components/ui/FlyCounter';
import { HEADER_CONTROL_ICON_BUTTON, MobileHeaderActions } from '@/components/ui/MobileHeaderActions';
import { JournalComposer } from '@/components/journal/JournalComposer';
import { JournalIcon } from '@/components/journal/JournalIcons';
import { roomButton, RoomJournalIcon, RoomMenuIcon } from '@/components/room/RoomControls';
import { StreakChip } from '@/components/ui/streak/StreakChip';
import { cn } from '@/lib/utils';

const IntegrationsPanel = deferred(() => import('@/components/ui/CalendarSyncSection').then((m) => m.default));
const CurrencyShop = deferred(() => import('./shop/CurrencyShop').then((m) => m.CurrencyShop), { host: true, priority: 3 });
const JournalPanel = deferred(() => import('@/components/journal/JournalPanel').then((m) => m.JournalPanel));
const CommunityPanel = deferred(() => import('@/components/ui/CommunityModal').then((m) => m.CommunityPanel));
const HelpCenterPanel = deferred(() => import('@/components/ui/HelpCenter').then((m) => m.HelpCenterPanel));
const ContactPanel = deferred(() => import('@/components/ui/HelpCenter').then((m) => m.ContactPanel));
const InviteFriendsModal = deferred(() => import('@/components/ui/InviteFriendsModal').then((m) => m.InviteFriendsModal));
const ProfilePanel = deferred(() => import('@/components/ui/ProfileModal').then((m) => m.ProfilePanel), { priority: 3 });
const PlusMembershipSheet = deferred(() => import('@/components/ui/PlusMembershipSheet').then((m) => m.PlusMembershipSheet));

export default function SiteHeader() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  useRouteHistory();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  useEffect(() => setPendingHref(null), [pathname]);
  const {
    isWardrobeStuck,
    wardrobeTab,
    openFlyShop,
  } = useUIStore();
  const picker = usePlacePicker();
  const { inventoryBadge, shopGiftReady } = useWardrobeBadges();
  const { data: inventoryData } = useInventory(!!user, true);
  const flyBalance = inventoryData?.wardrobe?.flies;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const { data: questsData } = useSWR<{
    claimableCount?: number;
    activeCount?: number;
  }>(
    user ? `/api/quests?view=home&timezone=${encodeURIComponent(timezone)}` : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const questClaimableCount = questsData?.claimableCount ?? 0;

  const friendClaimable = useFriendPondBadge();
  const { data: buddyInvitesData } = useSWR<{ incoming?: unknown[] }>(
    user ? '/api/buddy/invite' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const { data: friendRequestsData } = useSWR<{ incoming?: unknown[] }>(
    user ? '/api/friends/request' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const friendAlerts =
    (buddyInvitesData?.incoming?.length ?? 0) +
    (friendRequestsData?.incoming?.length ?? 0);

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

  const isStagePage = pathname === '/wardrobe' || pathname === '/shop';

  // Desktop keeps a full header. Mobile only gets lightweight home-page controls.
  if (pathname === '/onboarding' || pathname === '/welcome' || pathname === '/try' || pathname === '/fly-catch' || pathname?.startsWith('/vote/') || pathname === '/login' || pathname?.startsWith('/auth/') || pathname?.startsWith('/admin')) return null;

  return (
    <>
      {pathname === '/wardrobe' && <WardrobeMobileChrome />}
      <header
        data-app-site-header
        className={cn(
          'absolute inset-x-0 top-0 z-[90] hidden w-full h-16 bg-background/95 backdrop-blur-xl md:block',
          pathname !== '/insights' &&
            !pathname?.startsWith('/admin') &&
            !(isStagePage && isWardrobeStuck) &&
            !(pathname === '/wardrobe' && wardrobeTab === 'trade') &&
            'shadow-lg shadow-black/5 dark:shadow-black/20',
        )}
      >
      <div className="flex items-center justify-between h-full gap-4 px-6 py-3 mx-auto max-w-7xl md:px-10">
        {/* ג”€ג”€ג”€ג”€ג”€ג”€ג”€ג”€ג”€ Logo ג”€ג”€ג”€ג”€ג”€ג”€ג”€ג”€ג”€ */}
        <Link
          href="/"
          className="relative inline-flex items-center gap-2 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg shrink-0"
        >
          <PondWordmark className="w-[108px] text-primary transition-opacity group-hover:opacity-90" />
        </Link>

        <CurrencyShop />

        <nav
          aria-label="Main"
          className="hidden md:flex flex-1 min-w-0 items-center justify-center gap-0.5 xl:gap-1"
        >
          {navItems.map((item) => {
            const href = item.protected && !user ? '/login' : item.href;
            const place = href === item.href ? PLACE_BY_HREF[item.href] : undefined;
            const isPicking = !!place && picker.target?.place === place;
            const isActive = picker.target ? isPicking : (pendingHref ?? pathname) === item.href;
            const badge: { count: number; tone: string; gift?: boolean } | null =
              item.href === '/wardrobe' && inventoryBadge > 0
                ? { count: inventoryBadge, tone: 'bg-rose-500' }
                : item.href === '/shop' && shopGiftReady
                  ? { count: 1, tone: 'bg-amber-500', gift: true }
                  : item.label === 'Quests' && questClaimableCount > 0
                  ? { count: questClaimableCount, tone: 'bg-amber-500' }
                  : item.label === 'Friends' && friendAlerts > 0
                    ? { count: friendAlerts, tone: 'bg-rose-500' }
                    : item.label === 'Friends' && friendClaimable > 0
                      ? { count: friendClaimable, tone: 'bg-amber-500' }
                      : null;

            return (
              <Link
                key={item.label}
                href={href}
                prefetch={true}
                aria-haspopup={place ? 'dialog' : undefined}
                aria-expanded={place ? isPicking : undefined}
                onClick={(event) => {
                  if (picker.ask(event, place)) return;
                  if (href === '/' && pathname === '/') showHomeToday();
                  if (href === item.href && pathname !== item.href) {
                    setPendingHref(item.href);
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                title={item.label}
                className={cn(
                  'group relative flex items-center gap-2 rounded-full px-2.5 py-1.5 text-sm font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 xl:px-3.5',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="site-header-active-tab"
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-primary/10 ring-1 ring-primary/15"
                    transition={{ type: 'spring', stiffness: 520, damping: 40 }}
                  />
                ) : null}
                <span
                  className="relative"
                  data-inventory-target={item.href === '/wardrobe' ? '' : undefined}
                >
                  <Icon
                    name={item.iconName}
                    label={item.label}
                    className={cn(
                      'h-8 w-8 transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95',
                      item.label === 'Friends' && 'scale-125 group-hover:scale-125',
                    )}
                  />
                  {badge?.gift ? (
                    <GiftBadge className="absolute -right-2.5 -top-2.5 h-[22px] w-[22px]" />
                  ) : badge ? (
                    <span
                      className={cn(
                        'absolute -right-1.5 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-black leading-none text-white ring-2 ring-background',
                        badge.tone,
                      )}
                      aria-label={`${badge.count} new`}
                    >
                      {badge.count > 9 ? (
                        '9+'
                      ) : (
                        badge.count
                      )}
                    </span>
                  ) : null}
                </span>
                <span className={cn('relative hidden xl:inline', pendingHref === item.href && 'animate-pulse')}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user &&
            flyBalance !== undefined &&
            (pathname === '/' || isStagePage || pathname === '/friends') && (
              <StyleShuffleHeaderButton className="hover:bg-muted" />
            )}

          {user && flyBalance !== undefined && (
            <>
              <StreakChip variant="desktop" />
              <FlyCounter
                balance={flyBalance}
                variant="desktop"
                onClick={() => openFlyShop()}
                showGoal
                flyTarget
              />
              <span aria-hidden className="mx-0.5 h-7 w-px bg-border" />
            </>
          )}

          <RightActions
            user={user}
            loading={loading}
            onSignIn={() => router.push('/login')}
            onSignOut={() => window.location.replace('/login')}
          />
        </div>
        <style jsx>{`
          @keyframes float {
            0%,
            100% {
              transform: translateY(0);
            }
            50% {
              transform: translateY(-4px);
            }
          }
        `}</style>
      </div>
      </header>
      <PlacePicker
        open={!!picker.target}
        target={picker.target}
        onClose={picker.close}
        onPick={(href) => {
          picker.close();
          const path = href.split('?')[0];
          if (pathname !== path) setPendingHref(path);
          router.push(href);
        }}
      />
    </>
  );
}

// ג”€ג”€ג”€ Sub-Components ג”€ג”€ג”€

import {
  X,
  Settings,
  CloudUpload,
  BellRing,
  HelpCircle,
  AlertTriangle,
  ChevronLeft,
  Vibrate,
  Volume2,
} from 'lucide-react';
import {
  useHapticsEnabled,
  setHapticsEnabled,
  hapticImpact,
} from '@/lib/haptics';
import {
  useCatchSoundsEnabled,
  setCatchSoundsEnabled,
  primeCatchSounds,
  playPop,
} from '@/lib/catchSounds';
import { useTheme } from 'next-themes';
import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { auth } from '@/lib/firebase';
import { signOut } from 'firebase/auth';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import type { ProfileData } from '@/components/ui/ProfileModal';
import { fetchPlusPreview, previewCacheKey, usePlusPreview } from '@/hooks/usePlusPreview';
import { previewDaysLeft } from '@/lib/plus/preview';
import { useFrogodoroUiStore } from '@/lib/frogodoroUiStore';
import { useWidgetPinStore } from '@/lib/widget/pinStore';
import { GiftBadge } from '@/components/ui/GiftBadge';

export function MobileMenuCluster({
  position = 'fixed',
}: {
  position?: 'fixed' | 'absolute';
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { isLoadingScreenVisible } = useUIStore();
  const isHome = usePathname() === '/';
  return (
    <>
      {isHome && user && (
        <MobileHeaderActions position={position} disabled={isLoadingScreenVisible} className="right-3">
          <JournalComposer key={user.uid} mode="mood">
            <button type="button" aria-label="Check in with your mood" disabled={isLoadingScreenVisible}
              className={roomButton}>
              <RoomJournalIcon />
            </button>
          </JournalComposer>
        </MobileHeaderActions>
      )}
      <div
        data-fly-fade
        className={cn(
          'left-4 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[90] flex items-center md:hidden',
          isHome && 'left-3',
          position === 'absolute' ? 'absolute' : 'fixed',
          isLoadingScreenVisible && 'pointer-events-none',
        )}
        aria-disabled={isLoadingScreenVisible}
      >
        <RightActions
          user={user}
          loading={loading}
          onSignIn={() => router.push('/login')}
          onSignOut={() => window.location.replace('/login')}
          compactMobileHome
        />
      </div>
    </>
  );
}

function RightActions({
  user,
  loading,
  onSignIn,
  onSignOut,
  compactMobileHome = false,
}: {
  user: any;
  loading: boolean;
  onSignIn: () => void;
  onSignOut: () => Promise<void> | void;
  compactMobileHome?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { theme, resolvedTheme, setTheme } = useTheme();
  const activeTheme = resolvedTheme ?? theme;
  const menuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { isAdmin } = useIsAdmin();

  // No click-outside listener needed — the settings sheet covers the entire viewport.

  const handleSignOut = async () => {
    setSigningOut(true);
    await Promise.allSettled([
      auth ? signOut(auth) : Promise.resolve(),
      clearSessionCookie(),
      signOutNativeGoogle(),
      signOutNativeApple(),
    ]);
    await swrMutate(() => true, undefined, { revalidate: false });
    await onSignOut();
  };

  const signOutOverlay =
    signingOut && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed inset-0 z-[200]">
            <LoadingScreen />
          </div>,
          document.body,
        )
      : null;

  if (loading)
    return (
      <>
        {signOutOverlay}
        <div className="w-10 h-10 rounded-full bg-muted animate-pulse" />
      </>
    );

  // NOT AUTHENTICATED
  if (!user) {
    return (
      <div className="flex items-center gap-2">
        {signOutOverlay}
        {/* Desktop: Theme Toggle adjacent to Sign In */}
        <div className="hidden md:block">
          <ThemeToggle />
        </div>
        {pathname !== '/login' && !compactMobileHome && (
          <Button
            onClick={onSignIn}
            className="gap-2 font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 rounded-full"
            size="sm"
          >
            <LogIn className="w-4 h-4" />
            Sign in
          </Button>
        )}
        {/* Mobile: Hamburger for Theme (since Sign In is visible) */}
        <div className="md:hidden">
          <MobileMenuButton room={compactMobileHome && pathname === '/'} isOpen={isOpen} setIsOpen={setIsOpen} />
          <MobileSheet
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            onSignOut={handleSignOut}
            onSignIn={onSignIn}
            showAuth={false}
            theme={activeTheme}
            setTheme={setTheme}
          />
        </div>
      </div>
    );
  }

  // AUTHENTICATED
  return (
    <div className="relative" ref={menuRef}>
      {signOutOverlay}
      {/* Desktop Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open profile and settings"
        aria-expanded={isOpen}
        className="group hidden h-10 w-10 items-center justify-center rounded-full ring-2 ring-transparent transition-[box-shadow] hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-primary/60 md:flex"
      >
        {user.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-full object-cover shadow-sm"
          />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#62a65b] to-[#2c511a] text-sm font-black text-white shadow-sm">
            {(user.displayName?.[0] || user.email?.[0] || 'U').toUpperCase()}
          </span>
        )}
      </button>

      {/* Mobile Trigger */}
      <div className="md:hidden">
        <MobileMenuButton room={compactMobileHome && pathname === '/'} isOpen={isOpen} setIsOpen={setIsOpen} />
      </div>

      {/* Settings Sheet (mobile + desktop) */}
      <MobileSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSignOut={handleSignOut}
        user={user}
        showAuth={true}
        theme={activeTheme}
        setTheme={setTheme}
        onSignIn={onSignIn}
        isAdmin={isAdmin}
      />
    </div>
  );
}

function MobileMenuButton({
  isOpen,
  setIsOpen,
  room,
}: {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
  room: boolean;
}) {
  return (
    <button
      onClick={() => setIsOpen(!isOpen)}
      aria-label={isOpen ? 'Close menu' : 'Open menu'}
      className={room && !isOpen ? roomButton : cn(
        HEADER_CONTROL_ICON_BUTTON,
        'text-muted-foreground hover:text-foreground',
      )}
    >
      {isOpen ? <X className="w-6 h-6" /> : room ? <RoomMenuIcon /> : <Icon name="menu" className="size-8" />}
    </button>
  );
}

type UserInfo = {
  createdAt?: string;
  name?: string | null;
  frogName?: string | null;
  birthday?: string | null;
  isPremium?: boolean;
  premiumUntil?: string | null;
};

const userInfoFetcher = bootstrapFetcher;

const sheetTransition = {
  duration: 0.3,
  ease: [0.32, 0.72, 0, 1] as [number, number, number, number],
};

const SWIPE_PROJECTION = 0.15;
const SWIPE_MIN_DISTANCE = 48;
const SWIPE_DISMISS_RATIO = 0.35;
const SWIPE_FLING_VELOCITY = 800;
const SWIPE_AXIS_SLOP = 8;

const settleSpring = (velocity: number) =>
  ({
    type: 'spring',
    stiffness: 520,
    damping: 46,
    mass: 1,
    velocity,
    restDelta: 0.5,
    restSpeed: 10,
  }) as const;

const dismissSpring = (velocity: number) =>
  ({
    type: 'spring',
    stiffness: 420,
    damping: 44,
    mass: 1,
    velocity,
    restDelta: 1,
    restSpeed: 20,
  }) as const;

type SwipeDirection = 'left' | 'right';

const swipeDragProps = {
  dragDirectionLock: true,
  dragConstraints: { left: 0, right: 0 },
  dragMomentum: false,
  dragTransition: { bounceStiffness: 520, bounceDamping: 46 },
  style: { touchAction: 'pan-y' as const },
} as const;

const swipeElastic = {
  left: { left: 1, right: 0 },
  right: { left: 0, right: 1 },
} as const;

function useSwipeAxisLock(enabled: boolean, direction: SwipeDirection) {
  const detach = useRef<(() => void) | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  return useCallback((el: HTMLDivElement | null) => {
    detach.current?.();
    detach.current = null;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let axis: 'x' | 'y' | null = null;
    let tracking = false;

    const onStart = (e: TouchEvent) => {
      tracking = e.touches.length === 1;
      axis = null;
      if (!tracking) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking || !enabledRef.current || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (axis === null) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_AXIS_SLOP) return;
        const towardDismiss = direction === 'left' ? dx < 0 : dx > 0;
        axis = towardDismiss && Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
      if (axis === 'x' && e.cancelable) e.preventDefault();
    };
    const onEnd = () => {
      tracking = false;
      axis = null;
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    detach.current = () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [direction]);
}

const shouldDismissSwipe = (offsetX: number, velocityX: number, direction: SwipeDirection) => {
  const sign = direction === 'left' ? -1 : 1;
  const distance = offsetX * sign;
  const speed = velocityX * sign;
  if (distance < SWIPE_MIN_DISTANCE) return false;
  const width = typeof window !== 'undefined' ? window.innerWidth : 390;
  const projected = distance + speed * SWIPE_PROJECTION;
  return projected > width * SWIPE_DISMISS_RATIO || speed > SWIPE_FLING_VELOCITY;
};

function MobileSheet({
  isOpen,
  onClose,
  onSignOut,
  onSignIn,
  user,
  showAuth,
  theme,
  setTheme,
  isAdmin,
}: any) {
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  // Register this full-screen menu as an open popup so the Frogodoro timer
  // treats it as a blocker (its finished-session popup then shows globally,
  // above the menu, instead of behind it).
  useRegisterOpenSheet(isOpen);
  const [view, setView] = useState<
    'main' | 'preferences' | 'notifications' | 'community' | 'profile' | 'helpCenter' | 'contact' | 'integrations' | 'journal'
  >('main');
  const [contactTopic, setContactTopic] = useState<'question' | 'bug'>('question');
  const [contactBack, setContactBack] = useState<'main' | 'helpCenter'>('main');
  const [toast, setToast] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [railGuestSignOut, setRailGuestSignOut] = useState(false);
  const openFocusLauncher = useFrogodoroUiStore((state) => state.openFocusLauncher);
  const { canEnable: canEnableNotifs, isEnabled: notifsEnabled, isNative, isWeb, enableOrConfigure, disable: disableNotifs, loading: notifLoading } = useNotificationStatus();
  const { data: userInfo, mutate: refreshUserInfo } = useSWR<UserInfo>(
    showAuth && user ? '/api/user' : null,
    userInfoFetcher,
    { revalidateOnFocus: false },
  );
  // Start the same user-scoped request the Plus sheet reads on open.
  const { data: offerPreview } = useSWR(
    isOpen && showAuth && user?.uid && !userInfo?.isPremium ? previewCacheKey(user.uid, 'settings') : null,
    fetchPlusPreview,
    { revalidateOnFocus: false, dedupingInterval: 60_000, shouldRetryOnError: false },
  );
  const cover = offerPreview?.nextPrize?.track?.cover;
  useEffect(() => {
    if (cover && isOpen) new Image().src = cover;
  }, [cover, isOpen]);
  const { data: questsData, error: questsError, mutate: mutateQuests } = useSWR<{ achievements?: ProfileData['achievements'] }>(
    isOpen && showAuth && user
      ? `/api/quests?view=home&timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`
      : null,
    (url: string) => fetch(url).then((res) => res.json()),
    { revalidateOnFocus: false },
  );
  const { connections } = useCalendarConnections();
  const { aiConnections } = useAiConnections();
  const activeConnections =
    connections.filter((c) => c.status === 'active').length + aiConnections;
  const calendarNeedsAttention = connections.some((c) => c.status !== 'active');

  useEffect(() => setMounted(true), []);

  // Swipe-to-close is enabled on mobile only (the desktop sheet is a centered card).
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);


  const timerSheetOpen = useFrogodoroUiStore((state) => state.openSheets > 0);
  const memoryAction = useMemoryAlbum((state) => state.action);
  useEffect(() => {
    if (isOpen && (timerSheetOpen || memoryAction)) onClose();
  }, [isOpen, timerSheetOpen, memoryAction, onClose]);

  useEffect(() => {
    if (!isOpen || isMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isMobile, onClose]);

  const sheetControls = useAnimationControls();
  const subviewControls = useAnimationControls();
  const sheetX = useMotionValue(typeof window !== 'undefined' ? -window.innerWidth : -390);
  const sheetScrimOpacity = useTransform(
    sheetX,
    (x) => Math.min(1, Math.max(0, 1 + x / (window.innerWidth || 1))) * 0.4,
  );
  const subviewX = useMotionValue(typeof window !== 'undefined' ? window.innerWidth : 390);
  const pushProgress = (x: number) => {
    const width = window.innerWidth || 1;
    return Math.min(1, Math.max(0, 1 - x / width));
  };
  const mainParallaxX = useTransform(subviewX, (x) => -pushProgress(x) * window.innerWidth * 0.28);
  const mainScrimOpacity = useTransform(subviewX, (x) => pushProgress(x) * 0.16);
  // Reset to main view whenever the sheet opens
  useEffect(() => {
    if (!isOpen) return;
    setView('main');
    subviewX.set(window.innerWidth);
  }, [isOpen, subviewX]);
  const sheetSwipeRef = useSwipeAxisLock(isMobile && view === 'main', 'left');
  const subviewSwipeRef = useSwipeAxisLock(isMobile, 'right');
  useEffect(() => {
    if (isOpen && isMobile) sheetControls.start({ x: 0, transition: sheetTransition });
  }, [isOpen, isMobile, sheetControls]);
  useEffect(() => {
    if (isOpen && isMobile && view !== 'main')
      subviewControls.start({ x: 0, transition: sheetTransition });
  }, [isOpen, isMobile, view, subviewControls]);

  const flashSoon = (label: string) => {
    setToast(`${label} — coming soon`);
    window.setTimeout(() => setToast(null), 1800);
  };

  const handleEnableNotifs = async () => {
    const next = await enableOrConfigure();
    if (next === 'granted') setToast('Notifications enabled');
    else if (next === 'denied')
      setToast(
        isWeb
          ? 'Blocked — allow notifications in your browser site settings.'
          : 'Opening settings — turn notifications on there.',
      );
    else setToast('Permission still pending');
    window.setTimeout(() => setToast(null), 2500);
  };

  const handleDisableNotifs = async () => {
    await disableNotifs();
    setToast('Notifications turned off on this device');
    window.setTimeout(() => setToast(null), 2500);
  };

  if (!mounted) return null;

  const displayName = userInfo?.name || user?.displayName || 'You';
  const frogName = userInfo?.frogName || 'Frog';
  const goBack = () => setView(view === 'contact' ? contactBack : 'main');

  const viewTitles: Record<string, string> = {
    main: 'Overview',
    journal: 'My journal',
    preferences: 'Preferences',
    notifications: 'Notifications',
    community: 'Community',
    profile: 'Profile',
    helpCenter: 'Help center',
    contact: 'Contact us',
    integrations: 'Integrations',
  };

  const mainContent =
    showAuth && user ? (
      <MainView
        displayName={displayName}
        frogName={frogName}
        isPremium={!!userInfo?.isPremium}
        premiumUntil={userInfo?.premiumUntil ?? null}
        isAdmin={!!isAdmin}
        canEnableNotifs={canEnableNotifs}
        notifsEnabled={notifsEnabled}
        isNative={isNative}
        isWeb={isWeb}
        notifLoading={notifLoading}
        layout={isMobile ? 'mobile' : 'desktop'}
        onEnableNotifs={handleEnableNotifs}
        onOpenNotifications={() => setView('notifications')}
        onOpenPreferences={() => setView('preferences')}
        onOpenJournal={() => setView('journal')}
        onOpenIntegrations={() => setView('integrations')}
        onOpenFocusTimer={openFocusLauncher}
        onOpenPatterns={() => {
          router.push('/insights');
          onClose();
        }}
        onInviteFriends={() => setInviteOpen(true)}
        onOpenCommunity={() => setView('community')}
        onOpenProfile={() => setView('profile')}
        onOpenPlus={() => setPlusOpen(true)}
        onReportIssue={() => {
          setContactTopic('bug');
          setContactBack('main');
          setView('contact');
        }}
        onHelpCenter={() => setView('helpCenter')}
        onGoAdmin={() => {
          router.push('/admin');
          onClose();
        }}
        onSignOut={() => {
          onSignOut();
          onClose();
        }}
        isGuest={!!user?.isAnonymous}
        onCreateAccount={() => {
          router.push('/login?upgrade=1');
          onClose();
        }}
        theme={theme}
        setTheme={setTheme}
      />
    ) : (
      <SignedOutView onSignIn={onSignIn} onClose={onClose} />
    );

  const subviewContent =
    view === 'journal' ? (
      user && <JournalPanel key={user.uid} userId={user.uid} />
    ) : view === 'preferences' ? (
      <PreferencesView
        theme={theme}
        setTheme={setTheme}
      />
    ) : view === 'notifications' ? (
      <NotificationsView
        frogName={userInfo?.frogName || 'your frog'}
        notifsEnabled={notifsEnabled}
        notifLoading={notifLoading}
        isWeb={isWeb}
        onEnableNotifs={handleEnableNotifs}
        onDisableNotifs={handleDisableNotifs}
        onManageEmail={() => flashSoon('Email notifications')}
      />
    ) : view === 'integrations' ? (
      <IntegrationsPanel />
    ) : view === 'community' ? (
      <CommunityPanel />
    ) : view === 'helpCenter' ? (
      <HelpCenterPanel
        onContact={() => {
          setContactTopic('question');
          setContactBack('helpCenter');
          setView('contact');
        }}
        onNavigate={onClose}
      />
    ) : view === 'contact' ? (
      <ContactPanel
        uid={user?.uid ?? 'guest'}
        isPremium={!!userInfo?.isPremium}
        defaultTopic={contactTopic}
      />
    ) : (
      <ProfilePanel
        data={{
          petName: userInfo?.frogName ?? null,
          yourName: userInfo?.name ?? user?.displayName ?? null,
          birthday: userInfo?.birthday ?? null,
          createdAt: userInfo?.createdAt,
          isPremium: userInfo?.isPremium,
          achievements: questsData?.achievements ?? (questsData || questsError ? null : undefined),
          isGuest: !user || !!user?.isAnonymous,
        }}
        onRetry={() => void mutateQuests()}
        onOpenQuests={() => {
          router.push('/quests#achievements');
          onClose();
        }}
        onOpenPlus={() => setPlusOpen(true)}
        onOpenPlace={(place) => {
          router.push(place === 'closet' ? '/wardrobe' : '/friends');
          onClose();
        }}
        onLeave={onClose}
        onCreateAccount={() => {
          router.push('/login?upgrade=1');
          onClose();
        }}
        onDeleteData={async () => {
          try {
            const res = await fetch('/api/user', { method: 'DELETE' });
            if (!res.ok) throw new Error('Failed to delete account');
            onSignOut();
            onClose();
          } catch (err) {
            console.error(err);
            flashSoon('Could not delete account');
          }
        }}
        onSave={async (field, value) => {
          const fieldMap: Record<string, string> = {
            petName: 'frogName',
            yourName: 'name',
            birthday: 'birthday',
          };
          const apiField = fieldMap[field];
          if (!apiField) return;
          try {
            await fetch('/api/user', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ [apiField]: value }),
            });
            await refreshUserInfo();
          } catch (err) {
            console.error('Failed to save profile field', err);
          }
        }}
      />
    );

  const overlayExtras = (
    <>
      <AnimatePresence>
        {toast && (
          <div className="pointer-events-none fixed inset-x-0 top-16 z-[1350] flex justify-center px-4">
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 520, damping: 34 }}
              role="status"
              className="rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background shadow-lg"
            >
              {toast}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <InviteFriendsModal open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <PlusUpgradeModal open={plusOpen} placement="settings_menu" onClose={() => setPlusOpen(false)} />
      {railGuestSignOut && (
        <GuestSignOutConfirm
          onCancel={() => setRailGuestSignOut(false)}
          onCreateAccount={() => {
            setRailGuestSignOut(false);
            router.push('/login?upgrade=1');
            onClose();
          }}
          onConfirm={() => {
            setRailGuestSignOut(false);
            onSignOut();
            onClose();
          }}
        />
      )}
    </>
  );

  if (!isMobile) {
    const railItem = (id: typeof view) => ({
      active: view === id,
      onSelect: () => setView(id),
    });
    const railGroups: {
      heading: string | null;
      items: {
        key: string;
        label: string;
        icon: React.ReactNode;
        trailing?: React.ReactNode;
        active: boolean;
        onSelect: () => void;
      }[];
    }[] = [
      {
        heading: null,
        items: [
          {
            key: 'main',
            label: 'Overview',
            icon: <Settings className="size-5 text-primary" />,
            active: view === 'main' || view === 'community',
            onSelect: () => setView('main'),
          },
          ...(showAuth && user ? [{
            key: 'journal',
            label: 'My journal',
            icon: <JournalIcon className="size-7" />,
            ...railItem('journal'),
          }] : []),
        ],
      },
      {
        heading: 'Settings',
        items: [
          ...((isNative || isWeb)
            ? [
                {
                  key: 'notifications',
                  label: 'Notifications',
                  icon: <SettingsIcon name="bell" />,
                  trailing: <MenuValue enabled={notifsEnabled}>{notifsEnabled ? 'On' : 'Off'}</MenuValue>,
                  ...railItem('notifications'),
                },
              ]
            : []),
          {
            key: 'preferences',
            label: 'Preferences',
            icon: <SettingsIcon name="preferences" />,
            ...railItem('preferences'),
          },
          {
            key: 'integrations',
            label: 'Integrations',
            icon: <SettingsIcon name="integrations" />,
            trailing: calendarNeedsAttention ? (
              <span className="h-2 w-2 rounded-full bg-amber-500">
                <span className="sr-only">Needs reconnecting</span>
              </span>
            ) : (
              <MenuValue enabled={activeConnections > 0}>{activeConnections > 0 ? activeConnections : 'Off'}</MenuValue>
            ),
            ...railItem('integrations'),
          },
        ],
      },
      {
        heading: 'Support',
        items: [
          {
            key: 'helpCenter',
            label: 'Help center',
            icon: <HelpCircle className="size-5 text-primary" />,
            active: view === 'helpCenter' || (view === 'contact' && contactBack === 'helpCenter'),
            onSelect: () => setView('helpCenter'),
          },
          {
            key: 'contact',
            label: 'Report a problem',
            icon: <AlertTriangle className="size-5 text-primary" />,
            active: view === 'contact' && contactBack === 'main',
            onSelect: () => {
              setContactTopic('bug');
              setContactBack('main');
              setView('contact');
            },
          },
        ],
      },
      ...(isAdmin
        ? [
            {
              heading: 'Admin',
              items: [
                {
                  key: 'admin',
                  label: 'Admin panel',
                  icon: <Settings className="size-5 text-primary" />,
                  active: false,
                  onSelect: () => {
                    router.push('/admin');
                    onClose();
                  },
                },
              ],
            },
          ]
        : []),
    ];

    return createPortal(
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="settings-desktop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[1340] flex items-center justify-center bg-black/50 p-6 backdrop-blur-sm"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Settings"
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6, transition: { duration: 0.12 } }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{ height: 'min(86vh, 760px)' }}
              className="flex w-full max-w-5xl max-h-full overflow-hidden rounded-3xl bg-card shadow-2xl ring-1 ring-border/60"
            >
              <aside className="flex w-64 shrink-0 flex-col border-r border-border/60 bg-card">
                <div className="p-3">
                  {showAuth && user ? (
                    <ProfileButton
                      compact
                      active={view === 'profile'}
                      displayName={displayName}
                      frogName={frogName}
                      isPremium={!!userInfo?.isPremium}
                      onClick={() => setView('profile')}
                    />
                  ) : (
                    <p className="truncate px-3 py-2.5 text-base font-black tracking-tight">Settings</p>
                  )}
                </div>

                <nav aria-label="Settings sections" className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-3">
                  {railGroups.map((group) => (
                    <div key={group.heading ?? 'top'}>
                      {group.heading && (
                        <h3 className="px-3 pb-1.5 text-[12px] font-black text-muted-foreground">
                          {group.heading}
                        </h3>
                      )}
                      <div className="space-y-0.5">
                        {group.items.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={item.onSelect}
                            aria-current={item.active ? 'page' : undefined}
                            className={cn(
                              'flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm font-bold transition-colors focus-visible:outline-primary active:bg-primary/15',
                              item.active
                                ? 'bg-primary/10 text-[#386c34] dark:text-primary'
                                : 'text-foreground hover:bg-primary/5',
                            )}
                          >
                            <span aria-hidden className="grid size-7 shrink-0 place-items-center">{item.icon}</span>
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                            {item.trailing}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </nav>

                {showAuth && user && (
                  <div className="border-t border-border/60 p-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (user?.isAnonymous) {
                          setRailGuestSignOut(true);
                          return;
                        }
                        onSignOut();
                        onClose();
                      }}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-500/10 focus-visible:outline-rose-500 active:bg-rose-500/15 dark:text-rose-400"
                    >
                      <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={2.5} />
                      Sign out
                    </button>
                  </div>
                )}
              </aside>

              {/* Detail pane */}
              <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[hsl(var(--board-list))]">
                <div className="shrink-0 px-6 pt-4">
                  <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
                    <h2 className="min-w-0 truncate text-[22px] font-black tracking-tight">
                      {viewTitles[view]}
                    </h2>
                    <CloseButton onClick={onClose} className="static size-11 bg-card shadow-sm focus-visible:outline-primary" />
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-4">
                  <div className="mx-auto w-full max-w-2xl">
                    {view === 'main' ? mainContent : subviewContent}
                  </div>
                </div>
              </div>
            </motion.div>
            {overlayExtras}
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
    );
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div key="settings-mobile">
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[1339] bg-black"
          style={{ opacity: sheetScrimOpacity }}
        />
        <motion.div
          initial={{ x: -window.innerWidth }}
          animate={sheetControls}
          exit={{ x: -window.innerWidth }}
          transition={sheetTransition}
          ref={sheetSwipeRef}
          drag={isMobile && view === 'main' ? 'x' : false}
          {...swipeDragProps}
          dragElastic={swipeElastic.left}
          style={{ ...swipeDragProps.style, x: sheetX }}
          onDragEnd={(_e, info) => {
            if (shouldDismissSwipe(info.offset.x, info.velocity.x, 'left')) {
              sheetControls
                .start({
                  x: -window.innerWidth,
                  transition: dismissSpring(info.velocity.x),
                })
                .then(onClose);
            } else {
              sheetControls.start({ x: 0, transition: settleSpring(info.velocity.x) });
            }
          }}
          role="dialog"
          aria-label="Settings"
          aria-modal="true"
          className="fixed z-[1340] inset-0 h-[100dvh] w-full overflow-hidden bg-[hsl(var(--board-list))] will-change-transform"
        >
        <motion.div
          className="absolute inset-0 scroll-pt-[calc(env(safe-area-inset-top)+4rem)] overflow-y-auto overscroll-none"
          style={{ x: mainParallaxX }}
        >
        <div className="w-full" inert={view !== 'main'} aria-hidden={view !== 'main'}>
          <SettingsHeader title="Settings" onClose={onClose} />
          <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] narrow:px-3">{mainContent}</div>
        </div>
        </motion.div>

        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[15] bg-black"
          style={{ opacity: mainScrimOpacity }}
        />

        <AnimatePresence>
          {view !== 'main' && (
        <motion.div
          key="subview"
          initial={{ x: window.innerWidth }}
          animate={subviewControls}
          exit={{ x: window.innerWidth }}
          transition={sheetTransition}
          ref={subviewSwipeRef}
          drag={isMobile ? 'x' : false}
          {...swipeDragProps}
          dragElastic={swipeElastic.right}
          style={{ ...swipeDragProps.style, x: subviewX }}
          onDragEnd={(_e, info) => {
            if (shouldDismissSwipe(info.offset.x, info.velocity.x, 'right')) {
              const target = view === 'contact' ? contactBack : 'main';
              if (target === 'main') {
                subviewControls
                  .start({
                    x: window.innerWidth,
                    transition: dismissSpring(info.velocity.x),
                  })
                  .then(() => setView('main'));
              } else {
                setView(target);
              }
            } else {
              subviewControls.start({ x: 0, transition: settleSpring(info.velocity.x) });
            }
          }}
          className="absolute inset-0 z-20 scroll-pt-[calc(env(safe-area-inset-top)+4rem)] overflow-y-auto overscroll-none bg-[hsl(var(--board-list))] shadow-[-12px_0_32px_rgba(15,23,42,0.12)] will-change-transform"
        >
        <div className="w-full">
          <SettingsHeader title={viewTitles[view]} onBack={goBack} />
          <div className="px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] narrow:px-3">{subviewContent}</div>
        </div>
        </motion.div>
          )}
        </AnimatePresence>

          {overlayExtras}
        </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function SettingsHeader({ title, onClose, onBack }: {
  title: string;
  onClose?: () => void;
  onBack?: () => void;
}) {
  return (
    <div className="sticky top-0 z-10 bg-[hsl(var(--board-list))] pt-[env(safe-area-inset-top)]">
      <div className="relative flex min-h-16 items-center justify-center px-16">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className={cn(HEADER_CONTROL_ICON_BUTTON, 'absolute left-4 size-11 bg-card focus-visible:outline-primary narrow:left-3')}
          >
            <ChevronLeft className="size-6" strokeWidth={2.5} />
          </button>
        )}
        <h2 className="truncate text-xl font-black tracking-tight">{title}</h2>
        {onClose && (
          <CloseButton
            onClick={onClose}
            className="right-4 top-1/2 size-11 -translate-y-1/2 bg-card text-foreground shadow-sm focus-visible:outline-primary narrow:right-3"
          />
        )}
      </div>
    </div>
  );
}

function MainView({
  displayName,
  frogName,
  isPremium,
  premiumUntil,
  isAdmin,
  canEnableNotifs,
  notifsEnabled,
  isNative,
  isWeb,
  notifLoading,
  onEnableNotifs,
  onOpenNotifications,
  onOpenPreferences,
  onOpenJournal,
  onOpenIntegrations,
  onOpenFocusTimer,
  onOpenPatterns,
  onInviteFriends,
  onOpenCommunity,
  onOpenProfile,
  onOpenPlus,
  onReportIssue,
  onHelpCenter,
  onGoAdmin,
  onSignOut,
  isGuest,
  onCreateAccount,
  theme,
  setTheme,
  layout = 'mobile',
}: {
  layout?: 'mobile' | 'desktop';
  displayName: string;
  frogName: string;
  isPremium: boolean;
  premiumUntil: string | null;
  isAdmin: boolean;
  canEnableNotifs: boolean;
  notifsEnabled: boolean;
  theme?: string;
  setTheme: (t: string) => void;
  isNative: boolean;
  isWeb: boolean;
  notifLoading: boolean;
  onEnableNotifs: () => void;
  onOpenNotifications: () => void;
  onOpenPreferences: () => void;
  onOpenJournal: () => void;
  onOpenIntegrations: () => void;
  onOpenFocusTimer: () => void;
  onOpenPatterns: () => void;
  onInviteFriends: () => void;
  onOpenCommunity: () => void;
  onOpenProfile: () => void;
  onOpenPlus: () => void;
  onReportIssue: () => void;
  onHelpCenter: () => void;
  onGoAdmin: () => void;
  onSignOut: () => Promise<void> | void;
  isGuest: boolean;
  onCreateAccount: () => void;
}) {
  const [plusInfoOpen, setPlusInfoOpen] = useState(false);
  const plusPreview = usePlusPreview();
  const hasPreviewRecap = plusPreview?.phase === 'offer';
  const previewLeft =
    plusPreview?.phase === 'active' ? previewDaysLeft(plusPreview.endsAt) : null;
  const [confirmGuestSignOut, setConfirmGuestSignOut] = useState(false);
  const { connections } = useCalendarConnections();
  const { aiConnections } = useAiConnections();
  const activeCalendars = connections.filter((c) => c.status === 'active').length;
  const activeConnections = activeCalendars + aiConnections;
  const needsAttention = connections.some((c) => c.status !== 'active');
  const isDesktop = layout === 'desktop';
  const widgetPinState = useWidgetPinStore((s) => s.pinState);
  const refreshWidgetPinState = useWidgetPinStore((s) => s.refreshPinState);
  const requestWidgetPrompt = useWidgetPinStore((s) => s.requestPrompt);

  useEffect(() => {
    if (isNative) void refreshWidgetPinState();
  }, [isNative, refreshWidgetPinState]);

  const promo = isGuest
    ? 'guest'
    : (isNative || isWeb) && canEnableNotifs && !notifsEnabled
      ? 'reminders'
      : isNative && widgetPinState === 'available'
        ? 'widget'
        : null;

  const integrationsValue = needsAttention ? (
    <span className="text-[13px] font-bold text-amber-700 dark:text-amber-400">Reconnect</span>
  ) : (
    <MenuValue enabled={activeConnections > 0}>{activeConnections > 0 ? `${activeConnections} connected` : 'Off'}</MenuValue>
  );

  return (
    <div className="space-y-5">
      {(!isDesktop || promo) && (
        <div className={cn(HOME_CARD_SURFACE, 'overflow-hidden')}>
          {!isDesktop && (
            <ProfileButton
              displayName={displayName}
              frogName={frogName}
              isPremium={isPremium}
              onClick={onOpenProfile}
            />
          )}
          {promo === 'guest' && (
            <PromoCard
              title={`Keep ${frogName} safe`}
              subtitle="Free account, so your frog and streak follow you to any device."
              actionLabel="Back up"
              actionIcon={<CloudUpload size={18} strokeWidth={2.5} />}
              onAction={onCreateAccount}
            />
          )}
          {promo === 'reminders' && (
            <PromoCard
              title="Turn on reminders"
              subtitle={`A morning plan and an evening check-in from ${frogName}.`}
              actionLabel={notifLoading ? 'Turning on…' : 'Turn on'}
              actionIcon={!notifLoading && <BellRing size={17} strokeWidth={2.5} />}
              onAction={onEnableNotifs}
              disabled={notifLoading}
            />
          )}
          {promo === 'widget' && (
            <PromoCard
              icon={<WidgetPromoIcon />}
              title="Add the widget"
              subtitle={`Tap a fly to finish a task, with ${frogName} on your home screen.`}
              actionLabel="Add"
              onAction={() => requestWidgetPrompt()}
            />
          )}
        </div>
      )}

      <ShortcutGrid onOpenFocusTimer={onOpenFocusTimer} onOpenPatterns={onOpenPatterns} />

      {!isDesktop && (
        <div className={cn(HOME_CARD_SURFACE, 'overflow-hidden')}>
          <MenuRow icon={<JournalIcon className="size-10" />} label="My journal"
            description="Moods, notes and quest answers" onClick={onOpenJournal} />
        </div>
      )}

      {!isPremium && (
        <PlusButton onClick={onOpenPlus}
          title={hasPreviewRecap ? 'Your Plus recap' : plusTrialOffered() === false ? 'Get Frogress Plus' : 'Try Plus free'}
          sub={hasPreviewRecap ? 'See your rewards and Plus plans' : `Twice the goodies for ${frogName}`} />
      )}

      {isDesktop ? (
        <MenuSection title="Appearance">
          <DarkModeRow theme={theme} setTheme={setTheme} />
        </MenuSection>
      ) : (
        <MenuSection title="General">
          {(isNative || isWeb) && (
            <MenuRow
              icon={<SettingsIcon name="bell" />}
              label="Notifications"
              trailing={<MenuValue enabled={notifsEnabled}>{notifsEnabled ? 'On' : 'Off'}</MenuValue>}
              onClick={onOpenNotifications}
            />
          )}
          <DarkModeRow theme={theme} setTheme={setTheme} />
          <MenuRow
            icon={<SettingsIcon name="integrations" />}
            label="Integrations"
            trailing={integrationsValue}
            onClick={onOpenIntegrations}
          />
          <MenuRow
            icon={<SettingsIcon name="preferences" />}
            label="Preferences"
            onClick={onOpenPreferences}
          />
        </MenuSection>
      )}

      {isPremium && (
        <MenuSection title="Membership">
          <MenuRow
            icon={<Icon name="frogPlus" className="size-10" />}
            label="Frogress Plus"
            trailing={
              <MenuValue>
                {previewLeft === null
                  ? 'Active'
                  : previewLeft <= 1
                    ? 'Preview · last day'
                    : `Preview · ${previewLeft} days left`}
              </MenuValue>
            }
            onClick={previewLeft === null ? () => setPlusInfoOpen(true) : onOpenPlus}
          />
        </MenuSection>
      )}

      <MenuSection title="Community">
        <MenuRow
          icon={<Icon name="inviteFriends" className="size-10" />}
          label="Invite friends"
          description="Keep each other going"
          onClick={onInviteFriends}
        />
        <MenuRow
          icon={<Icon name="community" className="size-10" />}
          label="Frog community"
          description="Tips, sneak peeks and fellow frogs"
          onClick={onOpenCommunity}
        />
        <MenuRow
          icon={<ThornHopIcon />}
          label="Thorn Hop"
          description="New course daily. Race your friends."
          onClick={() => window.location.assign('/fly-catch')}
        />
      </MenuSection>

      <PlusMembershipSheet
        open={plusInfoOpen}
        frogName={frogName}
        onClose={() => setPlusInfoOpen(false)}
        fallbackUntil={premiumUntil}
      />

      {!isDesktop && (
        <MenuSection title="Support">
          <MenuRow
            icon={<HelpCircle className="size-7 text-primary" />}
            label="Help center"
            onClick={onHelpCenter}
          />
          <MenuRow
            icon={<AlertTriangle className="size-7 text-amber-700 dark:text-amber-400" />}
            label="Report a problem"
            onClick={onReportIssue}
          />
        </MenuSection>
      )}

      {isAdmin && !isDesktop && (
        <MenuSection title="Admin">
          <MenuRow
            icon={<Settings className="size-7 text-primary" />}
            label="Admin panel"
            onClick={onGoAdmin}
          />
        </MenuSection>
      )}

      {!isDesktop && (
        <button
          type="button"
          onClick={isGuest ? () => setConfirmGuestSignOut(true) : onSignOut}
          className={cn(
            HOME_CARD_SURFACE,
            'flex min-h-[52px] w-full items-center justify-center gap-2 px-4 text-[15px] font-black text-rose-600 transition-[background-color,transform] hover:bg-rose-50 focus-visible:outline-rose-500 active:translate-y-0.5 dark:text-rose-400 dark:hover:bg-rose-500/10',
          )}
        >
          <LogOut className="h-5 w-5" strokeWidth={2.5} />
          Sign out
        </button>
      )}

      {confirmGuestSignOut && (
        <GuestSignOutConfirm
          onCancel={() => setConfirmGuestSignOut(false)}
          onCreateAccount={() => {
            setConfirmGuestSignOut(false);
            onCreateAccount();
          }}
          onConfirm={() => {
            setConfirmGuestSignOut(false);
            onSignOut();
          }}
        />
      )}
    </div>
  );
}

function GuestSignOutConfirm({
  onCancel,
  onCreateAccount,
  onConfirm,
}: {
  onCancel: () => void;
  onCreateAccount: () => void;
  onConfirm: () => void;
}) {
  const { indices } = useWardrobeIndices(true);
  return createPortal(
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-black/55 px-5 backdrop-blur-sm"
      onClick={onCancel}
      onKeyDown={event => { if (event.key === 'Escape') onCancel(); }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="guest-signout-title"
        aria-describedby="guest-signout-note"
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-[28px] bg-card px-5 pb-3 text-center shadow-xl"
      >
        <div className="-mx-5 flex h-[106px] items-center justify-center bg-gradient-to-b from-primary/15 to-transparent">
          <FrogSnapshot indices={indices} width={120} height={135} visualOffsetY={4} />
        </div>
        <button type="button" onClick={onCancel} autoFocus aria-label="Cancel sign out"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-card text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary">
          <X size={18} strokeWidth={2.75} />
        </button>
        <h2 id="guest-signout-title" className="text-xl font-black tracking-tight text-foreground">
          Save your frog before leaving?
        </h2>
        <p id="guest-signout-note" className="mt-2 text-balance text-sm font-semibold leading-snug text-muted-foreground">
          Signing out as a guest permanently deletes your frog, streaks and progress.
        </p>
        <button
          type="button"
          onClick={onCreateAccount}
          className="mt-5 h-12 w-full rounded-2xl bg-primary text-[15px] font-black text-primary-foreground shadow-[0_3px_0_#2c511a] hover:brightness-105 active:translate-y-0.5 active:shadow-none"
        >
          Create a free account
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="mt-2 h-11 w-full rounded-2xl text-sm font-bold text-rose-500 dark:text-destructive transition-colors hover:bg-rose-500/10"
        >
          Sign out without saving
        </button>
      </div>
    </div>,
    document.body,
  );
}

function PreferencesView({
  theme,
  setTheme,
}: {
  theme?: string;
  setTheme: (t: string) => void;
}) {
  return (
    <div className="space-y-5">
      <MenuSection title="Appearance">
        <DarkModeRow theme={theme} setTheme={setTheme} />
      </MenuSection>

      <MenuSection title="Calendar">
        <WeekStartRow />
      </MenuSection>

      <MenuSection title="Goals">
        <SmartTagsRow />
      </MenuSection>

      <MenuSection title="Feedback">
        <HapticsToggleRow />
        <CatchSoundsToggleRow />
      </MenuSection>

      <MenuSection title="Wardrobe">
        <SkinRotationRow />
      </MenuSection>

      <AdPrivacySection />
    </div>
  );
}

function AdPrivacySection() {
  const [available, setAvailable] = useState(() => privacyOptionsAvailable());
  const [busy, setBusy] = useState(false);

  useEffect(
    () => subscribeAdConsent(() => setAvailable(privacyOptionsAvailable())),
    [],
  );

  if (!available) return null;

  return (
    <MenuSection title="Privacy">
      <MenuRow
        icon={<ShieldCheck className="size-7 text-primary" />}
        label="Ad privacy settings"
        onClick={() => {
          if (busy) return;
          setBusy(true);
          void openPrivacyOptions().finally(() => setBusy(false));
        }}
      />
    </MenuSection>
  );
}

function WeekStartRow() {
  const weekStartsOn = useUIStore((state) => state.weekStartsOn);
  const setWeekStartsOn = useUIStore((state) => state.setWeekStartsOn);
  const [saving, setSaving] = useState(false);

  const choose = async (next: WeekStartDay) => {
    if (next === weekStartsOn || saving) return;
    const previous = weekStartsOn;
    setWeekStartsOn(next);
    setSaving(true);
    try {
      const res = await fetch('/api/user', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekStartsOn: next,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (!res.ok) throw new Error('save failed');
      await swrMutate(
        (key: unknown) =>
          typeof key === 'string' &&
          (key.startsWith('/api/tasks') || key.startsWith('/api/leap')),
      );
    } catch {
      setWeekStartsOn(previous);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 narrow:px-3">
      <div className="flex items-center gap-3 narrow:gap-2">
        <span className="grid size-9 shrink-0 place-items-center">
          <Icon name="date" className="size-10" />
        </span>
        <div>
          <p className="text-[15px] font-bold leading-tight">Week starts on</p>
          <p className="mt-0.5 text-[12.5px] font-semibold leading-snug text-muted-foreground">
            Changes your week strip, streaks and Leap week
          </p>
        </div>
      </div>
      <div className="mb-0.5 mt-3 flex gap-2">
        {([0, 1] as WeekStartDay[]).map((day) => (
          <button
            key={day}
            type="button"
            disabled={saving}
            aria-pressed={weekStartsOn === day}
            onClick={() => void choose(day)}
            className={cn(
              'min-h-11 flex-1 rounded-xl text-sm font-black transition-[transform,box-shadow,background-color] focus-visible:outline-primary focus-visible:outline-offset-2 active:translate-y-0.5 active:shadow-none disabled:opacity-60 motion-reduce:transition-none',
              weekStartsOn === day
                ? 'bg-primary text-primary-foreground shadow-[0_3px_0_#2c511a]'
                : 'bg-muted text-foreground shadow-[0_3px_0_hsl(var(--border))] hover:bg-primary/10',
            )}
          >
            {WEEK_START_LABEL[day]}
          </button>
        ))}
      </div>
    </div>
  );
}

function SmartTagsRow() {
  const { data } = useSWR<{ smartTags?: boolean }>('/api/user', bootstrapFetcher, {
    revalidateOnFocus: false,
  });
  const [picked, setPicked] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const enabled = picked ?? data?.smartTags ?? true;

  const toggle = async () => {
    const next = !enabled;
    setPicked(next);
    setSaving(true);
    try {
      const res = await fetch('/api/user', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ smartTags: next }),
      });
      if (!res.ok) throw new Error('save failed');
      await swrMutate('/api/user');
    } catch {
      setPicked(!next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <MenuRow
      icon={<Tags className="size-7 text-primary" />}
      label="Smart tags"
      description="Your frog files new goals by what they mean"
      checked={enabled}
      busy={saving || !data}
      onClick={() => void toggle()}
    />
  );
}

function HapticsToggleRow() {
  const enabled = useHapticsEnabled();
  return (
    <MenuRow
      icon={<Vibrate className="size-7 text-primary" />}
      label="Haptics"
      ariaLabel="Toggle haptic feedback"
      checked={enabled}
      onClick={() => {
        setHapticsEnabled(!enabled);
        if (!enabled) hapticImpact();
      }}
    />
  );
}

function CatchSoundsToggleRow() {
  const enabled = useCatchSoundsEnabled();
  return (
    <MenuRow
      icon={<Volume2 className="size-7 text-primary" />}
      label="Sound effects"
      ariaLabel="Toggle sound effects"
      checked={enabled}
      onClick={() => {
        setCatchSoundsEnabled(!enabled);
        if (!enabled) {
          primeCatchSounds();
          playPop();
        }
      }}
    />
  );
}

const SETTINGS_PRIMARY_BUTTON =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-black text-primary-foreground shadow-[0_3px_0_#2c511a] transition-[transform,box-shadow] hover:brightness-105 focus-visible:outline-primary focus-visible:outline-offset-4 active:translate-y-0.5 active:shadow-none disabled:opacity-70 motion-reduce:transition-none';

function NotificationsView({
  frogName,
  notifsEnabled,
  notifLoading,
  isWeb,
  onEnableNotifs,
  onDisableNotifs,
  onManageEmail,
}: {
  frogName: string;
  notifsEnabled: boolean;
  notifLoading: boolean;
  isWeb: boolean;
  onEnableNotifs: () => void;
  onDisableNotifs: () => void;
  onManageEmail: () => void;
}) {
  const { indices } = useWardrobeIndices(true);
  const status = (
    <>
      <span aria-hidden className="relative size-14 shrink-0 narrow:size-12">
        <span className="absolute inset-0 overflow-hidden rounded-2xl bg-[url('/lake/scene.webp')] bg-[length:150%_auto] bg-[55%_18%]">
          <span className="absolute -bottom-4 left-1/2 -translate-x-1/2">
            <FrogSnapshot indices={indices} width={78} height={88} visualOffsetY={0} />
          </span>
        </span>
        <span className="absolute -bottom-1.5 -right-1.5 size-7 rotate-12">
          <SettingsIcon name="bell" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-black leading-tight tracking-tight">
          {isWeb ? 'Browser notifications' : 'Push notifications'}
        </span>
        <span className="mt-1 block text-[12.5px] font-semibold leading-snug text-muted-foreground">
          {notifsEnabled
            ? isWeb
              ? 'Get timer and reminder alerts in this browser.'
              : 'You’re all set to get reminders.'
            : 'Turn these on to get reminders from your frog.'}
        </span>
      </span>
    </>
  );
  const statusClass = cn(HOME_CARD_SURFACE, 'flex w-full items-center gap-3.5 p-3.5 text-left narrow:gap-2.5 narrow:px-3');

  return (
    <div className="space-y-5">
      {isWeb ? (
        <button
          type="button"
          role="switch"
          aria-checked={notifsEnabled}
          aria-label="Toggle browser notifications"
          disabled={notifLoading}
          onClick={notifsEnabled ? onDisableNotifs : onEnableNotifs}
          className={cn(statusClass, 'transition-colors hover:bg-[#f7fcf3] focus-visible:outline-primary disabled:opacity-70 dark:hover:bg-accent')}
        >
          {status}
          <SwitchThumb checked={notifsEnabled} />
        </button>
      ) : (
        <div className={statusClass}>
          {status}
          <MenuValue enabled={notifsEnabled}>{notifsEnabled ? 'On' : 'Off'}</MenuValue>
        </div>
      )}

      {!isWeb && (
        <button
          type="button"
          onClick={onEnableNotifs}
          disabled={notifLoading}
          className={SETTINGS_PRIMARY_BUTTON}
        >
          {notifLoading
            ? 'Enabling…'
            : notifsEnabled
              ? 'Manage in system settings'
              : 'Enable notifications'}
        </button>
      )}

      {notifsEnabled && <NotificationPreferences frogName={frogName} />}

      <MenuSection title="More">
        <MenuRow
          icon={<Icon name="inviteFriends" className="size-10" />}
          label="Manage email notifications"
          description="Coming soon"
          onClick={onManageEmail}
        />
      </MenuSection>
    </div>
  );
}

function SignedOutView({ onSignIn, onClose }: { onSignIn: () => void; onClose: () => void }) {
  return (
    <div className="pt-8">
      <button
        onClick={() => {
          onSignIn();
          onClose();
        }}
        type="button"
        className={SETTINGS_PRIMARY_BUTTON}
      >
        <LogIn className="w-5 h-5" />
        Sign In
      </button>
    </div>
  );
}

function PromoCard({
  icon,
  title,
  subtitle,
  actionLabel,
  actionIcon,
  onAction,
  disabled,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
  actionLabel: string;
  actionIcon?: React.ReactNode;
  onAction: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onAction}
      disabled={disabled}
      className="group flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-primary/5 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-70 narrow:gap-2 narrow:px-3"
    >
      {icon && <span className="mr-1 shrink-0">{icon}</span>}
      <span className="min-w-0 flex-1 break-words">
        <span className="block text-[15px] font-black leading-tight tracking-tight">{title}</span>
        <span className="mt-0.5 block text-[12.5px] font-semibold leading-snug text-muted-foreground">{subtitle}</span>
      </span>
      <span className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[14px] bg-primary px-3.5 text-sm font-black tracking-tight text-primary-foreground shadow-[inset_0_2px_0_#ffffff26,0_3px_0_#2c511a] transition-[transform,box-shadow] group-active:translate-y-0.5 group-active:shadow-none motion-reduce:transition-none narrow:px-2.5 narrow:text-[13px]">
        {actionIcon && <span aria-hidden className="narrow:hidden">{actionIcon}</span>}
        {actionLabel}
      </span>
    </button>
  );
}

function WidgetPromoIcon() {
  return (
    <span aria-hidden className="relative block h-12 w-12">
      <span className="absolute inset-0 -rotate-6 overflow-hidden rounded-[14px] bg-white shadow-[0_3px_0_0_rgba(31,74,26,0.45)] ring-1 ring-black/5">
        <img
          src="/widgets/frog-laptop.svg"
          alt=""
          className="absolute -bottom-0.5 -left-1.5 h-[30px] w-[41px] max-w-none -scale-x-100"
        />
        <span className="absolute right-1.5 top-2 flex flex-col gap-1">
          {[0, 1, 2].map((row) => (
            <span key={row} className="flex items-center gap-0.5">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  row === 0 ? 'bg-[#00A53C]' : 'border border-[#d9d9d9] bg-[#fafafa]',
                )}
              />
              <span className="h-1 w-3 rounded-full bg-[#e5e5e5]" />
            </span>
          ))}
        </span>
      </span>
      <img
        src="/widgets/plus.svg"
        alt=""
        className="absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full ring-2 ring-white"
      />
    </span>
  );
}

function ShortcutGrid({
  onOpenFocusTimer,
  onOpenPatterns,
}: {
  onOpenFocusTimer: () => void;
  onOpenPatterns: () => void;
}) {
  const { user } = useAuth();
  const router = useRouter();
  // Share one in-flight request with Today and Patterns while the menu is visible.
  const week = useWeek();
  useReport(user?.uid, 7, week);
  useEffect(() => { router.prefetch('/insights'); }, [router]);
  const shortcuts: { icon: Parameters<typeof Icon>[0]['name']; label: string; onClick: () => void }[] = [
    { icon: 'clock', label: 'Focus timer', onClick: onOpenFocusTimer },
    { icon: 'patterns', label: 'Your patterns', onClick: onOpenPatterns },
    { icon: 'shuffle', label: 'Style Shuffle', onClick: () => openStyleShuffle('menu') },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 md:gap-3">
      {shortcuts.map((shortcut) => (
        <button
          key={shortcut.label}
          type="button"
          onClick={shortcut.onClick}
          className={cn(
            HOME_CARD_SURFACE,
            'group flex min-w-0 flex-col items-center gap-1 px-0.5 pb-2.5 pt-2 transition-[transform,background-color,box-shadow] duration-150 hover:bg-[#f7fcf3] focus-visible:outline-primary active:translate-y-0.5 active:shadow-none dark:hover:bg-accent motion-reduce:transition-none',
          )}
        >
          <Icon name={shortcut.icon} className="size-12 motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 narrow:size-11" />
          <span className="flex flex-1 items-center text-balance text-center text-[11.5px] font-bold leading-tight tracking-tight text-foreground roomy:text-xs lg:text-[13px]">
            {shortcut.label}
          </span>
        </button>
      ))}
    </div>
  );
}

function DarkModeRow({ theme, setTheme }: { theme?: string; setTheme: (t: string) => void }) {
  const dark = theme === 'dark';
  return (
    <MenuRow
      icon={<Icon name="darkMode" className="size-10" />}
      label="Dark mode"
      checked={dark}
      trailing={<SwitchThumb checked={dark} theme />}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    />
  );
}
