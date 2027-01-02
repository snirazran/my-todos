'use client';

import { SWRConfig } from 'swr';
import { ThemeProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { NotificationProvider } from '@/components/providers/NotificationProvider';
import { PushNotificationInit } from '@/components/providers/PushNotificationInit';
import { GlobalTimer } from '@/components/providers/GlobalTimer';
import { WeekStartSync } from '@/components/providers/WeekStartSync';
import GlobalFrogodoroMini from '@/components/providers/GlobalFrogodoroMini';
import { LiveTimerController } from '@/components/providers/LiveTimerController';
import { GlobalSkinRotation } from '@/components/ui/SkinRotation';
import { ReferralClaimer } from '@/components/providers/ReferralClaimer';
import { FriendLinkClaimer } from '@/components/providers/FriendLinkClaimer';
import { GiftLinkClaimer } from '@/components/providers/GiftLinkClaimer';
import { FriendMailHost } from '@/components/providers/FriendMailHost';
import { MemoryHost } from '@/components/providers/MemoryHost';
import { BuddyApprovalBanner } from '@/components/ui/BuddyApprovalBanner';
import { DeepLinkHandler } from '@/components/providers/DeepLinkHandler';
import { TaskSyncProvider } from '@/components/providers/TaskSyncProvider';
import { StreakCheckInProvider } from '@/components/providers/StreakCheckInProvider';
import { CrossGiftProvider } from '@/components/providers/CrossGiftProvider';
import { HopPrizeHost } from '@/components/fly-game/HopPrizeHost';
import { LeapHost } from '@/components/leap/LeapHost';
import { OnboardingGate } from '@/components/providers/OnboardingGate';
import { AnalyticsProvider } from '@/components/providers/AnalyticsProvider';
import { AdPixels } from '@/components/providers/AdPixels';
import { AdConsentBanner } from '@/components/ui/AdConsentBanner';
import { HintCoach } from '@/components/ui/HintCoach';
import { QuestRewardRevealHost } from '@/components/ui/questRewardReveal';
import { RewardRollHost } from '@/components/ui/RewardRoll';
import { BonusHost } from '@/components/ui/bonus/BonusHost';
import { deferred } from '@/lib/deferred';
import { ButtonHaptics } from '@/components/providers/ButtonHaptics';
import { FlyGameClaimer } from '@/components/providers/FlyGameClaimer';
import { FocusTimerLauncher } from '@/components/providers/FocusTimerLauncher';
import { FocusReviewGate } from '@/components/providers/FocusReviewGate';
import { ErrorReporter } from '@/components/providers/ErrorReporter';
import { VersionWatcher } from '@/components/providers/VersionWatcher';
import { WidgetSyncProvider } from '@/components/providers/WidgetSyncProvider';

const PrizePeekHost = deferred(
  () => import('@/components/ui/win/PrizePeek').then((m) => m.PrizePeekHost),
  { host: true, priority: 3 },
);

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      enableColorScheme
      disableTransitionOnChange
    >
      <SWRConfig
        value={{
          revalidateOnFocus: false,
          revalidateOnReconnect: false,
        }}
      >
        <TaskSyncProvider>
          <NotificationProvider>
            <ErrorReporter />
            <VersionWatcher />
            <ButtonHaptics />
            <AdPixels />
            <AdConsentBanner />
            <AnalyticsProvider />
            <GlobalTimer />
            <WeekStartSync />
            <GlobalFrogodoroMini />
            <FocusTimerLauncher />
            <FocusReviewGate />
            <LiveTimerController />
            <GlobalSkinRotation />
            <PushNotificationInit />
            <ReferralClaimer />
            <FriendLinkClaimer />
            <GiftLinkClaimer />
            <FlyGameClaimer />
            <BuddyApprovalBanner />
            <DeepLinkHandler />
            <StreakCheckInProvider />
            <LeapHost />
            <FriendMailHost />
            <MemoryHost />
            <HopPrizeHost />
            <CrossGiftProvider />
            <OnboardingGate />
            <HintCoach />
            <QuestRewardRevealHost />
            <RewardRollHost />
            <BonusHost />
            <PrizePeekHost />
            <WidgetSyncProvider />
            {children}
          </NotificationProvider>
        </TaskSyncProvider>
      </SWRConfig>
    </ThemeProvider>
  );
}
