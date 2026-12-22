import { PondLilyPad } from '@/components/auth/FirstPond';
import { PondLotus, type LotusTint } from '@/components/ui/PondLotus';

type Bloom = { x: number; y: number; scale: number; tint?: LotusTint };

const BLOOMS: Bloom[][] = [
  [],
  [],
  [{ x: 70, y: 98, scale: 0.98 }],
  [{ x: 366, y: 80, scale: 0.72, tint: 'gold' }, { x: 70, y: 98, scale: 0.98 }],
  [{ x: 134, y: 78, scale: 0.68, tint: 'violet' }, { x: 366, y: 80, scale: 0.72, tint: 'gold' }, { x: 64, y: 100, scale: 0.98 }],
];

function SmallPad() {
  return <path fill="#87cd5b" d="M-13 12C-77 9-68-17-4-16C68-16 76 11 5 13L-3 6Z" />;
}

function Shoots({ reeds }: { reeds: boolean }) {
  return (
    <g transform="translate(430 105)">
      <path fill="#87cd5b" d="M-16 12C-82 8-64-18 7-16C72-15 72 11 1 13L-5 6Z" />
      {reeds && (
        <g fill="none">
          <path d="M-6 0Q-10-52-2-92" strokeWidth="8" />
          <path stroke="#66b953" d="M-6 0Q-10-52-2-92" strokeWidth="3" />
          <path d="M-2-92l3-22" strokeWidth="19" />
          <path stroke="#c9803d" d="M-2-92l3-22" strokeWidth="12" />
        </g>
      )}
      <path fill="#66b953" d="M-9 1Q-12-44-39-65Q-5-60-2-15Q2-46 22-51Q6-30 4 1Z" />
      <path fill="none" d="M16 0Q17-16 26-32" strokeWidth="5" />
      <path fill="#a1db64" d="M17-4Q29-29 51-22Q45-3 17-4Z" />
      <g transform="translate(26 -30) rotate(14) scale(.69)">
        <PondLotus open={false} />
      </g>
    </g>
  );
}

export function LeapLily({ league = 0, className }: { league?: number; className?: string }) {
  const stage = Math.min(BLOOMS.length - 1, Math.max(0, league));
  return (
    <svg aria-hidden viewBox="16 -34 483 274" className={className} strokeLinecap="round" strokeLinejoin="round">
      <path fill="#06303f" opacity=".26" d="M62 136Q70 176 190 190C300 201 420 184 437 142Q450 178 372 196C260 216 92 204 62 164Z" />
      <path fill="none" stroke="var(--ripple)" strokeWidth="4.5" opacity=".72"
        d="M46 146C68 190 300 210 401 171M418 164Q451 150 449 137" />
      <g stroke="#224735" strokeWidth="3.5">
        {stage > 0 && <Shoots reeds={stage === BLOOMS.length - 1} />}
        {BLOOMS[stage].map(({ x, y, scale, tint }) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
            <SmallPad />
            <PondLotus open tint={tint} />
          </g>
        ))}
      </g>
      <PondLilyPad />
    </svg>
  );
}
