'use client';

import { useEffect, useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { PondWordmark } from './PondWordmark';
import { PlusEarnedStrip, PlusGoldButton } from './plus/PlusKit';
import { PlanPond } from './plus/PlusPlayground';
import { PlusComparison } from './plus/PlusComparison';
import styles from './plus/UpgradeOffer.module.css';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { trialReminderAt } from '@/lib/plus/trialDates';
import {
  APPLE_SUBSCRIPTIONS, PLAY_SUBSCRIPTIONS, formatPlusDate, manageTarget,
  openExternal, plusPhase, storeName, usePlusStatus, type PlusPhase, type PlusStatus,
} from '@/lib/plusStatus';
import { PlusUpgradeModal } from '@/components/ui/deferredSheets';
import { cn } from '@/lib/utils';

type View = 'status' | 'compare' | 'leaving';

const HEADLINES: Record<PlusPhase, string> = {
  trial: 'Your free trial is active',
  trial_cancelled: 'Trial renewal is off',
  active: 'Your Plus plan is active',
  cancelled: 'Auto-renew is off',
  billing_issue: 'Check your payment method',
  gift: 'You’ve got Plus as a gift',
  preview: 'Your Plus preview is active',
  inactive: 'No active Plus plan',
};

const outlineButton = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[var(--stroke)] px-3 py-2 text-[15px] font-bold leading-tight hover:bg-muted';

function trialAdvice(sub: NonNullable<PlusStatus['subscription']>) {
  if (sub.store !== 'app_store' || !sub.expiresAt) {
    return 'Cancel before your trial ends to avoid the first charge.';
  }
  const cutoff = new Date(Date.parse(sub.expiresAt) - 24 * 60 * 60 * 1000);
  if (cutoff.getTime() <= Date.now()) {
    return 'Your trial ends within 24 hours. Check billing with Apple now.';
  }
  const local = cutoff.toLocaleString('en-US', {
    month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  });
  return `Apple recommends cancelling at least 24 hours before it ends, by ${local}.`;
}

function MemberPond() {
  const { indices } = useWardrobeIndices(true);
  return <div className={styles.memberPond}><PlanPond look={indices} membership /></div>;
}

function TrialReminder({ end }: { end: string }) {
  const notifications = useNotificationStatus();
  const reminder = trialReminderAt(new Date(end));
  if (reminder.getTime() <= Date.now()) return null;
  if (notifications.isEnabled) return (
    <p className="mt-3 text-center text-xs font-semibold text-primary">We’ll remind you on {formatPlusDate(reminder.toISOString())}</p>
  );
  if (!notifications.canEnable) return null;
  return (
    <button type="button" className={styles.compare} disabled={notifications.loading}
      onClick={() => void notifications.enableOrConfigure()}>
      <Bell size={16} aria-hidden /> Enable trial reminders
    </button>
  );
}

function PlanSummary({ status, phase, heading }: { status: PlusStatus; phase: PlusPhase; heading?: string }) {
  const sub = status.subscription;
  const end = sub?.expiresAt ?? status.premiumUntil;
  const trial = phase === 'trial';
  const dateLabel = trial ? 'Paid plan starts' : phase === 'active' ? 'Renews' : 'Access until';
  const date = end && new Date(end).getFullYear() < 9999 ? formatPlusDate(end, true) : null;
  const plan = sub?.plan === 'monthly' ? 'Monthly' : sub?.plan === 'yearly' ? 'Yearly' : 'Plus';
  const store = storeName(sub?.store);
  return (
    <section className="px-[var(--gutter)] text-center">
      <h2 className="text-balance text-2xl font-black leading-tight tracking-tight">{heading ?? HEADLINES[phase]}</h2>
      {sub ? (
        <>
          <div className={cn(styles.billing, 'text-left')}>
            <div><span>{trial ? 'After trial' : 'Plan'}</span><b>{plan} · {store}</b></div>
            <div><span>{phase === 'billing_issue' ? 'Billing' : dateLabel}</span>
              <b>{phase === 'billing_issue' ? 'Payment issue' : date ?? 'Check with your store'}</b>
            </div>
          </div>
          <p className="text-pretty text-[13px] font-medium leading-relaxed text-muted-foreground">
            {phase === 'billing_issue' ? `Check your payment details with ${store} to avoid losing access.`
              : trial ? `Your trial converts to a paid plan automatically. ${trialAdvice(sub)}`
              : sub.willRenew ? `Check your renewal price or change your plan with ${store}.`
              : 'Your plan won’t renew. You can turn renewal back on with your billing provider.'}
          </p>
          {trial && end && <TrialReminder end={end} />}
        </>
      ) : phase === 'gift' && (
        <p className="mt-3 text-sm font-semibold">{date ? `Available until ${date}. ` : ''}No automatic charge for this gift.</p>
      )}
    </section>
  );
}

function StoreHelp() {
  return (
    <div className="mt-3 px-5 text-center text-sm font-semibold">
      <p>Check subscriptions with your billing provider. For web purchases, use the link in your receipt email.</p>
      <div className="flex justify-center gap-6 text-primary">
        <a className="py-3 underline" href={APPLE_SUBSCRIPTIONS} target="_blank" rel="noreferrer">Apple</a>
        <a className="py-3 underline" href={PLAY_SUBSCRIPTIONS} target="_blank" rel="noreferrer">Google Play</a>
      </div>
    </div>
  );
}

export function PlusMembershipSheet({
  open, onClose, fallbackUntil, previewStatus, frogName, ending,
}: {
  open: boolean;
  onClose: () => void;
  fallbackUntil?: string | null;
  previewStatus?: PlusStatus | null;
  frogName?: string;
  ending?: { heading: string; onManage: () => void };
}) {
  const { data, error, mutate, isValidating } = usePlusStatus(open && !previewStatus);
  const status = previewStatus ?? data;
  const phase = plusPhase(status);
  const sub = status?.subscription;
  const earned = status?.earned;
  const target = manageTarget(status);
  const [view, setView] = useState<View>('status');
  const [openedStore, setOpenedStore] = useState(false);
  const canCancel = phase === 'trial' || phase === 'active';
  const leaving = view === 'leaving' && canCancel;
  const comparing = view === 'compare';
  const trial = phase === 'trial';
  const store = sub?.store === 'web' ? 'your billing portal' : storeName(sub?.store);
  const failed = !previewStatus && !!error;

  useEffect(() => {
    if (!open) {
      setView('status');
      setOpenedStore(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !openedStore || previewStatus) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        setOpenedStore(false);
        void mutate();
      }
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [open, openedStore, previewStatus, mutate]);

  if (phase === 'preview' && status?.preview) {
    return (
      <PlusUpgradeModal open={open} onClose={onClose} placement="plus_preview_active"
        previewSnapshot={{ preview: status.preview, earned: earned ?? { flies: 0, rareItems: 0 } }} />
    );
  }

  const visitStore = () => {
    if (target?.kind !== 'url') return;
    if (ending) {
      ending.onManage();
      openExternal(target.url);
      onClose();
      return;
    }
    if (leaving) trackAnalyticsEvent('plus_cancel_continued', { phase, store: sub?.store });
    setView('status');
    setOpenedStore(true);
    openExternal(target.url);
  };
  const keep = () => {
    trackAnalyticsEvent('plus_cancel_kept', { phase, store: sub?.store });
    setView('status');
  };
  const showEarned = earned && (earned.flies > 0 || earned.rareItems > 0);
  const end = formatPlusDate(sub?.expiresAt);
  const title = leaving ? trial ? 'Cancel your free trial?' : 'Leave Plus?' : 'Frogress Plus';

  return (
    <BaseSheet open={open} onOpenChange={(next) => !next && onClose()} zIndex={1360}
      hideHandle showClose={false} className={cn(styles.membership, 'border-0 sm:max-w-[462px]')}>
      {({ bindScroll }) => (
        <div role="dialog" aria-modal="true" aria-label={title}
          className="flex max-h-[min(92dvh,810px)] flex-col sm:max-h-[min(810px,calc(100dvh-3rem))]">
          <header className={styles.toolbar}>
            {(leaving || comparing) && (
              <button type="button" aria-label="Back" className={styles.back} onClick={() => setView('status')}>
                <ChevronLeft aria-hidden />
              </button>
            )}
            <PondWordmark plus className={styles.brand} />
            <button type="button" onClick={onClose} aria-label="Close Plus" className={styles.close}>
              <X className="size-5" strokeWidth={2.75} aria-hidden />
            </button>
          </header>
          <div key={leaving ? 'leaving' : comparing ? 'compare' : 'status'} ref={bindScroll}
            className={styles.scroll} role="region" tabIndex={0} aria-label={comparing ? 'Free and Plus comparison' : title}>
            {comparing ? <PlusComparison frogName={frogName} /> : leaving ? (
              <>
                <div className="px-[var(--gutter)] pt-5 text-center">
                  <h2 className="text-balance text-2xl font-black leading-tight tracking-tight">{title}</h2>
                  <p className="mt-2 text-pretty text-sm font-medium leading-snug text-muted-foreground">
                    {trial && sub
                      ? `Your trial ends ${end}. ${trialAdvice(sub)}`
                      : `Your plan renews ${end}. Confirm cancellation with your billing provider to stop renewal.`}
                  </p>
                  {showEarned && <PlusEarnedStrip earned={earned} label="Earned with Plus" className="mt-3" />}
                  <p className="mt-3 text-[13px] font-bold">You keep your frog, tasks and collected rewards.</p>
                </div>
                <PlusComparison leaving frogName={frogName} />
              </>
            ) : (
              <>
                <MemberPond />
                {failed && (
                  <div role="alert" className="px-5 py-2 text-center text-sm font-semibold">
                    We couldn’t refresh your plan.
                    {!status && fallbackUntil && <p>Last known access until {formatPlusDate(fallbackUntil)}.</p>}
                    <button type="button" disabled={isValidating} className={styles.compare} onClick={() => void mutate()}>Try again</button>
                  </div>
                )}
                {!status && !failed ? <div role="status" className="p-5"><Skeleton className="h-36 rounded-2xl" /><span className="sr-only">Checking Plus status</span></div> : null}
                {status && <PlanSummary status={status} phase={phase} heading={ending?.heading} />}
                {(status ? phase === 'inactive' : failed) && <StoreHelp />}
                {showEarned && <PlusEarnedStrip earned={earned} label="Earned with Plus" className="mx-4 mt-4" />}
                {status?.isPremium && (
                  <button type="button" className={styles.compare} onClick={() => setView('compare')}>
                    See all Plus benefits <ChevronRight size={17} aria-hidden />
                  </button>
                )}
                {openedStore && !previewStatus && (
                  <button type="button" className={styles.compare} onClick={() => void mutate()}>Refresh status</button>
                )}
              </>
            )}
          </div>
          <footer className={cn(styles.dock, 'space-y-3 border-t border-border/60')}>
            {leaving ? (
              <>
                <PlusGoldButton onClick={keep}>{trial ? 'Keep my trial' : 'Keep Plus'}</PlusGoldButton>
                {target?.kind === 'url' && (
                  <button type="button" onClick={visitStore} className={outlineButton}>
                    Continue to cancel <ExternalLink size={16} aria-hidden />
                  </button>
                )}
                <p className="text-center text-xs font-semibold text-muted-foreground">
                  {target?.kind === 'steps' ? target.steps : `Confirm with ${store} to cancel. Nothing has changed yet.`}
                </p>
              </>
            ) : comparing || !target ? (
              <PlusGoldButton onClick={comparing ? () => setView('status') : onClose}>{comparing ? 'Back to my plan' : 'Done'}</PlusGoldButton>
            ) : (
              <>
                {target.kind === 'url' ? (
                  <PlusGoldButton onClick={visitStore}>
                    {target.label} <ExternalLink className="ml-2" size={16} aria-hidden />
                  </PlusGoldButton>
                ) : <p className="text-sm font-semibold">{target.steps}</p>}
                {ending && <button type="button" className={outlineButton} onClick={onClose}>Not now</button>}
                {canCancel && (
                  <button type="button" className={outlineButton} onClick={() => {
                    trackAnalyticsEvent('plus_cancel_viewed', { phase, store: sub?.store });
                    setView('leaving');
                  }}>{target.kind === 'steps' ? 'How to cancel' : trial ? 'Cancel free trial' : 'Cancel subscription'}</button>
                )}
              </>
            )}
          </footer>
        </div>
      )}
    </BaseSheet>
  );
}
