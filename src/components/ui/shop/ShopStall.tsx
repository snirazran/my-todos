'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { FlyMark } from '@/components/ui/FlyAmount';
import { Icon } from '@/components/ui/Icon';
import MerchantFrog, { type MerchantFrogHandle } from '@/components/ui/shop/MerchantFrog';
import styles from '@/components/ui/shop/ShopStall.module.css';
import { flyFliesFromCounter } from '@/lib/flyFlight';
import { PURCHASE_CELEBRATION_EVENT, type PurchaseCelebrationDetail } from '@/lib/purchaseCelebration';
import { useSheetStore } from '@/lib/sheetStore';
import {
  merchantRestLine,
  merchantRestockLine,
  merchantReturnLine,
  merchantSoldLine,
  merchantTapLine,
  type MerchantContext,
} from '@/lib/skins/merchantLines';
import { cn } from '@/lib/utils';

export type SellerOffer = {
  id: string;
  name: string;
  image?: string;
  swatch?: boolean;
  art: ReactNode;
  price: number;
  percent: number;
  isPremium: boolean;
  action: string;
  onPreview: () => void;
};

type ArtBox = { left: number; top: number; width: number; height: number; ratio: number };
type Gesture = 'lean' | 'hop' | 'jump';

const SELLER_NAME = 'Sir Croaksalot';
const BG = '/shop/shop-bg.webp';
const COUNTER = '/shop/shop-counter.webp';
const ENTER_FALLBACK_MS = 4000;
const SCREEN_CLEAR_MS = 320;
const LAND_AT_MS = 300;
const NAME_DELAY_MS = 420;
const WORD_STAGGER_MS = 38;
const LINE_MS = 2900;
const SALE_MS = 1500;
const TAP_STREAK_MS = 4000;
const ITEM_WIDTH = 19.9;
const ITEM_MAX_RATIO = 0.95;
const STARS = [
  { x: -52, y: -62, size: 1 },
  { x: 34, y: -84, size: 0.65 },
  { x: 50, y: -48, size: 0.85 },
];

const GESTURES: Record<Gesture, { frames: Keyframe[]; duration: number }> = {
  lean: {
    duration: 1600,
    frames: [
      { transform: 'none' },
      { transform: 'translate(-8px, 5px) rotate(-5deg)', offset: 0.2 },
      { transform: 'translate(-5px, 3px) rotate(-3deg)', offset: 0.32 },
      { transform: 'translate(-5px, 3px) rotate(-3deg)', offset: 0.72 },
      { transform: 'none' },
    ],
  },
  hop: {
    duration: 800,
    frames: [
      { transform: 'none' },
      { transform: 'translateY(9px) scale(1.04, 0.93)', offset: 0.13 },
      { transform: 'translateY(-34px) rotate(2deg)', offset: 0.32 },
      { transform: 'translateY(-26px) rotate(-1deg)', offset: 0.44 },
      { transform: 'translateY(4px) scale(1.03, 0.95)', offset: 0.68 },
      { transform: 'none' },
    ],
  },
  jump: {
    duration: 1000,
    frames: [
      { transform: 'none' },
      { transform: 'translateY(8px) scale(1.04, 0.93)', offset: 0.1 },
      { transform: 'translateY(-46px) rotate(-3deg)', offset: 0.32 },
      { transform: 'translateY(-34px) rotate(2deg)', offset: 0.46 },
      { transform: 'translateY(5px) scale(1.03, 0.95)', offset: 0.7 },
      { transform: 'none' },
    ],
  },
};

function measureArt(image: HTMLImageElement): ArtBox {
  const { naturalWidth, naturalHeight } = image;
  const whole = { left: 0, top: 0, width: 1, height: 1, ratio: naturalHeight / naturalWidth || 1 };
  const width = 96;
  const height = Math.max(1, Math.round(width * whole.ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return whole;
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    let x0 = width;
    let y0 = height;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] < 60) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
    }
    if (x1 <= x0 || y1 <= y0) return whole;
    return {
      left: x0 / width,
      top: y0 / height,
      width: (x1 - x0) / width,
      height: (y1 - y0) / height,
      ratio: (y1 - y0) / (x1 - x0),
    };
  } catch {
    return whole;
  }
}

function useArtBox(src?: string) {
  const [art, setArt] = useState<{ src: string; box: ArtBox | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const image = new Image();
    image.onload = () => { if (alive) setArt({ src, box: measureArt(image) }); };
    image.onerror = () => { if (alive) setArt({ src, box: null }); };
    image.src = src;
    return () => { alive = false; };
  }, [src]);
  const current = art?.src === src ? art : null;
  return { ready: !src || !!current, box: current?.box ?? null };
}

function CushionArt({ offer, box }: { offer: SellerOffer; box: ArtBox | null }) {
  if (offer.swatch && offer.image) {
    return <img src={offer.image} alt="" draggable={false} className="aspect-square w-full rounded-[14px] object-cover ring-2 ring-white" />;
  }
  if (!offer.image || !box) return <span className="relative block aspect-square w-full translate-y-[17%]">{offer.art}</span>;
  return (
    <span className="relative block w-full" style={{ aspectRatio: 1 / box.ratio }}>
      <img src={offer.image} alt="" draggable={false} className="absolute max-w-none select-none"
        style={{
          width: `${100 / box.width}%`,
          left: `${(-100 * box.left) / box.width}%`,
          top: `${(-100 * box.top) / box.height}%`,
        }} />
    </span>
  );
}

function Words({ text, delay = 0 }: { text: string; delay?: number }) {
  let index = 0;
  return text.split(/(\*[^*]+\*)/).filter(Boolean).map((part, group) => {
    const strong = part.startsWith('*');
    return part.replace(/\*/g, '').split(/(?<=\s)/).map((word, i) => (
      <span key={`${group}-${i}`} className={cn(styles.word, strong && 'font-black text-[#447d3f] dark:text-[#93cf8a]')}
        style={{ animationDelay: `${delay + index++ * WORD_STAGGER_MS}ms` }}>
        {word}
      </span>
    ));
  });
}

function BubbleTail() {
  return (
    <svg aria-hidden width={30} height={12} viewBox="0 0 30 12" className="relative left-[68%] -mt-px block -translate-x-1/2 fill-card">
      <path d="M0 0C7.4 0 10.9 2.5 12.9 9.1c.8 2.5 3.4 2.5 4.2 0C19.1 2.5 22.6 0 30 0Z" />
    </svg>
  );
}

export function ShopStall({ offer, context, dealsKey, loading, onSale }: {
  offer?: SellerOffer;
  context: MerchantContext;
  dealsKey: string;
  loading: boolean;
  onSale: (waiting: boolean) => void;
}) {
  const reduceMotion = useReducedMotion();
  const merchantRef = useRef<MerchantFrogHandle>(null);
  const merchantBoxRef = useRef<HTMLDivElement>(null);
  const itemRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const [counterReady, setCounterReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [clear, setClear] = useState(true);
  const [shown, setShown] = useState<SellerOffer | null>(null);
  const [shownBox, setShownBox] = useState<ArtBox | null>(null);
  const [moving, setMoving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sold, setSold] = useState(false);
  const [sale, setSale] = useState<string | null>(null);
  const [line, setLine] = useState<{ text: string; at: number } | null>(null);
  const [named, setNamed] = useState<string | null>(null);
  const art = useArtBox(offer?.image);

  const latest = useRef({ offer, context, box: art.box, onSale });
  latest.current = { offer, context, box: art.box, onSale };
  const timers = useRef(new Set<number>());
  const lineTimer = useRef(0);
  const saleRunning = useRef(false);
  const previewed = useRef(false);
  const taps = useRef({ count: 0, at: 0 });

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
    return timer;
  }, []);

  const gesture = useCallback((name: Gesture) => {
    if (reduceMotion) return;
    const { frames, duration } = GESTURES[name];
    bubbleRef.current?.animate(frames, { duration, easing: 'ease-in-out' });
  }, [reduceMotion]);

  const say = useCallback((text: string) => {
    window.clearTimeout(lineTimer.current);
    setLine({ text, at: Date.now() });
    lineTimer.current = later(LINE_MS, () => setLine(null));
  }, [later]);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), ENTER_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const covered = useSheetStore((state) => state.count > 0);
  useEffect(() => {
    if (covered) {
      setClear(false);
      return;
    }
    const timer = window.setTimeout(() => setClear(true), SCREEN_CLEAR_MS);
    return () => window.clearTimeout(timer);
  }, [covered]);

  useEffect(() => {
    const onPurchase = (event: Event) => {
      const { id } = (event as CustomEvent<PurchaseCelebrationDetail>).detail;
      if (saleRunning.current) return;
      setSale((current) => (current && current === latest.current.offer?.id ? current : id));
      latest.current.onSale(true);
    };
    window.addEventListener(PURCHASE_CELEBRATION_EVENT, onPurchase);
    return () => {
      window.removeEventListener(PURCHASE_CELEBRATION_EVENT, onPurchase);
      latest.current.onSale(false);
    };
  }, []);

  const ready = entered && clear && !loading;

  useEffect(() => {
    if (!ready || !sale || moving || saleRunning.current) return;
    previewed.current = false;
    const stall = merchantBoxRef.current?.getBoundingClientRect();
    if (!stall || stall.top + stall.height * 0.6 < 0) {
      latest.current.onSale(false);
      setSale(null);
      return;
    }
    saleRunning.current = true;
    const isPick = sale === shown?.id;
    const target = (isPick ? itemRef.current : null) ?? merchantBoxRef.current;
    const finish = () => {
      if (isPick) {
        setSold(true);
        itemRef.current?.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
      }
      merchantRef.current?.purchase();
      gesture('jump');
      say(merchantSoldLine(latest.current.context.furniture));
      later(SALE_MS, () => {
        saleRunning.current = false;
        setSale(null);
      });
    };
    latest.current.onSale(false);
    if (target) flyFliesFromCounter({ to: target.getBoundingClientRect(), count: 8, onFirstLand: finish });
    else finish();
  }, [ready, sale, moving, shown, gesture, later, say]);

  const offerId = offer?.id;
  const shownId = shown?.id;
  useEffect(() => {
    if (!ready || sale || moving || !art.ready || offerId === shownId) return;
    setMoving(true);
    if (shownId) setLeaving(true);
    if (offerId) {
      setNamed(null);
      setLine(null);
      if (!reduceMotion) merchantRef.current?.present();
      gesture('lean');
    }
    later(offerId ? LAND_AT_MS : 180, () => {
      const { offer: next, box } = latest.current;
      setShown(next && next.id === offerId ? next : null);
      setShownBox(box);
      setLeaving(false);
      setSold(false);
      setMoving(false);
    });
    later(LAND_AT_MS + 900, () => setNamed(offerId ?? null));
  }, [ready, sale, moving, art.ready, offerId, shownId, reduceMotion, gesture, later]);

  useEffect(() => {
    if (!ready || sale || !previewed.current) return;
    previewed.current = false;
    if (offerId !== shownId) return;
    if (merchantRef.current?.interact()) gesture('hop');
    say(merchantReturnLine(latest.current.context.furniture));
  }, [ready, sale, offerId, shownId, gesture, say]);

  const dealsRef = useRef<{ key: string; offer?: string } | null>(null);
  useEffect(() => {
    if (!ready || !dealsKey) return;
    const previous = dealsRef.current;
    dealsRef.current = { key: dealsKey, offer: offerId };
    if (!previous || previous.key === dealsKey || previous.offer !== offerId || sale) return;
    if (merchantRef.current?.interact()) gesture('hop');
    say(merchantRestockLine());
  }, [ready, dealsKey, offerId, sale, gesture, say]);

  const onPoke = () => {
    const now = Date.now();
    taps.current = { count: now - taps.current.at < TAP_STREAK_MS ? taps.current.count + 1 : 1, at: now };
    gesture('hop');
    if (entered && !moving && !sale) say(merchantTapLine(latest.current.context, taps.current.count));
  };

  const live = shown && offer?.id === shown.id ? offer : shown;
  const pick = moving && offer ? offer : live;
  const preview = () => {
    if (moving || sale || !live || live.id !== offerId) return;
    previewed.current = true;
    live.onPreview();
  };

  const restLine = merchantRestLine(context);
  const bubble = !entered || loading ? null
    : line ? { key: `line-${line.at}`, text: line.text }
      : pick ? { key: `pick-${pick.id}`, pick }
        : offer ? null
          : { key: restLine, text: restLine };
  const itemWidth = shownBox && !live?.swatch ? ITEM_WIDTH * Math.min(1, ITEM_MAX_RATIO / shownBox.ratio) : ITEM_WIDTH;
  const price = live && `${live.price.toLocaleString()} ${live.price === 1 ? 'fly' : 'flies'} ${live.isPremium ? 'today' : 'with Plus'}`;

  return (
    <div className={styles.hero}>
      <div className={styles.stage}>
        <div aria-hidden className={styles.scene}>
          {[-2, -1, 1, 2].map((step) => (
            <img key={step} src={BG} alt="" draggable={false} loading="lazy" className={cn(styles.layer, styles.wide)}
              style={{ left: `${step * 99.9}%`, transform: step % 2 ? 'scaleX(-1)' : undefined }} />
          ))}
          <img src={BG} alt="" draggable={false} fetchPriority="high" className={styles.layer} />
        </div>
        <div ref={merchantBoxRef} className={styles.merchant}>
          {counterReady && (
            <MerchantFrog ref={merchantRef} width="100%" onEntered={() => setEntered(true)} onPoke={onPoke} />
          )}
        </div>
        <div aria-hidden className={styles.scene}>
          <span className={cn(styles.wide, styles.wingLeft)} />
          <span className={cn(styles.wide, styles.wingRight)} />
          <img src={COUNTER} alt="" draggable={false} fetchPriority="high"
            ref={(node) => { if (node?.complete) setCounterReady(true); }}
            onLoad={() => setCounterReady(true)} onError={() => setCounterReady(true)}
            className={cn(styles.layer, styles.middle)} />
        </div>

        {live && (
          <button type="button" onClick={preview} className={styles.pick}
            aria-label={`${live.action}, ${live.name}, ${live.percent}% off, ${price}`} />
        )}
        {live && (
          <div key={live.id} aria-hidden className={styles.spot}>
            <span className={cn(styles.glow, leaving ? styles.fading : styles.glowing)} />
            <span className={cn(styles.shade, leaving ? styles.fading : styles.shading)} />
            <div className={cn(styles.item, leaving ? styles.leaving : styles.landing)}
              style={{ width: `calc(var(--stage-w) * ${itemWidth / 100})`, left: `calc(var(--stage-w) * ${-itemWidth / 200})` }}>
              <div ref={itemRef} className="origin-bottom"><CushionArt offer={live} box={shownBox} /></div>
            </div>
            {!leaving && (
              <span className={styles.stars}>
                {STARS.map((star, index) => (
                  <svg key={index} viewBox="0 0 20 20" className={styles.star}
                    style={{ left: star.x, top: star.y, width: 20 * star.size, height: 20 * star.size, animationDelay: `${220 + index * 60}ms` }}>
                    <path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0Z" />
                  </svg>
                ))}
              </span>
            )}
          </div>
        )}
        {live && (
          <div key={`tag-${live.id}`} aria-hidden className={styles.tag}>
            <span className={cn(styles.pill, sold && styles.sold, leaving ? styles.fading : styles.popping)}>
              {sold ? 'Sold!' : (
                <>
                  {live.percent > 0 && <span className={styles.off}>-{live.percent}%</span>}
                  <FlyMark size={24} />
                  {live.price.toLocaleString()}
                  {!live.isPremium && <Icon name="frogPlus" className="-my-2 -mr-4 size-8 rotate-12" />}
                </>
              )}
            </span>
          </div>
        )}

        <div ref={bubbleRef} className={styles.bubble}>
          <AnimatePresence mode="wait">
            {bubble && (
              <motion.div key={bubble.key}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.8, y: reduceMotion ? 0 : 6, transition: { duration: 0.12, ease: [0.4, 0, 1, 1] } }}
                transition={{ opacity: { duration: 0.14 }, default: { type: 'spring', stiffness: 520, damping: 26, mass: 0.8 } }}
                transformTemplate={(_, generated) => `translateX(-68%) ${generated}`}
                style={{ transformOrigin: '68% 100%' }}
                className="frog-bubble absolute bottom-0 left-0 w-max">
                {'pick' in bubble && bubble.pick ? (
                  <button type="button" tabIndex={-1} onClick={preview}
                    className="pointer-events-auto block max-w-[212px] narrow:max-w-[176px] touch-manipulation rounded-[22px] bg-card px-4 pb-3 pt-2.5 text-left outline-none active:brightness-95">
                    <span className="block text-[11.5px] font-black leading-none text-[#447d3f] dark:text-[#93cf8a]">My pick today</span>
                    <span dir="auto" className="mt-1 line-clamp-2 text-[18px] narrow:text-[16px] font-black leading-[1.15] tracking-tight text-foreground [overflow-wrap:anywhere]">
                      <Words key={bubble.pick.id} text={bubble.pick.name} delay={named === bubble.pick.id ? 0 : NAME_DELAY_MS} />
                    </span>
                    <span className="mt-2 flex h-7 w-fit items-center gap-0.5 rounded-[11px] bg-[#447d3f] pl-3 pr-2 text-[13px] font-black leading-none text-white shadow-[0_2px_0_#2c511a]">
                      {bubble.pick.action} <ChevronRight className="size-3.5" strokeWidth={3.5} aria-hidden />
                    </span>
                  </button>
                ) : (
                  <div role="status" className="max-w-[190px] rounded-[22px] bg-card px-4 pb-2.5 pt-2.5">
                    <span className="mb-1 block text-[11.5px] font-black leading-none text-[#447d3f] dark:text-[#93cf8a]">{SELLER_NAME}</span>
                    <p className="text-balance text-[15px] font-semibold leading-[1.3] text-foreground"><Words text={bubble.text ?? ''} /></p>
                  </div>
                )}
                <BubbleTail />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
