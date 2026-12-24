'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { FlyPriceChip } from '@/components/ui/FlyAmount';
import { FlyCounter } from '@/components/ui/FlyCounter';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { mutateInventoryCaches, patchInventoryFlies } from '@/hooks/useInventory';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playLeapLand, playPop } from '@/lib/catchSounds';
import { flyDay } from '@/lib/flyChallenge';
import { flyFliesToCounter, holdFlyCounter, parkFlies } from '@/lib/flyFlight';
import type { FlyPrizeClaim } from '@/lib/flyPrize';
import { rankText } from '@/lib/flyRace';
import { createFlySprite } from '@/lib/flySprite';
import { hapticCelebrate, hapticImpact } from '@/lib/haptics';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { cn } from '@/lib/utils';
import game from './ThornHop.module.css';
import styles from './HopPrize.module.css';

const ARRIVE_MS = 520;
const REST_MS = 900;
const LEAVE_MS = 240;
const FLY_SIZE = 66;
const SEATS = [
  [],
  [[50, 50]],
  [[33, 44], [67, 57]],
  [[50, 28], [29, 62], [71, 62]],
  [[31, 32], [69, 32], [31, 69], [69, 69]],
  [[50, 24], [24, 46], [76, 46], [35, 74], [65, 74]],
];

function Sprite() {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const sprite = createFlySprite(FLY_SIZE);
    host.current!.append(sprite.node);
    return sprite.destroy;
  }, []);
  return <span ref={host} />;
}

function dayName(day: string) {
  if (day === flyDay().yesterday) return 'Yesterday';
  return new Date(day).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
}

function praise(rank: number, total: number) {
  if (total < 2) return 'You were first to play';
  if (rank === 1) return 'You won the day!';
  if (total > 3 && rank <= 3) return 'You made the top 3!';
  if (total >= 20 && rank <= total * .1) return 'You made the top 10%!';
  const passed = total - rank;
  return passed > 0 ? 'You beat ' + passed.toLocaleString('en-US') + (passed === 1 ? ' player' : ' players') : 'Today is a new race';
}

export function HopPrize({ prize, onClose }: { prize: FlyPrizeClaim; onClose: () => void }) {
  const { rank, total, amount, balance } = prize;
  const { indices } = useWardrobeIndices(true);
  const [popped, setPopped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [shown, setShown] = useState(balance - amount);
  const dialog = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const flies = useRef<HTMLSpanElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useRegisterOpenSheet(!leaving);

  useEffect(() => {
    const before = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    dialog.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => {
      playLeapLand();
      hapticCelebrate();
      void frog.current?.fireEmote(rank === 1 ? 'flip' : rank <= 3 ? 'tada' : 'celebrate');
    }, ARRIVE_MS);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = overflow;
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [rank]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => closeRef.current(), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  function collect() {
    if (popped || leaving) return;
    const spots = Array.from(flies.current!.querySelectorAll('canvas'), node => node.getBoundingClientRect());
    const release = holdFlyCounter();
    const parked = parkFlies(spots);
    setPopped(true);
    setShown(balance);
    playPop();
    hapticImpact();
    flyFliesToCounter({
      from: spots[0], parked, count: amount, to: dialog.current!.querySelector('[data-fly-counter]'),
      onFirstLand: release,
      onAllLanded: () => {
        mutateInventoryCaches();
        setTimeout(() => setLeaving(true), REST_MS);
      },
    });
  }

  function dismiss() {
    if (leaving) return;
    if (!popped) patchInventoryFlies(balance);
    setLeaving(true);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      dismiss();
    }
    if (event.key !== 'Tab') return;
    const buttons = Array.from(dialog.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const edge = event.shiftKey ? 0 : buttons.length - 1;
    if (document.activeElement !== buttons[edge] && document.activeElement !== dialog.current) return;
    event.preventDefault();
    buttons.at(event.shiftKey ? -1 : 0)?.focus();
  }

  return createPortal(
    <div className={cn(styles.veil, STAGE_BACKDROP)} data-leaving={leaving}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div ref={dialog} role="dialog" aria-modal="true" tabIndex={-1} onKeyDown={onKeyDown}
        aria-label={dayName(prize.day) + ' in Thorn Hop: place ' + rank + ' of ' + total + ', ' + amount + ' flies'}
        className={cn(game.shell, styles.stage, STAGE_WINDOW)}>
        <div className={game.backdrop} aria-hidden />
        <header className={styles.bar}>
          <button type="button" aria-label="Close" className={game.round} onClick={dismiss}><X size={22} strokeWidth={3} /></button>
          <FlyCounter balance={shown} alwaysCelebrate flyTarget />
        </header>
        <div className={styles.column}>
          <div className={styles.scene} aria-hidden>
            <div className={styles.catch} data-popped={popped} onClick={collect}>
              <span className={styles.bubble} />
              {Array.from({ length: 8 }, (_, i) => <i key={i} style={{ rotate: i * 45 + 20 + 'deg' }} />)}
              {!popped && (
                <span ref={flies}>
                  {SEATS[amount].map(([x, y], i) => (
                    <span key={i} className={styles.fly} style={{ left: x + '%', top: y + '%', animationDelay: i * -430 + 'ms' }}><Sprite /></span>
                  ))}
                </span>
              )}
            </div>
            <div className={styles.boat}>
              <span className={styles.wing} />
              <span className={styles.wing} />
              <span className={styles.frog}>
                <Frog ref={frog} width="100%" height="100%" indices={indices} visualOffsetY={0} ignoreIdlePause pokeable={false} />
              </span>
              <span className={styles.shell} />
            </div>
          </div>
          <section className={cn(game.card, styles.card)}>
            <p className={cn('font-display', game.ribbon)} data-gold={rank <= 3 && total > 3}>{dayName(prize.day)}</p>
            <strong className={cn('font-display', game.total)} data-long={rank > 999}>{rankText(rank)}</strong>
            <p className={styles.of}>of {total.toLocaleString('en-US')} in Thorn Hop</p>
            <p className={styles.praise}>{praise(rank, total)}</p>
          </section>
          <button type="button" className={cn('font-display', game.button, game.primary, styles.collect)} disabled={popped} onClick={collect}>
            Collect <FlyPriceChip amount={amount} size={19} inset />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
