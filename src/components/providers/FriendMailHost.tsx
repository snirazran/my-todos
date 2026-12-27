'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthContext';
import { OpenGift } from '@/components/ui/deferredSheets';
import { useFriendMail, type FriendMail } from '@/hooks/useFriendMail';
import { useFrogodoroStore } from '@/lib/frogodoroStore';
import { usePushGreeting } from '@/lib/notifications/pushGreeting';
import { holdAutoPopups, useAutoPopupHold, whenScreenIsFree } from '@/lib/popupGate';
import { deferred } from '@/lib/deferred';

const InvitePopup = deferred(() => import('@/components/ui/friends/InvitePopup').then((m) => m.InvitePopup), { priority: 4 });
const PondMailSheet = deferred(() => import('@/components/ui/friends/PondMailSheet').then((m) => m.PondMailSheet), { priority: 4 });

const MAIL_HOLD = 'friend-mail';
const SEEN_KEY = 'frogress:friend-mail-seen:';
const SEEN_LIMIT = 60;
const OPEN_DELAY_MS = 2200;
const TAPPED_DELAY_MS = 500;
const EXIT_MS = 350;

function readSeen(uid: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY + uid) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function FriendMailHost() {
  const { user } = useAuth();
  const pathname = usePathname();
  return user && pathname === '/' ? <MailOnToday key={user.uid} uid={user.uid} /> : null;
}

function MailOnToday({ uid }: { uid: string }) {
  const { mail } = useFriendMail(uid);
  const [seen, setSeen] = useState(() => readSeen(uid));
  const [shown, setShown] = useState<FriendMail[]>();
  const [open, setOpen] = useState(false);
  const tappedKey = usePushGreeting(state => state.arrival?.mail);
  const focusing = useFrogodoroStore(state => state.timerActive && state.isRunning && state.phase === 'focus');

  const tapped = mail.find(item => item.key === tappedKey);
  const queue = tapped ? [tapped] : focusing ? [] : mail.filter(item => !seen.includes(item.key));
  const wasTapped = !!tapped;
  const queueKey = queue.map(item => item.key).join(' ');
  const queueRef = useRef(queue);
  queueRef.current = queue;

  useEffect(() => {
    if (shown || !queueKey) return;
    return whenScreenIsFree(() => {
      holdAutoPopups(MAIL_HOLD);
      setShown(queueRef.current);
      setOpen(true);
      if (wasTapped) usePushGreeting.setState({ arrival: null });
    }, { initialDelayMs: wasTapped ? TAPPED_DELAY_MS : OPEN_DELAY_MS });
  }, [shown, queueKey, wasTapped]);

  useAutoPopupHold(MAIL_HOLD, !!shown);

  useEffect(() => {
    if (open || !shown) return;
    const timer = window.setTimeout(() => setShown(undefined), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, shown]);

  function close() {
    if (!shown) return;
    const keys = shown.length > 1 ? [...shown, ...mail].map(item => item.key) : [shown[0].key];
    const next = Array.from(new Set([...keys, ...seen])).slice(0, SEEN_LIMIT);
    setSeen(next);
    try {
      localStorage.setItem(SEEN_KEY + uid, JSON.stringify(next));
    } catch {}
    setOpen(false);
  }

  if (!shown?.length) return null;
  if (shown.length > 1) return <PondMailSheet mail={mail} open={open} onClose={close} />;
  const [item] = shown;
  if (item.kind === 'gift') return open ? <OpenGift gift={item.gift} onClose={close} /> : null;
  return open ? <InvitePopup key={item.key} mail={item} onClose={close} /> : null;
}
