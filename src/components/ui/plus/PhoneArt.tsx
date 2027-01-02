import { hasItemArt } from '@/components/ui/skins/ItemArt';
import type { Prize } from '@/lib/plus/rewards';

export function needsPhoneArt(item: Prize['item']) {
  return item?.slot === 'hand_item' && /^(cell[ -]?phone|phone|smartphone)$/i.test(item.name.trim()) && !hasItemArt(item);
}

export function PhoneArt() {
  return (
    <svg aria-hidden viewBox="0 0 64 80" width="86%" height="86%">
      <g transform="rotate(14 32 40)">
        <rect x="12" y="5" width="40" height="70" rx="8" fill="#365275" stroke="#172e42" strokeWidth="3" />
        <rect x="16" y="12" width="32" height="52" rx="4" fill="#9ae1ef" />
        <path d="m16 42 25-30h5L16 50z" fill="#fff" opacity=".6" />
        <circle cx="32" cy="69.5" r="2.4" fill="#fff" />
        <path d="M26 9h12" stroke="#b5c9da" strokeWidth="2" strokeLinecap="round" />
        <path d="M32 50Q16 38 24 33q4-3 8 2 5-5 9-1 6 6-9 16" fill="#ff819c" stroke="#933457" strokeWidth="2" />
      </g>
    </svg>
  );
}
