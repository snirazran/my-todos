import type { CSSProperties } from 'react';
import { CANDY_COLORS } from '@/lib/bonus/candyColor';

export const candySrc = (index: number) => `/candy/${CANDY_COLORS[Math.abs(index) % CANDY_COLORS.length]}.webp`;

export function Candy({
  index,
  size,
  className,
  style,
}: {
  index: number;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-candy
      src={candySrc(index)}
      alt=""
      draggable={false}
      className={className}
      style={{ display: 'block', maxWidth: 'none', width: size, height: size, ...style }}
    />
  );
}
