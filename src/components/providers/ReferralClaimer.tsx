'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BuddySheet, GoalSummary } from '@/components/ui/buddy/BuddySheet';
import { PRIMARY_BUTTON } from '@/components/ui/quick-add/kit';
import { useAuth } from '@/components/auth/AuthContext';
import { mutate as swrMutate } from 'swr';
import { GiftClaimRewardOverlay } from '@/components/ui/GiftClaimRewardOverlay';
import { SharedTaskClaimPopup } from '@/components/ui/SharedTaskClaimPopup';
import type { ItemDef } from '@/lib/skins/catalog';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { useScreenBusy } from '@/lib/popupGate';

const STORAGE_KEY = 'frogress_referral_code';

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
  const [preview, setPreview] = useState<{
    code: string;
    inviterName: string;
    text: string;
    schedule: string;
    giftName: string;
  } | null>(null);
  const [joining, setJoining] = useState(false);
  const [issue, setIssue] = useState<'expired' | 'retry' | null>(null);
  const [claimedGift, setClaimedGift] = useState<{
    gift: ItemDef;
    inviterName: string;
  } | null>(null);
  const [sharedTask, setSharedTask] = useState<{
    text: string;
    partnerName: string;
  } | null>(null);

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

  const handleResponse = useCallback(async (code: string, res: Response, joinBuddy = false) => {
    if ([400, 404, 409].includes(res.status)) {
      clearInvite(code);
      if (joinBuddy) setIssue('expired');
      return;
    }
    if (!res.ok) throw new Error('Claim failed');
    const data = await res.json();
    if (data.preview) {
      setPreview({ ...data.preview, code });
      return;
    }
    clearInvite(code);
    setPreview(null);
    void swrMutate(key => typeof key === 'string' &&
      ['/api/skins', '/api/backgrounds', '/api/friends', '/api/buddy'].some(prefix => key.startsWith(prefix)));
    const inviterName = data.inviterName || 'A friend';
    if (data.gift) setClaimedGift({ gift: data.gift as ItemDef, inviterName });
    if (data.buddyTask?.text) {
      void swrMutate(key => typeof key === 'string' && key.startsWith('/api/tasks'));
      setSharedTask({ text: data.buddyTask.text, partnerName: data.buddyTask.partnerName || inviterName });
    }
  }, []);

  useEffect(() => {
    if (loading || !user || claimedRef.current) return;
    try {
      const code = localStorage.getItem(STORAGE_KEY);
      if (!code) return;
      claimedRef.current = true;
      void requestInvite(code)
        .then(res => handleResponse(code, res))
        .catch(() => { /* The stored code can be retried next session. */ });
    } catch {}
  }, [user, loading, handleResponse]);

  if (preview && user) {
    const dismiss = () => {
      clearInvite(preview.code);
      setPreview(null);
    };
    const name = preview.inviterName.trim().split(/\s+/)[0];
    const join = async () => {
      setJoining(true);
      setIssue(null);
      try {
        const response = await requestInvite(preview.code, true);
        await handleResponse(preview.code, response, true);
      } catch {
        setIssue('retry');
      } finally {
        setJoining(false);
      }
    };
    return (
      <WhenFree>
        <BuddySheet
          open step="join" title={'Join ' + name + '?'} onClose={dismiss} busy={joining}
          subtitle="You’ll become friends and see when each of you finishes this goal."
          footer={
            <>
              {issue && <p role="alert" className="mb-3 text-center text-sm font-medium text-rose-700 dark:text-rose-300">
                {issue === 'expired' ? 'This invite is no longer available.' : 'Couldn’t join. Check your connection and try again.'}
              </p>}
              <button type="button" className={PRIMARY_BUTTON} disabled={joining} onClick={issue === 'expired' ? dismiss : join}>
                <span className="truncate">{issue === 'expired' ? 'Close' : joining ? 'Joining…' : 'Join ' + name}</span>
              </button>
              {issue !== 'expired' && <button type="button" disabled={joining} onClick={dismiss} className="mt-3 min-h-11 w-full text-sm font-semibold text-muted-foreground">Not now</button>}
            </>
          }
        >
          <GoalSummary text={preview.text} schedule={preview.schedule} />
          <p className="mt-4 text-balance text-center text-sm text-foreground/75">
            {name} picked a welcome gift for you, too. You’ll get <strong>{preview.giftName}</strong> when you join.
          </p>
        </BuddySheet>
      </WhenFree>
    );
  }

  if (claimedGift) {
    return (
      <WhenFree>
        <GiftClaimRewardOverlay
          gift={claimedGift.gift}
          inviterName={claimedGift.inviterName}
          onClose={() => setClaimedGift(null)}
        />
      </WhenFree>
    );
  }

  if (sharedTask) {
    return (
      <WhenFree>
        <SharedTaskClaimPopup
          text={sharedTask.text}
          partnerName={sharedTask.partnerName}
          onClose={() => setSharedTask(null)}
        />
      </WhenFree>
    );
  }

  return null;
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
