'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { hasItemArt, itemArtLarge, itemArtSmall } from '@/components/ui/skins/ItemArt';
import type { WardrobeSlot } from '@/lib/skins/catalog';
import { BARE } from './peekWords';
import styles from './Win.module.css';

const FROG_WAIT_MS = 1200;

type Piece = { slot: string; riveIndex: number };

function useSharpArt(item: Piece) {
  const small = itemArtSmall(item);
  const large = itemArtLarge(item);
  const [src, setSrc] = useState(small);
  useEffect(() => {
    if (!large) return;
    let wanted = true;
    const image = new Image();
    image.src = large;
    image.decode().then(() => wanted && setSrc(large), () => {});
    return () => {
      wanted = false;
    };
  }, [large]);
  return src;
}

export function WearArt({ item, outfit, dressed, frogReady, frogRef, paused = false }: {
  item: Piece;
  outfit: Partial<Record<WardrobeSlot, number>>;
  dressed: boolean;
  frogReady: boolean;
  frogRef: (node: FrogHandle | null) => void;
  paused?: boolean;
}) {
  const still = !!useReducedMotion();
  const pictured = hasItemArt(item);
  const src = useSharpArt(item);
  const picture = useRef<HTMLImageElement | null>(null);
  const wasOn = useRef(false);
  const [called, setCalled] = useState(!pictured);
  const [drawn, setDrawn] = useState(false);
  const frogOn = drawn && (dressed || !pictured);

  useEffect(() => {
    if (frogReady || dressed) setCalled(true);
  }, [frogReady, dressed]);

  useEffect(() => {
    if (!called) return;
    const timer = window.setTimeout(() => setDrawn(true), FROG_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [called]);

  useLayoutEffect(() => {
    const back = wasOn.current && !frogOn;
    wasOn.current = frogOn;
    if (!back || still) return;
    picture.current?.animate(
      [
        { transform: 'scale(0.7)', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { transform: 'scale(1.09)', offset: 0.55, easing: 'ease-in-out' },
        { transform: 'none' },
      ],
      { duration: 340 },
    );
  }, [frogOn, still]);

  const onDressed = useCallback(() => setDrawn(true), []);

  return (
    <>
      {pictured && (
        <span className={styles.itemSeat} data-off={frogOn || undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={picture} src={src} alt="" draggable={false} className={styles.item} />
        </span>
      )}
      {called && (
        <div className={styles.frogIn} data-drawn={frogOn || undefined} data-pop={!pictured || undefined}>
          <div data-seat className={styles.frog}>
            <Frog
              ref={frogRef}
              indices={{ ...(dressed || pictured ? outfit : BARE), [item.slot]: item.riveIndex }}
              width="100%"
              height="100%"
              visualOffsetY={0}
              oversample={dressed || pictured ? 1.2 : 1}
              paused={paused}
              onDressed={onDressed}
            />
          </div>
        </div>
      )}
    </>
  );
}
