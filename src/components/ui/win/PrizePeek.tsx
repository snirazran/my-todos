'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, usePresence, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { FrogHandle } from '@/components/ui/frog';
import { Icon } from '@/components/ui/Icon';
import { PlusButton } from '@/components/ui/plus/PlusButton';
import { GiftOddsSheet } from '@/components/ui/skins/GiftOddsSheet';
import { itemArtLarge } from '@/components/ui/skins/ItemArt';
import { useGiftDrops } from '@/hooks/useGiftDrops';
import { playEquip, playPackReveal, playPop } from '@/lib/catchSounds';
import { hapticCelebrate, hapticSelect, hapticTick } from '@/lib/haptics';
import { packLargeSrc, packTierForColor } from '@/lib/packs/tiers';
import { useAutoPopupHold } from '@/lib/popupGate';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { PeekFront } from './PeekFront';
import { PeekSky, PeekTitle, Swap } from './PeekScene';
import { PrizeThumb } from './PrizeThumb';
import { throwWinConfetti } from './winBurst';
import { WinPrimary } from './WinButtons';
import { useHatRoom } from './useHatRoom';
import { winVars } from './winLooks';
import { lookOf, nameOf, packOf, titleOf } from './peekWords';
import { closePrizePeek, peekTileOf, usePrizePeek, type PeekEntry, type PeekRequest } from './prizePeek';
import styles from './PrizePeek.module.css';

const FLY_IN_MS = 680;
const FLY_OUT_MS = 340;
const LEAVE_MS = 200;
const SWITCH_MS = 460;
const MOVE_LIMIT_MS = 700;
const DRESS_MS = 150;
const EYE = 'perspective(1200px)';
const PACK_ART = 'img[src*="/packs/pack-"]';
const PACK_SHAPE = 720 / 1065;

type Spot = { node: HTMLElement; x: number; y: number; width: number; height: number; lean: string; pack: boolean };

const visibleTile = (tile: Element | null | undefined) => {
  if (!tile?.isConnected) return null;
  const rect = tile.getBoundingClientRect();
  return rect.width && rect.bottom > 0 && rect.top < window.innerHeight ? rect : null;
};

function spotOf(tile: Element | null | undefined, asPack: boolean): Spot | null {
  const whole = visibleTile(tile);
  if (!tile || !whole) return null;
  const image = asPack ? (tile.matches(PACK_ART) ? tile : tile.querySelector(PACK_ART)) : null;
  const rect = visibleTile(image) ?? whole;
  const node = (image?.closest('[data-pack-art]') ?? image ?? tile) as HTMLElement;
  const { offsetWidth, offsetHeight } = image ? (image as HTMLElement) : node;
  const height = image ? Math.min(offsetWidth / PACK_SHAPE, offsetHeight) : rect.height;
  const lean = getComputedStyle(node).rotate;
  return {
    node,
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    width: image ? height * PACK_SHAPE : rect.width,
    height,
    lean: image && lean && lean !== 'none' ? lean : '0deg',
    pack: !!image,
  };
}

function HowText({ entry }: { entry: PeekEntry }) {
  const { how, progress, status } = entry;
  const done = status === 'ready' || status === 'won';
  const total = Math.max(1, progress?.total ?? 1);
  const have = Math.min(total, Math.max(0, progress?.have ?? 0));
  return (
    <div>
      <p className={styles.howText}>
        {done && <span className={styles.check}><Check aria-hidden strokeWidth={4} className="size-3.5" /></span>}
        <span>{how}</span>
      </p>
      {progress && !done && (
        <div className={styles.howRow}>
          <span aria-hidden className={styles.track}><i style={{ '--fill': have / total } as CSSProperties} /></span>
          <span className="shrink-0 tabular-nums">{have} of {total}</span>
        </div>
      )}
    </div>
  );
}

const howKey = ({ how, progress, status }: PeekEntry) => `${how}|${progress ? `${progress.have}/${progress.total}` : ''}|${status === 'ready' || status === 'won'}`;

function How({ entry, all }: { entry: PeekEntry; all: PeekEntry[] }) {
  const shapes = useMemo(() => Array.from(new Map(all.map((other) => [howKey(other), other])).entries()), [all]);
  return (
    <div className={styles.how}>
      {shapes.length > 1 && shapes.map(([key, other]) => <div key={key} aria-hidden className={styles.howGhost}><HowText entry={other} /></div>)}
      <Swap id={howKey(entry)} className={styles.howNow}><HowText entry={entry} /></Swap>
    </div>
  );
}

function WarmPack({ id }: { id: string }) {
  useGiftDrops(id);
  return null;
}

function useWarmArt(entries: PeekEntry[]) {
  const packs = useMemo(() => Array.from(new Map(entries.flatMap(({ prize }) => {
    const pack = packOf(prize);
    return pack ? [[pack.id, pack] as const] : [];
  })).values()), [entries]);
  useEffect(() => {
    const sources = new Set([
      ...packs.map((pack) => packLargeSrc(packTierForColor(pack.riveIndex))),
      ...entries.flatMap(({ prize }) => (prize.kind === 'item' ? [prize.item.imageUrl ?? itemArtLarge(prize.item)] : [])),
    ]);
    const images = Array.from(sources).filter((src) => src !== undefined).slice(0, 12).map((src) => {
      const image = new Image();
      image.src = src;
      void image.decode().catch(() => {});
      return image;
    });
    return () => {
      images.length = 0;
    };
  }, [entries, packs]);
  return packs;
}

function PeekStage({ request }: { request: PeekRequest }) {
  const still = !!useReducedMotion();
  const [present, leave] = usePresence();
  const { entries } = request;
  const [start] = useState(() => Math.max(0, entries.findIndex((entry) => entry.source === request.pick)));
  const [view, setView] = useState({ index: start, turn: 0, sameTitle: true });
  const [picked, setPicked] = useState(start);
  const [moving, setMoving] = useState(false);
  const [landed, setLanded] = useState(false);
  const [settled, setSettled] = useState(false);
  const [worn, setWorn] = useState(false);
  const [dressed, setDressed] = useState(false);
  const [oddsOpen, setOddsOpen] = useState(false);
  const flipper = useRef<HTMLDivElement | null>(null);
  const back = useRef<HTMLSpanElement | null>(null);
  const veil = useRef<HTMLDivElement | null>(null);
  const extras = useRef<HTMLDivElement | null>(null);
  const head = useRef<HTMLDivElement | null>(null);
  const cross = useRef<HTMLButtonElement | null>(null);
  const shelf = useRef<HTMLUListElement | null>(null);
  const hero = useRef<HTMLElement | null>(null);
  const art = useRef<HTMLDivElement | null>(null);
  const frog = useRef<FrogHandle | null>(null);
  const parts = useMemo(() => ({ hero, art, frog }), []);
  const room = useHatRoom({ worn, dressed, title: head, art });
  const timers = useRef<number[]>([]);
  const way = useRef(1);
  const wave = useRef<number | null>(null);
  const switchedAt = useRef(-Infinity);
  const closing = useRef(false);
  const packs = useWarmArt(entries);

  const { index, turn, sameTitle } = view;
  const entry = entries[index];
  const { prize, action, upgrade, status } = entry;
  const pack = packOf(prize);
  const look = lookOf(prize);
  const name = nameOf(prize);
  const several = entries.length > 1;
  const title = worn ? 'Looking good!' : titleOf(entry);
  const buttonText = action?.label ?? (status === 'won' ? 'Nice!' : status === 'missed' ? 'Got it' : 'Let’s get it!');
  const buttonLook = status === 'ready' ? 'gold' : look;

  const later = (run: () => void, delay: number) => {
    timers.current.push(window.setTimeout(run, delay));
  };

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const plan = useCallback((tile: Element | null | undefined, asPack: boolean) => {
    const node = flipper.current;
    const front = hero.current;
    if (!node || !front) return null;
    const base = node.getBoundingClientRect();
    const to = front.getBoundingClientRect();
    const box = { left: to.left - base.left, top: to.top - base.top, width: to.width, height: to.height };
    node.style.transformOrigin = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
    const spot = spotOf(tile, asPack);
    if (!spot) return { box, trip: null };
    const scale = spot.pack ? spot.width / to.width : Math.max(0.08, Math.min(spot.width / to.width, spot.height / to.height));
    return { box, trip: { node: spot.node, lean: spot.lean, x: spot.x - (to.left + to.width / 2), y: spot.y - (to.top + to.height / 2), scale } };
  }, []);

  useLayoutEffect(() => {
    const node = flipper.current;
    if (!node) return;
    if (still) {
      setLanded(true);
      setSettled(true);
      return;
    }
    const flight = plan(request.from, !!pack);
    const trip = flight?.trip ?? { node: null, lean: '0deg', x: 0, y: 60, scale: 0.4 };
    const cover = back.current;
    if (cover && flight) {
      const { left, top, width, height } = flight.box;
      Object.assign(cover.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, display: 'block' });
    }
    const tile = trip.node;
    const hide = tile ? window.setTimeout(() => { tile.style.visibility = 'hidden'; }, pack ? 0 : 90) : 0;
    if (tile && pack) tile.style.visibility = 'hidden';
    const motion = node.animate(
      [
        { transform: `translate(${trip.x}px, ${trip.y}px) scale(${trip.scale}) rotate(${trip.lean}) ${EYE} rotateY(-180deg)`, easing: 'cubic-bezier(0.3, 0.55, 0.3, 1)' },
        { transform: `translate(${trip.x * 0.05}px, ${trip.y * 0.05 - 24}px) scale(1.09) rotate(0deg) ${EYE} rotateY(-12deg)`, offset: 0.6, easing: 'ease-in-out' },
        { transform: `translate(0, 5px) scale(0.975) rotate(0deg) ${EYE} rotateY(5deg)`, offset: 0.8, easing: 'ease-in-out' },
        { transform: `translate(0, 0) scale(1) rotate(0deg) ${EYE} rotateY(0deg)` },
      ],
      { duration: FLY_IN_MS, fill: 'backwards' },
    );
    if (!pack || !tile) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, fill: 'backwards' });
    veil.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out', fill: 'backwards' });
    const arrive = window.setTimeout(() => {
      if (closing.current) return;
      setLanded(true);
      if (look === 'legendary' || look === 'epic') hapticCelebrate();
      else hapticTick();
      playPackReveal(look);
      frog.current?.fireEmote('tada');
    }, FLY_IN_MS * 0.56);
    const rest = window.setTimeout(() => {
      setSettled(true);
      if (cover) cover.style.display = 'none';
      if (tile) tile.style.visibility = '';
    }, FLY_IN_MS);
    return () => {
      window.clearTimeout(arrive);
      window.clearTimeout(rest);
      window.clearTimeout(hide);
      motion.cancel();
      if (tile) tile.style.visibility = '';
    };
  }, []);

  useLayoutEffect(() => {
    if (present) return;
    closing.current = true;
    const node = flipper.current;
    if (still || !node) {
      const next = window.setTimeout(() => leave?.());
      return () => window.clearTimeout(next);
    }
    let left = false;
    const done = () => {
      if (left) return;
      left = true;
      leave?.();
    };
    for (const part of [extras.current, head.current, cross.current]) {
      part?.animate({ opacity: 0 }, { duration: 130, easing: 'ease-out', fill: 'forwards' });
    }
    if (back.current) back.current.style.display = 'none';
    const steady = settled && performance.now() - switchedAt.current > SWITCH_MS;
    const tile = peekTileOf(entry.source) ?? (index === start ? request.from : null);
    const trip = steady ? plan(tile, !!pack)?.trip : null;
    const length = trip ? FLY_OUT_MS : LEAVE_MS;
    veil.current?.animate({ opacity: 0 }, { duration: length - 70, delay: 60, easing: 'ease-in-out', fill: 'both' });
    if (!trip) {
      const fade = node.animate({ transform: 'translateY(12px) scale(0.9)', opacity: 0 }, { duration: LEAVE_MS, easing: 'ease-in', fill: 'forwards' });
      fade.onfinish = done;
    } else {
      const landing = trip.node;
      landing.style.visibility = 'hidden';
      const end = `translate(${trip.x}px, ${trip.y}px) scale(${trip.scale}) rotate(${trip.lean})`;
      const flight = node.animate(
        pack ? [{ transform: end }] : [{ opacity: 1, offset: 0.6 }, { transform: end, opacity: 0 }],
        { duration: FLY_OUT_MS, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' },
      );
      const settle = (delay: number) => {
        landing.style.visibility = '';
        landing.animate(
          pack
            ? [
                { transform: 'scale(1)', easing: 'ease-out' },
                { transform: 'scale(1.14, 0.9)', offset: 0.26, easing: 'ease-in-out' },
                { transform: 'scale(0.95, 1.06)', offset: 0.6, easing: 'ease-in-out' },
                { transform: 'scale(1)' },
              ]
            : [
                { transform: 'scale(0.6)', opacity: 0, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
                { transform: 'scale(1.07)', opacity: 1, offset: 0.55, easing: 'ease-in-out' },
                { transform: 'scale(1)', opacity: 1 },
              ],
          { duration: 320, delay, fill: 'backwards' },
        );
      };
      if (!pack) settle(FLY_OUT_MS * 0.6);
      flight.onfinish = () => {
        node.style.visibility = 'hidden';
        if (pack) settle(0);
        done();
      };
    }
    const safety = window.setTimeout(() => {
      if (trip) trip.node.style.visibility = '';
      done();
    }, length + 260);
    return () => {
      window.clearTimeout(safety);
      if (trip) trip.node.style.visibility = '';
    };
  }, [present]);

  useEffect(() => {
    const list = shelf.current;
    const chosen = list?.children[picked] as HTMLElement | undefined;
    if (!list || !chosen) return;
    const left = chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2;
    list.scrollTo({ left, behavior: still || !landed ? 'auto' : 'smooth' });
  }, [picked]);

  const pick = (next: number) => {
    if (next === picked || !present) return;
    hapticSelect();
    playPop();
    setPicked(next);
  };

  useLayoutEffect(() => {
    if (picked === index || !settled || !present || moving) return;
    way.current = picked > index ? 1 : -1;
    switchedAt.current = performance.now();
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.length = 0;
    setMoving(true);
    setView({ index: picked, turn: turn + 1, sameTitle: titleOf(entries[picked]) === title });
    setWorn(false);
    setDressed(false);
  }, [picked, index, settled, present, moving]);

  useEffect(() => {
    if (!moving) return;
    const timer = window.setTimeout(() => setMoving(false), MOVE_LIMIT_MS);
    return () => window.clearTimeout(timer);
  }, [moving]);

  const tryOn = () => {
    setView((now) => ({ ...now, sameTitle: false }));
    if (worn) {
      setWorn(false);
      setDressed(false);
      hapticTick();
      return;
    }
    setWorn(true);
    hapticSelect();
    later(() => {
      setDressed(true);
      playEquip();
      hapticCelebrate();
      const from = art.current?.getBoundingClientRect();
      if (from) throwWinConfetti(look, from);
      frog.current?.fireEmote('celebrate');
    }, DRESS_MS);
  };

  const closeOnEmpty = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-solid]')) closePrizePeek();
  };

  const finish = (run?: () => void) => {
    closePrizePeek();
    run?.();
  };

  return (
    <div className="contents" style={winVars(look)}>
      {packs.map(({ id }) => <WarmPack key={id} id={id} />)}
      <Dialog.Overlay asChild forceMount>
        <div ref={veil} className={styles.veil}>
          <PeekSky look={look} on={landed && present} />
        </div>
      </Dialog.Overlay>
      <Dialog.Content
        forceMount
        aria-describedby={undefined}
        className={styles.stage}
        data-leaving={!present || undefined}
        onClick={closeOnEmpty}
        onEscapeKeyDown={(event) => {
          event.stopPropagation();
          if (!oddsOpen) return;
          event.preventDefault();
          setOddsOpen(false);
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
        }}
      >
        <Dialog.Title className="sr-only">{`${titleOf(entry)} ${name}`}</Dialog.Title>
        <div className={styles.column} data-several={several || undefined}>
          <div ref={head} className={styles.head}>
            <Swap id={`${title}|${look}`} cover={sameTitle}>
              <PeekTitle calm={turn > 0 && !worn} wave={wave} text={title} rarity={look} shown={landed} lifted={worn} lift={room.lift} />
            </Swap>
          </div>
          <div ref={flipper} className={styles.flipper} data-solid>
            <div className={styles.front}>
              <AnimatePresence initial={false} onExitComplete={() => setMoving(false)}>
                <PeekFront
                  key={turn}
                  entry={entry}
                  first={turn === 0}
                  still={still}
                  landed={landed}
                  settled={settled}
                  closing={!present}
                  worn={worn}
                  dressed={dressed}
                  grow={room.grow}
                  way={way}
                  parts={parts}
                  onTryOn={tryOn}
                  onOdds={() => setOddsOpen(true)}
                />
              </AnimatePresence>
            </div>
            <span ref={back} aria-hidden className={styles.back} data-pack={packOf(entries[start].prize) ? '' : undefined}>
              {packOf(entries[start].prize)
                /* eslint-disable-next-line @next/next/no-img-element */
                ? <img src={packLargeSrc(packTierForColor(packOf(entries[start].prize)?.riveIndex))} alt="" draggable={false} />
                : <i />}
            </span>
          </div>

          <div ref={extras} className={styles.extras} data-on={landed || undefined}>
            <div data-solid className="w-full"><How entry={entry} all={entries} /></div>
            {several && (
              <ul ref={shelf} data-solid className={styles.shelf} aria-label="More prizes">
                {entries.map((other, at) => (
                  <li key={at}>
                    <button type="button" aria-pressed={at === picked} aria-label={`${nameOf(other.prize)}${other.plus ? ', Plus' : other.tag ? `, ${other.tag}` : ''}`} onClick={() => pick(at)}>
                      <span className={styles.thumb} data-plus={other.plus || other.status === 'plus' || undefined}><PrizeThumb prize={other.prize} /></span>
                      {other.plus ? <span className={styles.plusTag}><Icon name="frogPlus" />Plus</span> : other.tag && <span className={styles.tag}>{other.tag}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div data-solid className="w-full">
              <Swap id={upgrade ? `plus|${upgrade.title}|${upgrade.sub}` : `${buttonLook}|${buttonText}`} cover className={styles.action}>
                {upgrade ? (
                  <PlusButton title={upgrade.title} sub={upgrade.sub} onClick={() => finish(upgrade.run)} />
                ) : (
                  <WinPrimary look={buttonLook} onClick={() => finish(action?.run)}>{buttonText}</WinPrimary>
                )}
              </Swap>
            </div>
          </div>
        </div>
        <button ref={cross} type="button" data-solid className={styles.close} onClick={() => closePrizePeek()} aria-label="Close">
          <X aria-hidden size={20} strokeWidth={3} />
        </button>
        {pack && <GiftOddsSheet open={oddsOpen} onClose={() => setOddsOpen(false)} giftId={pack.id} name={pack.name} color={pack.riveIndex} zIndex={1700} />}
      </Dialog.Content>
    </div>
  );
}

export function PrizePeekHost() {
  const request = usePrizePeek((state) => state.request);
  const open = !!request;
  useRegisterOpenSheet(open);
  useAutoPopupHold('prize-peek', open);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) closePrizePeek(); }}>
      <AnimatePresence>
        {request && (
          <Dialog.Portal key={request.key} forceMount>
            <PeekStage request={request} />
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
