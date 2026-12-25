import type { CSSProperties } from 'react';

export const CANDY_COLORS = ['pink', 'yellow', 'blue', 'purple', 'orange', 'green'] as const;

export const candySrc = (index: number) => `/candy/${CANDY_COLORS[Math.abs(index) % CANDY_COLORS.length]}.webp`;

export const candyIndex = (key: string) =>
  Array.from(key).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);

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
