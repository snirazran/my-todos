'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { isQuickAddLink, requestQuickAdd } from '@/lib/widget/quickAdd';
import { GIFT_LINK_KEY, validGiftId } from '@/lib/friends/gifts';

const APP_HOSTS = ['frogress.com', 'www.frogress.com'];
const configuredLinkHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_LINK_DOMAIN
  ?.replace(/^https?:\/\//, '')
  .replace(/\/.*$/, '')
  .trim();
const ALLOWED_HOSTS = new Set(
  [...APP_HOSTS, configuredLinkHost].filter(Boolean),
);
const REFERRAL_STORAGE_KEY = 'frogress_referral_code';
const FRIEND_STORAGE_KEY = 'frogress_friend_code';
const LAUNCH_LINK_KEY = 'frogress_launch_link';

function persistInviteParams(url: URL) {
  try {
    const gift = new URLSearchParams(url.hash.slice(1)).get('gift');
    if (validGiftId(gift)) localStorage.setItem(GIFT_LINK_KEY, gift);
    const ref = url.searchParams.get('ref')?.trim();
    if (ref) localStorage.setItem(REFERRAL_STORAGE_KEY, ref);
    const friend = url.searchParams.get('friend')?.trim();
    if (friend) localStorage.setItem(FRIEND_STORAGE_KEY, friend);
  } catch {
    /* ignore */
  }
}

function applyDeepLink(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    if (!ALLOWED_HOSTS.has(url.hostname)) return;

    persistInviteParams(url);

    // A command, not a destination — never navigate to it. See lib/widget/quickAdd.
    if (isQuickAddLink(url)) {
      requestQuickAdd();
      return;
    }

    const target = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (target === current) return;
    if (!url.search && !url.hash && url.pathname === window.location.pathname) return;

    window.location.href = `${window.location.origin}${target}`;
  } catch {
    /* ignore malformed URLs */
  }
}

function isNewLaunchLink(url: string) {
  try {
    if (sessionStorage.getItem(LAUNCH_LINK_KEY) === url) return false;
    sessionStorage.setItem(LAUNCH_LINK_KEY, url);
  } catch {
    /* ignore */
  }
  return true;
}

export function DeepLinkHandler() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let handle: PluginListenerHandle | undefined;

    void App.getLaunchUrl().then((res) => {
      if (res?.url && isNewLaunchLink(res.url)) applyDeepLink(res.url);
    });

    void App.addListener('appUrlOpen', (event) => {
      applyDeepLink(event.url);
    }).then((h) => {
      handle = h;
    });

    return () => {
      void handle?.remove();
    };
  }, []);

  return null;
}
