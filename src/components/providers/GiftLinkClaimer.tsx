'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthContext';
import { useScreenBusy } from '@/lib/popupGate';
import { GIFT_LINK_KEY, validGiftId } from '@/lib/friends/gifts';
import { giftAction, GiftMoment, GiftPanel, primary } from '@/components/ui/friends/GiftKit';
import { OpenGift } from '@/components/ui/friends/GiftInbox';

export function GiftLinkClaimer() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const busy = useScreenBusy();
  const [id, setId] = useState('');
  const [opened, setOpened] = useState(false);
  const [preview, setPreview] = useState<{ from?: string; issue?: string }>();
  const landing = pathname === '/' || pathname === '/welcome';
  useEffect(() => {
    // Keep the bearer token out of HTTP logs and through sign-in redirects.
    const url = new URL(window.location.href);
    const token = new URLSearchParams(url.hash.slice(1)).get('gift');
    if (validGiftId(token)) {
      setId(token);
      try {
        localStorage.setItem(GIFT_LINK_KEY, token);
        url.hash = '';
        window.history.replaceState(window.history.state, '', url);
      } catch {}
    } else {
      try {
        const saved = localStorage.getItem(GIFT_LINK_KEY);
        if (validGiftId(saved)) setId(saved);
      } catch {}
    }
  }, [pathname]);

  useEffect(() => {
    if (!id || loading || !user?.uid || !landing) return;
    let active = true;
    void giftAction<{ from: string }>({ action: 'preview', id })
      .then(data => { if (active) setPreview(data); })
      .catch(e => { if (active) setPreview({ issue: e.message }); });
    return () => { active = false; };
  }, [id, loading, user?.uid, landing]);

  useEffect(() => {
    if (!busy && !loading && id && landing && (!user || preview)) setOpened(true);
  }, [busy, loading, id, landing, user, preview]);

  function dismiss() {
    try {
      if (localStorage.getItem(GIFT_LINK_KEY) === id) localStorage.removeItem(GIFT_LINK_KEY);
    } catch {}
    setId('');
    setOpened(false);
    setPreview(undefined);
  }
  if (!opened || !landing || !id) return null;
  if (user && preview?.from) return <OpenGift gift={{ id, from: preview.from, createdAt: Date.now() }} onClose={dismiss} />;
  if (user && !preview) return null;
  return <GiftPanel title="A gift for you" onClose={dismiss}>
    <GiftMoment wrapped />
    {user ? <p role="alert" className="text-center text-sm font-bold">{preview?.issue}</p> :
      <Link className={primary} href="/login" onClick={() => setOpened(false)}>Sign in to unwrap</Link>}
  </GiftPanel>;
}
