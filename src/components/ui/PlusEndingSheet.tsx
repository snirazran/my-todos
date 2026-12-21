'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import useSWR, { mutate } from 'swr';
import { create } from 'zustand';
import { useAuth } from '@/components/auth/AuthContext';
import { PlusMembershipSheet } from '@/components/ui/PlusMembershipSheet';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { whenScreenIsFree } from '@/lib/popupGate';
import {
  PLUS_STATUS_KEY,
  formatPlusDate,
  plusPhase,
  prefetchPlusStatus,
  type PlusStatus,
} from '@/lib/plusStatus';
import { useUIStore } from '@/lib/uiStore';

type Via = 'push' | 'in_app';

const SEEN_KEY = 'frogress_plus_ending_seen';
const DAY_MS = 86_400_000;

const usePlusEndingStore = create<{
  open: boolean;
  via: Via;
  status: PlusStatus | null;
}>(() => ({ open: false, via: 'in_app', status: null }));

let pending = false;

function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function writeSeen(endsAt: string) {
  try {
    localStorage.setItem(SEEN_KEY, endsAt);
  } catch {
    /* ignore */
  }
}

function showPlusEnding(via: Via) {
  if (pending) return;
  pending = true;
  void prefetchPlusStatus()
    .catch(() => null)
    .then((status) => {
      if (status) void mutate(PLUS_STATUS_KEY, status, { revalidate: false });
      const phase = plusPhase(status ?? undefined);
      const endsAt = status?.subscription?.expiresAt;
      if (phase !== 'trial_cancelled' || !endsAt) {
        pending = false;
        if (via === 'push' && status && phase === 'inactive') {
          useUIStore.getState().setPremiumModalOpen(true, 'plus_trial_ended');
        }
        return;
      }
      writeSeen(endsAt);
      whenScreenIsFree(
        () => {
          pending = false;
          usePlusEndingStore.setState({ open: true, via, status });
        },
        { initialDelayMs: via === 'push' ? 400 : 2500 },
      );
    });
}

function endsWhen(iso: string) {
  const startOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOf(new Date(iso)) - startOf(new Date())) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `on ${formatPlusDate(iso)}`;
}

function PlusEndingTriggers() {
  const { user } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fromPush = searchParams.get('plus') === 'ending';
  const manage = searchParams.get('plus') === 'membership';
  const [membership, setMembership] = useState(false);
  const { data } = useSWR<{ plusTrialEndsAt?: string | null }>(
    user ? '/api/user' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const endsAt = data?.plusTrialEndsAt ?? null;

  useEffect(() => {
    if ((!fromPush && !manage) || !user) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('plus');
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    if (manage) setMembership(true);
    else showPlusEnding('push');
  }, [fromPush, manage, user]);

  useEffect(() => {
    if (!endsAt || pathname !== '/') return;
    if (readSeen() === endsAt) return;
    showPlusEnding('in_app');
  }, [endsAt, pathname]);

  return membership && user ? <PlusMembershipSheet open onClose={() => setMembership(false)} /> : null;
}

export function PlusEndingHost() {
  const { open, via, status } = usePlusEndingStore();
  return (
    <>
      <Suspense fallback={null}>
        <PlusEndingTriggers />
      </Suspense>
      <PlusEndingSheet
        open={open}
        via={via}
        status={status}
        onClose={() => usePlusEndingStore.setState({ open: false })}
      />
    </>
  );
}

function PlusEndingSheet({
  open,
  via,
  status,
  onClose,
}: {
  open: boolean;
  via: Via;
  status: PlusStatus | null;
  onClose: () => void;
}) {
  const sub = status?.subscription;
  const endsAt = sub?.expiresAt ?? null;
  useEffect(() => {
    if (!open) return;
    trackAnalyticsEvent('plus_ending_viewed', { via, store: sub?.store });
  }, [open, via, sub?.store]);

  if (!status) return null;
  return (
    <PlusMembershipSheet
      open={open}
      onClose={onClose}
      previewStatus={status}
      ending={{
        heading: endsAt ? `Plus ends ${endsWhen(endsAt)}` : 'Plus is ending',
        onManage: () => trackAnalyticsEvent('plus_ending_tapped', { via, store: sub?.store }),
      }}
    />
  );
}
