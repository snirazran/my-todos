import type { ReactNode } from 'react';

const POINTS = 11;
const BURST = Array.from({ length: POINTS * 2 }, (_, i) => {
  const angle = (i * Math.PI) / POINTS;
  const reach = i % 2 ? 26.5 : 32;
  return `${i ? 'L' : 'M'}${(36 + Math.sin(angle) * reach).toFixed(2)} ${(36 - Math.cos(angle) * reach).toFixed(2)}`;
}).join('') + 'Z';

export function PrizeSticker({ copies, children }: { copies?: number; children?: ReactNode }) {
  return (
    <>
      <svg viewBox="0 0 72 72" aria-hidden strokeLinejoin="round">
        <path d={BURST} transform="translate(0 4)" fill="#6b2b05" stroke="#6b2b05" strokeWidth="6" />
        <path d={BURST} fill="#ffd23f" stroke="#6b2b05" strokeWidth="7" />
        <path d={BURST} fill="#ffd23f" stroke="#ffe98f" strokeWidth="2" />
      </svg>
      <b>{children ?? (copies ? `×${copies}` : 'New!')}</b>
    </>
  );
}
