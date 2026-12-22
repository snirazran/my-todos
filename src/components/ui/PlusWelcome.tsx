'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { create } from 'zustand';
import useSWR, { mutate } from 'swr';
import { Bell } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { RewardFly } from '@/components/ui/FlyAmount';
import type { FrogHandle } from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { PondWordmark } from '@/components/ui/PondWordmark';
import { tricks } from '@/components/ui/plus/PlusExamples';
import { PlusGoldButton } from '@/components/ui/plus/PlusKit';
import { ThanksPond } from '@/components/ui/plus/PlusPlayground';
import { useNotificationStatus } from '@/hooks/useNotificationStatus';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { hapticCelebrate, hapticSelect } from '@/lib/haptics';
import { playCelebrate, playPop } from '@/lib/catchSounds';
import { PLUS_PERKS } from '@/lib/plusPaywall';
import { useAutoPopupHold, whenScreenIsFree } from '@/lib/popupGate';
import {
  PLUS_STATUS_KEY,
  formatPlusDate,
  plusPhase,
  prefetchPlusStatus,
  type PlusStatus,
} from '@/lib/plusStatus';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { cn } from '@/lib/utils';
import offer from './plus/UpgradeOffer.module.css';
import styles from './plus/PlusThanks.module.css';

const DAY_MS = 86_400_000;
const REMINDER_LEAD_DAYS = 2;
const HEART = 0;
const FLIGHT_DELAY_MS = 650;
const DAWN_MS = FLIGHT_DELAY_MS + tricks[HEART].seconds * 1000;
const SETTLE_MS = DAWN_MS + 1900;

type Act = 'night' | 'flight' | 'dawn' | 'settled';

const PERKS = [
  { value: PLUS_PERKS.flies.plus, label: 'quest flies', art: <RewardFly size={52} /> },
  { value: PLUS_PERKS.gifts.plus, label: 'prizes per gift', art: <Icon name="closetGifts" size={40} /> },
  { value: PLUS_PERKS.special.plus, label: 'Special picks a day', art: <Icon name="store" size={40} /> },
  { value: PLUS_PERKS.lilyPad.plus, label: 'free Lily Pad a month', art: <Icon name="lilyPad" size={40} /> },
];

const usePlusWelcomeStore = create<{
  open: boolean;
  status: PlusStatus | null;
}>(() => ({ open: false, status: null }));

let pending = false;

export function showPlusWelcome() {
  if (pending) return;
  pending = true;
  void prefetchPlusStatus()
    .catch(() => null)
    .then((status) => {
      if (status) void mutate(PLUS_STATUS_KEY, status, { revalidate: false });
      whenScreenIsFree(
        () => {
          pending = false;
          usePlusWelcomeStore.setState({ open: true, status });
        },
        { initialDelayMs: 1200 },
      );
    });
}

export function PlusWelcomeHost() {
  const { open, status } = usePlusWelcomeStore();
  return (
    <PlusWelcomeCelebration
      open={open}
      status={status}
      onDone={() => usePlusWelcomeStore.setState({ open: false })}
    />
  );
}

function trialInfo(status: PlusStatus | null | undefined) {
  const sub = status?.subscription;
  if (plusPhase(status ?? undefined) !== 'trial' || !sub?.expiresAt) return null;
  const end = new Date(sub.expiresAt).getTime();
  return {
    endsOn: formatPlusDate(sub.expiresAt),
    remindOn: formatPlusDate(new Date(end - REMINDER_LEAD_DAYS * DAY_MS).toISOString()),
    canRemind: end - Date.now() > REMINDER_LEAD_DAYS * DAY_MS,
  };
}

export function PlusWelcomeCelebration({
  open = true,
  onDone,
  status,
}: {
  open?: boolean;
  onDone: () => void;
  status?: PlusStatus | null;
}) {
  return (
    <AnimatePresence>
      {open && <ThanksDialog status={status} onDone={onDone} />}
    </AnimatePresence>
  );
}

function ThanksDialog({ status, onDone }: { status?: PlusStatus | null; onDone: () => void }) {
  const open = useIsPresent();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const inShop = usePathname() === '/shop';
  const { user } = useAuth();
  const { indices } = useWardrobeIndices(true);
  const { data: me } = useSWR<{ frogName?: string | null }>(
    user ? '/api/user' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const trial = useMemo(() => trialInfo(status), [status]);
  const frogName = me?.frogName?.trim() || 'your frog';
  const [entered, setEntered] = useState(false);
  const [act, setAct] = useState<Act>('night');
  const [trick, setTrick] = useState<number | null>(null);
  const [playId, setPlayId] = useState(0);
  const [panelHeight, setPanelHeight] = useState(340);
  const frog = useRef<FrogHandle>(null);
  const celebrated = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  useRegisterOpenSheet(open);
  useAutoPopupHold('plus-welcome', open);

  const settled = act === 'settled' || !!reduceMotion;
  const dawn = act === 'dawn' || settled;
  const shownTrick = settled && playId === 0 ? null : trick;

  useEffect(() => {
    if (!entered || reduceMotion) return;
    const timers = [
      setTimeout(() => {
        setAct((now) => (now === 'night' ? 'flight' : now));
        setTrick((now) => now ?? HEART);
        playPop(2);
      }, FLIGHT_DELAY_MS),
      setTimeout(() => setAct((now) => (now === 'settled' ? now : 'dawn')), DAWN_MS),
      setTimeout(() => setAct('settled'), SETTLE_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [entered, reduceMotion]);

  useEffect(() => {
    if (!entered || !dawn || celebrated.current) return;
    celebrated.current = true;
    hapticCelebrate();
    playCelebrate();
    if (!reduceMotion) frog.current?.fireEmote('loveBurst');
  }, [entered, dawn, reduceMotion]);

  const finish = (action: 'shop' | 'done' | 'later') => {
    trackAnalyticsEvent('plus_welcome_step', { action, status: trial ? 'trial' : 'paid' });
    onDone();
    if (action === 'shop') router.push('/shop');
  };
  const playTrick = () => {
    if (!settled) return;
    const next = ((trick ?? HEART) + 1) % tricks.length;
    hapticSelect();
    playPop(next + 2);
    setTrick(next);
    setPlayId((id) => id + 1);
    if (!reduceMotion) frog.current?.fireEmote(tricks[next].emote);
  };
  const fade = { duration: reduceMotion ? 0 : 0.28, ease: 'easeOut' } as const;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) finish('later'); }}>
      <Dialog.Portal forceMount>
        <Dialog.Overlay forceMount asChild>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={fade}
            className={cn('fixed inset-0 z-[10010] bg-black/50 md:backdrop-blur-sm', !open && 'pointer-events-none')}
          />
        </Dialog.Overlay>
        <Dialog.Content
          ref={contentRef}
          forceMount
          asChild
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            contentRef.current?.focus();
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={fade}
            onAnimationComplete={() => { if (open) setEntered(true); }}
            onClick={() => { if (entered && !settled) setAct('settled'); }}
            data-dawn={dawn || undefined}
            data-settled={settled || undefined}
            className={cn(offer.dialog, styles.screen, !open && 'pointer-events-none')}
            style={{ '--panel-height': `${panelHeight}px` } as React.CSSProperties}
          >
            <div className={offer.sky} aria-hidden><span /><span /><span /><span /></div>
            <div className={styles.hero}>
              <PondWordmark plus className={styles.brand} />
              <div className={styles.message}>
                <Dialog.Title asChild><h2>Thank you!</h2></Dialog.Title>
                <Dialog.Description asChild>
                  <p>
                    {trial
                      ? `We’re so happy you’re here. Enjoy every Plus perk with ${frogName}.`
                      : `You’re helping Frogress grow, and it means a lot to us and ${frogName}.`}
                  </p>
                </Dialog.Description>
              </div>
              <div className={styles.pond}>
                <ThanksPond look={indices} frog={frog} dawn={dawn} trick={shownTrick} playId={playId} onPlay={playTrick} />
              </div>
            </div>
            <ThanksPanel
              trial={trial}
              inShop={inShop}
              settled={settled}
              onHeight={setPanelHeight}
              onFinish={finish}
            />
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ThanksPanel({ trial, inShop, settled, onHeight, onFinish }: {
  trial: ReturnType<typeof trialInfo>;
  inShop: boolean;
  settled: boolean;
  onHeight: (height: number) => void;
  onFinish: (action: 'shop' | 'done' | 'later') => void;
}) {
  const notifications = useNotificationStatus();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (panel.current) onHeight(panel.current.offsetHeight);
  }, [onHeight]);
  return (
    <div ref={panel} className={styles.panel} inert={!settled || undefined}>
      <h3>Yours with Plus</h3>
      <ul className={styles.perks}>
        {PERKS.map(({ value, label, art }, i) => (
          <li key={label}>
            <span className={styles.art} style={{ '--i': i } as React.CSSProperties} aria-hidden>{art}</span>
            <span><strong>{value}</strong>{label}</span>
          </li>
        ))}
      </ul>
      {trial && (
        <p className={styles.trial}>Your free trial is on. Nothing is charged before {trial.endsOn}.</p>
      )}
      {trial?.canRemind && (notifications.isEnabled ? (
        <p className={styles.remind}>
          <Bell size={16} strokeWidth={2.75} aria-hidden /> We’ll remind you on {trial.remindOn}
        </p>
      ) : notifications.canEnable && (
        <button type="button" className={styles.remind} onClick={() => void notifications.enableOrConfigure()}>
          <Bell size={16} strokeWidth={2.75} aria-hidden /> Remind me before it ends
        </button>
      ))}
      <PlusGoldButton onClick={() => onFinish(inShop ? 'done' : 'shop')}>
        {inShop ? 'Let’s go' : 'See today’s Plus shop'}
      </PlusGoldButton>
      {!inShop && (
        <button type="button" className={styles.later} onClick={() => onFinish('later')}>Later</button>
      )}
      <p className={styles.manage}>Manage or cancel anytime in Settings → Frogress Plus.</p>
    </div>
  );
}
