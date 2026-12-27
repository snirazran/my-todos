'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthContext';
import { mutate as swrMutate } from 'swr';
import type { JoinIssue, WelcomeGift } from '@/components/ui/invite/WelcomeInvite';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import type { FrogIndices } from '@/lib/friends/indices';
import { useScreenBusy } from '@/lib/popupGate';
import type { Rarity } from '@/lib/skins/catalog';
import { deferred } from '@/lib/deferred';

const WelcomeInvite = deferred(() => import('@/components/ui/invite/WelcomeInvite').then((m) => m.WelcomeInvite));

const STORAGE_KEY = 'frogress_referral_code';

type Invite = {
  code: string;
  inviterName: string;
  inviterIndices?: FrogIndices;
  goal?: { text: string; schedule?: string };
  giftRarity?: Rarity;
  joined?: WelcomeGift;
};

function requestInvite(code: string, joinBuddy = false) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return fetch('/api/invite/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, tz, joinBuddy }),
  });
}

function clearInvite(code: string) {
  try {
    if (localStorage.getItem(STORAGE_KEY) === code) localStorage.removeItem(STORAGE_KEY);
    const url = new URL(window.location.href);
    if (url.searchParams.get('ref') === code) {
      url.searchParams.delete('ref');
      window.history.replaceState(window.history.state, '', url);
    }
  } catch {}
}

/**
 * Captures a ?ref=CODE from the URL and stores it in localStorage,
 * then attempts to claim the referral the first time the user is
 * authenticated.
 */
export function ReferralClaimer() {
  const { user, loading } = useAuth();
  const claimedRef = useRef(false);
  const [invite, setInvite] = useState<Invite | null>(null);

  // Capture ?ref=CODE on mount and persist it
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('ref')?.trim();
      if (code) {
        localStorage.setItem(STORAGE_KEY, code);
        let referrerHost = 'direct';
        try {
          if (document.referrer) referrerHost = new URL(document.referrer).hostname;
        } catch {}
        trackAnalyticsEvent('referral_invite_opened', {
          method: 'link',
          share_surface: 'referral',
          referrer_host: referrerHost,
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

  const claim = useCallback(async (code: string, joinBuddy = false): Promise<JoinIssue | void> => {
    const res = await requestInvite(code, joinBuddy);
    if ([400, 404, 409].includes(res.status)) {
      clearInvite(code);
      return 'expired';
    }
    if (!res.ok) throw new Error('Claim failed');
    const data = await res.json();
    if (data.preview) {
      const { text, schedule, ...preview } = data.preview;
      setInvite({ ...preview, code, goal: { text, schedule } });
      return;
    }
    clearInvite(code);
    void swrMutate(key => typeof key === 'string' &&
      ['/api/skins', '/api/backgrounds', '/api/friends', '/api/buddy'].some(prefix => key.startsWith(prefix)));
    if (data.buddyTask?.text) void swrMutate(key => typeof key === 'string' && key.startsWith('/api/tasks'));
    if (!data.gift) return 'joined';
    setInvite(current => ({
      ...current,
      code,
      inviterName: data.inviterName || 'A friend',
      inviterIndices: data.inviterIndices,
      joined: { gift: data.gift, buddies: !!data.buddyTask?.text },
    }));
  }, []);

  useEffect(() => {
    if (loading || !user || claimedRef.current) return;
    try {
      const code = localStorage.getItem(STORAGE_KEY);
      if (!code) return;
      claimedRef.current = true;
      void claim(code).catch(() => { /* The stored code can be retried next session. */ });
    } catch {}
  }, [user, loading, claim]);

  if (!invite || !user) return null;
  return (
    <WhenFree>
      <WelcomeInvite
        inviterName={invite.inviterName}
        inviterIndices={invite.inviterIndices}
        goal={invite.goal}
        giftRarity={invite.giftRarity}
        joined={invite.joined}
        onJoin={() => claim(invite.code, true).catch(() => 'retry' as const)}
        onClose={() => {
          clearInvite(invite.code);
          setInvite(null);
        }}
      />
    </WhenFree>
  );
}

/**
 * Holds a claim reward back until nothing else owns the screen — the daily
 * streak flow included — then keeps it up. The latch matters: these overlays
 * register themselves as open sheets, so a live busy check would tear down the
 * thing it just let through.
 */
function WhenFree({ children }: { children: ReactNode }) {
  const busy = useScreenBusy();
  const [shown, setShown] = useState(false);
  if (!busy && !shown) setShown(true);
  return shown ? <>{children}</> : null;
}
