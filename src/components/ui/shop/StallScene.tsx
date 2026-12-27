import type { Ref } from 'react';
import styles from '@/components/ui/shop/ShopStall.module.css';
import { cn } from '@/lib/utils';

const BG = '/shop/shop-bg.webp';
const COUNTER = '/shop/shop-counter.webp';

export function StallBack() {
  return (
    <div aria-hidden className={cn(styles.scene, styles.back)}>
      {[-2, -1, 1, 2].map((step) => (
        <img key={step} src={BG} alt="" draggable={false} loading="lazy" className={cn(styles.layer, styles.wide)}
          style={{ left: `${step * 99.9}%`, transform: step % 2 ? 'scaleX(-1)' : undefined }} />
      ))}
      <img src={BG} alt="" draggable={false} fetchPriority="high" decoding="sync" className={styles.layer} />
    </div>
  );
}

export function StallCounter({ imageRef, onReady }: { imageRef?: Ref<HTMLImageElement>; onReady?: () => void }) {
  return (
    <div aria-hidden className={cn(styles.scene, styles.front)}>
      <span className={cn(styles.wide, styles.wingLeft)} />
      <span className={cn(styles.wide, styles.wingRight)} />
      <img ref={imageRef} src={COUNTER} alt="" draggable={false} fetchPriority="high" decoding="sync"
        onLoad={onReady} onError={onReady} className={cn(styles.layer, styles.middle)} />
    </div>
  );
}

export function StallBackdrop() {
  return (
    <div aria-hidden className={styles.hero}>
      <div className={styles.stage}>
        <StallBack />
        <StallCounter />
      </div>
    </div>
  );
}
