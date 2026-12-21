'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import { enableWebPush, isWebPushSupported, webPushPermission } from '@/lib/webPush';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { cn } from '@/lib/utils';
import type { OnboardingStepProps } from './types';
import {
  OnboardingHeading,
  OnboardingSpeechBubble,
  ONBOARDING_FLOW_TOP_CLASS,
  ONBOARDING_FOOTER_SPACER_CLASS,
  ONBOARDING_SPLIT_STEP_CLASS,
} from './OnboardingFrogHeader';
import { OnboardingButton, OnboardingFooter } from './OnboardingFooter';

type PermissionStatus = 'granted' | 'denied' | 'dismissed' | 'unsupported' | 'later' | 'failed';
type PermissionOutcome = 'prompted' | 'already_set' | 'skipped';
type ReportPermission = (status: PermissionStatus, outcome: PermissionOutcome) => void;

function reportPermission(status: PermissionStatus, outcome: PermissionOutcome) {
  trackAnalyticsEvent('notification_permission_result', { status, outcome });
}

function permissionStatus(state: string): PermissionStatus {
  if (state === 'granted' || state === 'denied' || state === 'unsupported') return state;
  return 'dismissed';
}

export async function canOfferNotifications() {
  try {
    if (Capacitor.isNativePlatform()) {
      const status = await FirebaseMessaging.checkPermissions();
      return status.receive === 'prompt' || status.receive === 'prompt-with-rationale';
    }
    return (await isWebPushSupported()) && webPushPermission() === 'default';
  } catch {
    return false;
  }
}

async function enableNotifications(report: ReportPermission) {
  if (Capacitor.isNativePlatform()) {
    let status = await FirebaseMessaging.checkPermissions();
    const prompted =
      status.receive === 'prompt' || status.receive === 'prompt-with-rationale';
    if (prompted) {
      status = await FirebaseMessaging.requestPermissions();
    }
    report(permissionStatus(status.receive), prompted ? 'prompted' : 'already_set');
    if (status.receive !== 'granted') return;

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const { token } = await FirebaseMessaging.getToken();
    if (token) {
      await fetch('/api/notifications/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ fcmToken: token, timezone, platform: Capacitor.getPlatform(), companion: true }),
      });
    }
    return;
  }

  if (!(await isWebPushSupported())) {
    report('unsupported', 'already_set');
    return;
  }
  const before = webPushPermission();
  try {
    await enableWebPush(true);
  } finally {
    report(permissionStatus(webPushPermission()), before === 'default' ? 'prompted' : 'already_set');
  }
}

export default function NotificationStep({ selections, onNext, saving, direction }: OnboardingStepProps) {
  const frogName = selections.frogName?.[0]?.trim() || 'Cookie';
  const [requesting, setRequesting] = useState(false);

  const handleEnable = async () => {
    setRequesting(true);
    let reported = false;
    const report: ReportPermission = (status, outcome) => {
      reported = true;
      reportPermission(status, outcome);
    };
    try {
      await enableNotifications(report);
    } catch {
      // Permission setup is best-effort; onboarding should still continue.
      if (!reported) reportPermission('failed', 'prompted');
    } finally {
      setRequesting(false);
      onNext();
    }
  };

  const handleLater = () => {
    reportPermission('later', 'skipped');
    onNext();
  };

  return (
    <div className={cn('flex-1 flex flex-col relative', ONBOARDING_SPLIT_STEP_CLASS)}>
      <OnboardingSpeechBubble message="Would a little nudge help?" />
      <motion.div
        key="notifications"
        custom={direction}
        initial={{ opacity: 0, x: direction * 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className={cn('relative z-20 flex flex-col items-center', ONBOARDING_FLOW_TOP_CLASS)}
      >
        <OnboardingHeading title={`A note from ${frogName}`} />
        <motion.div
          initial={{ opacity: 0, y: -18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 320, damping: 24 }}
          className="mt-5 flex w-full items-center gap-3 rounded-[22px] border border-border/50 bg-card/95 px-3.5 py-3 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)] backdrop-blur md:max-w-md"
        >
          <img src="/frogress-icon.png" alt="" className="h-11 w-11 shrink-0 rounded-[12px] shadow-sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-[15px] font-black text-foreground">{frogName}</p>
              <span className="text-xs font-semibold text-muted-foreground">now</span>
            </div>
            <p className="text-[15px] text-foreground/90">Let’s pick one small thing for today. I’m rooting for you!</p>
          </div>
        </motion.div>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          Get the reminders you set and up to one daily note about streaks, trips or goals. Change this anytime in Settings.
        </p>
      </motion.div>

      <div className={ONBOARDING_FOOTER_SPACER_CLASS} />

      <OnboardingFooter>
        <OnboardingButton onClick={handleEnable} disabled={saving} loading={requesting}>
          Turn on reminders
        </OnboardingButton>
        <OnboardingButton variant="ghost" onClick={handleLater} disabled={saving || requesting}>
          Maybe later
        </OnboardingButton>
      </OnboardingFooter>
    </div>
  );
}
