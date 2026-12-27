'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthContext';
import { openWonPack, presentFlyReward, pressedRect } from '@/components/ui/questRewardReveal';
import { useInventory } from '@/hooks/useInventory';
import { bonusShown, resetBonuses, useNextBonus, type QueuedBonus } from '@/lib/bonus/store';
import { candyColor } from '@/lib/bonus/candyColor';
import { isBigBonus } from '@/lib/bonus/types';
import { playPop } from '@/lib/catchSounds';
import { hapticSuccess } from '@/lib/haptics';
import { packTierForColor } from '@/lib/packs/tiers';
import { isScreenBusy, whenScreenIsFree } from '@/lib/popupGate';
import { CATALOG } from '@/lib/skins/catalog';
import { CandyDrop, CandyPanel } from '@/components/ui/candy/CandyDrop';
import { CandyToss } from '@/components/ui/candy/CandyToss';
import { endWonToss, landCandy, startCandy, useCandy, winJar } from '@/lib/bonus/candy';
import { BonusMoment } from './BonusMoment';
import { BonusIcon, BonusTag, bonusWords } from './BonusTag';
import styles from './Bonus.module.css';
import { deferred } from '@/lib/deferred';

const CandyTime = deferred(() => import('@/components/ui/candy/CandyTime').then((m) => m.CandyTime));
const JarWin = deferred(() => import('@/components/ui/candy/JarWin').then((m) => m.JarWin));

const QUIET_ROUTES = ['/onboarding', '/login', '/register', '/oauth', '/admin'];
const BIG_DELAY_MS = 1100;
const SMALL_DELAY_MS = 700;
const STEP_DELAY_MS = 160;
const TAKE_OFF_MS = 950;
const STAY_MS = 1500;
const READ_MS = 2300;
const OUT_MS = 240;
const EDGE = 12;
const TOP_CLEAR = 96;
const BOTTOM_CLEAR = 120;
const POP_FLIES = 5;
const BACKDROP_MS = 650;

function anchorOf(bonus: QueuedBonus): DOMRect | null {
  if (bonus.kind === 'steps') return pressedRect();
  if (!bonus.taskId) return null;
  const row = document.querySelector(`[data-task-id="${CSS.escape(bonus.taskId)}"] [data-task-card]`);
  const rect = row?.getBoundingClientRect();
  if (!rect?.width) return null;
  return new DOMRect(rect.left, rect.top, rect.width, 20);
}

function candyAnchor(bonus: QueuedBonus): DOMRect | null {
  const row = anchorOf(bonus);
  if (!row || !bonus.taskId) return row;
  const pad = document.querySelector(`[data-task-id="${CSS.escape(bonus.taskId)}"] [data-completion-target]`);
  const rect = pad?.getBoundingClientRect();
  return rect?.width ? rect : new DOMRect(row.right - 64, row.top, 56, 56);
}

export function FloatingTag({ bonus, onLand, onDone }: { bonus: QueuedBonus; onLand: (spots: DOMRect[]) => void; onDone: () => void }) {
  const box = useRef<HTMLDivElement | null>(null);
  const fly = useRef<HTMLSpanElement | null>(null);
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const [flown, setFlown] = useState(false);
  const act = useRef({ onLand, onDone });
  act.current = { onLand, onDone };
  const stay = bonus.flies > 0 ? STAY_MS : READ_MS;

  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    const { offsetWidth: width, offsetHeight: height } = node;
    const anchor = anchorOf(bonus);
    const seen = anchor && anchor.top > TOP_CLEAR && anchor.top < window.innerHeight - BOTTOM_CLEAR;
    const right = seen ? anchor.right : window.innerWidth / 2 + width / 2;
    const top = seen ? anchor.top - height * 0.72 : window.innerHeight * 0.34;
    setSpot({
      left: Math.max(EDGE, Math.min(window.innerWidth - width - EDGE, right - width)),
      top: Math.max(TOP_CLEAR - height, top),
    });
  }, [bonus]);

  useEffect(() => {
    playPop();
    hapticSuccess();
    const timers = [window.setTimeout(() => act.current.onDone(), stay + OUT_MS)];
    if (bonus.flies > 0) {
      timers.push(window.setTimeout(() => {
        const rect = fly.current?.querySelector('canvas')?.getBoundingClientRect();
        setFlown(true);
        act.current.onLand(rect ? Array.from({ length: Math.min(POP_FLIES, bonus.flies) }, () => rect) : []);
      }, TAKE_OFF_MS));
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [bonus, stay]);

  return createPortal(
    <div
      ref={box}
      role="status"
      className={styles.float}
      style={{ left: spot?.left ?? 0, top: spot?.top ?? 0, visibility: spot ? undefined : 'hidden', '--stay': `${stay}ms` } as CSSProperties}
    >
      <BonusTag flies={bonus.flies} icon={<BonusIcon {...bonus} />} flyRef={fly} flown={flown}>
        {bonusWords(bonus)}
      </BonusTag>
    </div>,
    document.body,
  );
}

export function BonusHost() {
  const { user } = useAuth();
  const uid = user?.uid;
  const pathname = usePathname();
  const quiet = !uid || QUIET_ROUTES.some((route) => pathname?.startsWith(route));
  const next = useNextBonus();
  const [current, setCurrent] = useState<QueuedBonus | null>(null);
  const [heldCandy, setHeldCandy] = useState<DOMRect | null>(null);
  const tosses = useCandy((state) => state.tosses);
  const winning = next?.kind === 'jar' ? tosses.find(({ taskId, paid }) => paid === 'won' && taskId === next.taskId) : undefined;
  const winRising = !!winning && !winning.up && !winning.landed;
  const explaining = useCandy((state) => state.explaining);
  const jarNeed = useCandy((state) => state.jar?.need ?? 20);
  const jarGift = useCandy((state) => state.jar?.giftItemId);
  const needsCatalog = !!(current ?? next)?.giftItemId;
  const { data: wallet } = useInventory(!!uid, true);
  const { data: closet } = useInventory(needsCatalog && !!uid);
  const balance = useRef<number | undefined>(undefined);
  balance.current = wallet?.wardrobe?.flies;
  const catalog = useMemo(
    () => Object.fromEntries((closet?.catalog?.length ? closet.catalog : CATALOG).map((item) => [item.id, item])),
    [closet?.catalog],
  );

  const jarTier = packTierForColor(jarGift ? catalog[jarGift]?.riveIndex : 0);

  const owner = useRef(uid);
  useEffect(() => {
    if (owner.current && owner.current !== uid) {
      resetBonuses();
      setCurrent(null);
    }
    owner.current = uid;
  }, [uid]);

  useEffect(() => {
    if (!next || current || quiet || winRising) return;
    const show = () => {
      const held = next.kind === 'jar' && next.taskId
        ? document.querySelector(`[data-candy-held="${CSS.escape(next.taskId)}"]`)?.getBoundingClientRect()
        : undefined;
      setHeldCandy(held ?? null);
      bonusShown(next);
      setCurrent(next);
    };
    if (winning) {
      if (isScreenBusy()) return whenScreenIsFree(show, { initialDelayMs: 0 });
      show();
      return;
    }
    if (isBigBonus(next) || next.away) return whenScreenIsFree(show, { initialDelayMs: BIG_DELAY_MS });
    const timer = window.setTimeout(show, next.kind === 'steps' ? STEP_DELAY_MS : SMALL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [next, current, quiet, winning, winRising]);

  const wonTask = current?.kind === 'jar' ? current.taskId : undefined;
  useEffect(() => {
    if (wonTask) endWonToss(wonTask);
  }, [wonTask]);

  const closeCandy = () => {
    setCurrent(null);
    startCandy();
  };
  const sky = (
    <>
      <CandyPanel />
      {tosses.filter(({ taskId, paid }) => paid !== 'won' || taskId !== wonTask).map((toss) => <CandyToss key={toss.id} toss={toss} />)}
    </>
  );
  if (!current) {
    return (
      <>
        {sky}
        {explaining && !quiet && <CandyTime tier={jarTier} celebrate={false} onDone={closeCandy} />}
      </>
    );
  }

  const land = (spots: DOMRect[]) => {
    if (current.flies <= 0) return;
    const shown = balance.current;
    const settled = typeof shown === 'number'
      ? Math.max(shown, Math.min(current.balance ?? shown, shown + current.flies))
      : current.balance;
    presentFlyReward({ amount: current.flies, balanceAfter: settled, source: spots.length ? spots : null });
  };

  const gift = current.giftItemId;
  const openGift = (rect: DOMRect, hidePack: () => void) => {
    const finish = () => {
      setCurrent(null);
      winJar(null);
    };
    if (!gift) return finish();
    openWonPack(gift, {
      catalog,
      isPremium: !!wallet?.isPremium,
      arrive: {
        rect,
        onShown: () => {
          hidePack();
          window.setTimeout(finish, BACKDROP_MS);
        },
      },
      onDone: () => land([]),
    });
  };

  const moment = () => {
    if (current.kind === 'candy') {
      return (
        <CandyDrop key={current.id} index={candyColor(current.taskId ?? current.id)} from={candyAnchor(current)} onLand={landCandy} onDone={() => setCurrent(null)} />
      );
    }
    if (current.kind === 'full') return <CandyTime tier={jarTier} celebrate onDone={closeCandy} />;
    if (current.kind === 'jar') {
      return (
        <JarWin
          tier={packTierForColor(gift ? catalog[gift]?.riveIndex : 0)}
          need={jarNeed}
          colors={current.colors}
          from={heldCandy ?? candyAnchor(current)}
          held={!!heldCandy}
          onOpen={openGift}
        />
      );
    }
    if (!isBigBonus(current)) {
      return <FloatingTag key={current.id} bonus={current} onLand={land} onDone={() => setCurrent(null)} />;
    }
    return (
      <BonusMoment
        key={current.id}
        bonus={current}
        packTier={packTierForColor(gift ? catalog[gift]?.riveIndex : 0)}
        onCollect={(spots) => {
          setCurrent(null);
          land(spots);
        }}
        onOpen={openGift}
      />
    );
  };

  return (
    <>
      {sky}
      {moment()}
    </>
  );
}
