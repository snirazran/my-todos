import type { Rarity } from '@/lib/skins/catalog';

const fabric: Record<Rarity, string> = {
  common: '#a5bacb',
  uncommon: '#55d5a1',
  rare: '#6dcaff',
  epic: '#be95ff',
  legendary: '#ffc447',
};

export function TradePouch({ rarity }: { rarity: Rarity }) {
  return (
    <svg viewBox="0 0 128 92" aria-hidden className="h-full w-full" fill="none">
      <ellipse cx="64" cy="80" rx="56" ry="10" stroke="#dcfff2" strokeWidth="1.5" opacity=".55" />
      <g strokeWidth="1.7" strokeLinejoin="round">
        <path d="M28 78C26 62 95 57 101 73C107 90 35 94 28 78Z" fill="#457b23" stroke="#214521" />
        <path d="M48 77 30 80C8 63 94 52 101 71C106 84 51 90 36 82Z" fill="#92ce45" stroke="#365621" />
        <path d="m48 77 24 6M65 76l24 4M41 68l-8 5" stroke="#cee663" />
        <ellipse fill="#335e23" opacity=".55" cx="64" cy="74" rx="26" ry="6" />
      </g>
      <g stroke="#283938" strokeWidth="2.3" strokeLinejoin="round" fill={fabric[rarity]}>
        <path d="M54 26C51 19 39 8 49 9L57 11Q63 -1 70 10C75 10 81 5 81 12L73 26Z" />
        <path d="M54 23C40 32 31 47 36 63C40 81 86 81 92 62C97 47 86 32 74 23Z" />
      </g>
      <path d="M79 29C102 66 63 77 36 55C36 79 82 82 91 61Q96 45 79 29M56 11L61 21H58ZM71 10 68 21H71Z" fill="#192047" opacity=".22" />
      <path d="M43 46Q44 39 53 32M42 51v2" stroke="white" strokeWidth="4" opacity=".52" strokeLinecap="round" />
      <path d="M74 24Q83 23 84 33T91 41M73 25Q75 32 73 35" stroke="#855226" strokeWidth="5" strokeLinecap="round" />
      <path d="M74 24Q83 23 84 33T91 41M73 25Q75 32 73 35" stroke="#ffda56" strokeWidth="2.7" strokeLinecap="round" />
      <rect x="49" y="19" width="30" height="8" rx="4" fill="#ffc742" stroke="#694916" strokeWidth="2" />
      <path d="M54 22H72" stroke="#fff5a9" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M56 43C56 34 73 33 73 42C73 49 64 48 64 54M64 62v.5" stroke="#263341" strokeOpacity=".4" strokeWidth="8" strokeLinecap="round" transform="translate(0 1)" />
      <path d="M56 43C56 34 73 33 73 42C73 49 64 48 64 54M64 62v.5" stroke="#fffce7" strokeWidth="6" strokeLinecap="round" />
      <path d="M98 9Q99 21 109 22Q99 23 98 35Q97 23 87 22Q97 21 98 9ZM27 32Q28 40 35 41Q28 42 27 51Q26 42 19 41Q26 40 27 32Z" fill="#ffe26b" stroke="#fffadc" strokeWidth="1.6" />
      <path d="M36 15v9m-4-4h8m66 24v10m-5-5h10" stroke="#fffbe5" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
