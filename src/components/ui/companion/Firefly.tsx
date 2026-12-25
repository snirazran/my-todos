import { useId } from 'react';
import type { CompanionMood } from '@/lib/companion/flight';
import styles from './Firefly.module.css';

const INK = '#0b0b0b';
const HEAD = 'M100 42C138 42 152 66 152 90C152 116 130 128 100 128C70 128 48 116 48 90C48 66 62 42 100 42Z';

function Wing({ side }: { side: 'left' | 'right' }) {
  return (
    <g transform={side === 'right' ? 'translate(200 0) scale(-1 1)' : undefined}>
      <g className={styles.wing}>
        <path d="M80 118C40 54-2 62 2 98C6 126 48 134 80 126Z" fill="#dff7f2" strokeWidth="6" />
        <path d="M20 90Q46 101 66 117" stroke="#8fd0c8" strokeWidth="5" />
      </g>
    </g>
  );
}

function Eyes({ mood }: { mood: CompanionMood }) {
  if (mood === 'sleep') return <path d="M-29 1Q-20 10-11 1M11 1Q20 10 29 1" strokeWidth="5" />;
  if (mood === 'grin' || mood === 'kiss') return <path d="M-30 4Q-20-10-10 4M10 4Q20-10 30 4" strokeWidth="6" />;
  if (mood === 'wink') {
    return (
      <>
        <g transform="translate(-20 0)" stroke="none">
          <ellipse rx="9.5" ry="11.5" fill={INK} />
          <circle cx="3.4" cy="-4.5" r="3.7" fill="#fff" />
        </g>
        <path d="M10 4Q20-8 30 4" strokeWidth="6" />
      </>
    );
  }
  if (mood === 'dizzy') {
    return [-20, 20].map((x) => (
      <g key={x} transform={`translate(${x} 0)`}>
        <path className={styles.swirl} d="M1 1Q4-3 0-5Q-7-6-7 1Q-6 9 2 9Q11 7 10-2Q8-12-3-12" strokeWidth="4" />
      </g>
    ));
  }
  const wide = mood === 'gasp' ? 1.16 : 1;
  return (
    <g className={styles.eyes} stroke="none">
      {[-20, 20].map((x) => (
        <g key={x} transform={`translate(${x} 0) scale(${wide})`}>
          <ellipse rx="9.5" ry="11.5" fill={INK} />
          <circle cx="3.4" cy="-4.5" r="3.7" fill="#fff" />
        </g>
      ))}
    </g>
  );
}

function Mouth({ mood }: { mood: CompanionMood }) {
  if (mood === 'gasp') return <ellipse cy="20" rx="6" ry="7.5" fill="#7d2438" strokeWidth="4" />;
  if (mood === 'sleep') return <path d="M-5 16Q0 20 5 16" strokeWidth="4.5" />;
  if (mood === 'kiss') return <path d="M-3 11Q6 12 1 16.5Q7 20-3 22" strokeWidth="4.5" />;
  if (mood === 'dizzy') return <path d="M-12 19Q-7 12-2 18T8 18T13 15" strokeWidth="4.5" />;
  if (mood === 'happy') return <path d="M-11 13Q0 24 11 13" strokeWidth="5" />;
  return (
    <>
      <path d="M-13 11H13Q11 29 0 29Q-11 29-13 11Z" fill="#7d2438" strokeWidth="4.5" />
      <path d="M-6 25Q0 18 6 25Q0 29-6 25Z" fill="#ff8a94" stroke="none" />
    </>
  );
}

export function Firefly({ size, mood = 'happy', flapping = true, paused = false, halo = false, waving = false, holding = false, className }: {
  size?: number;
  mood?: CompanionMood;
  flapping?: boolean;
  paused?: boolean;
  halo?: boolean;
  waving?: boolean;
  holding?: boolean;
  className?: string;
}) {
  const glow = useId();
  const skull = useId();
  return (
    <svg aria-hidden viewBox="0 0 200 200" width={size ?? '100%'} height={size ?? '100%'} fill="none" stroke={INK}
      strokeLinecap="round" strokeLinejoin="round" className={`${styles.fly} ${className ?? ''}`}
      data-flapping={flapping || undefined} data-seated={!flapping || undefined} data-paused={paused || undefined}>
      {halo && (
        <>
          <radialGradient id={glow}>
            <stop offset=".3" stopColor="#ffe45c" stopOpacity=".85" />
            <stop offset="1" stopColor="#ffe45c" stopOpacity="0" />
          </radialGradient>
          <circle className={styles.halo} cx="100" cy="168" r="72" fill={`url(#${glow})`} stroke="none" />
        </>
      )}
      <g className={styles.upper}>
        <Wing side="left" />
        <Wing side="right" />
        <path d={waving || holding ? 'M68 128Q54 131 53 144' : 'M68 128Q54 131 53 144M132 128Q146 131 147 144'} strokeWidth="6" />
      </g>
      <g className={styles.tail}>
        <ellipse cx="100" cy="138" rx="27" ry="20" fill="#ffc53d" strokeWidth="6" />
        <path d="M76 146Q100 156 124 146Q140 164 126 182Q114 194 100 194Q86 194 74 182Q60 164 76 146Z" fill="#fff89a" strokeWidth="6" />
        <path d="M84 162Q82 176 92 183" stroke="#fff" strokeWidth="6" />
      </g>
      <g className={styles.legs}>
        {[86, 114].map((x) => (
          <g key={x} className={styles.leg}>
            <path d={`M${x} 166V184`} strokeWidth="6" />
            <ellipse cx={x} cy="189" rx="9" ry="6" fill="#ffc53d" strokeWidth="5" />
          </g>
        ))}
      </g>
      <g className={styles.head}>
        <path d="M82 52Q74 34 60 32M118 52Q126 34 140 32" strokeWidth="6" />
        <circle cx="57" cy="32" r="7.5" fill="#ffe98a" strokeWidth="5" />
        <circle cx="143" cy="32" r="7.5" fill="#ffe98a" strokeWidth="5" />
        <path d={HEAD} fill="#ffc53d" stroke="none" />
        <path d="M66 62Q78 51 94 50" stroke="#ffeb9c" strokeWidth="6" />
        <clipPath id={skull}><path d={HEAD} /></clipPath>
        <g clipPath={`url(#${skull})`}>
          <g className={styles.cheeks} fill="#ff9f8f" stroke="none">
            <ellipse cx="66" cy="104" rx="7.5" ry="4.6" />
            <ellipse cx="134" cy="104" rx="7.5" ry="4.6" />
          </g>
        </g>
        <path d={HEAD} strokeWidth="6" />
        <g transform="translate(100 44) scale(.8)">
          <path d="M-22 2L-26-24L-11-12L0-31L11-12L26-24L22 2Q0 9-22 2Z" fill="#ffb62e" strokeWidth="7" />
          <path d="M-18-2Q0 4 18-2" stroke="#e58a12" strokeWidth="5" />
          <circle cx="-26" cy="-26" r="5" fill="#fff3b8" strokeWidth="5" />
          <circle cy="-33" r="5.5" fill="#ff6f7d" strokeWidth="5" />
          <circle cx="26" cy="-26" r="5" fill="#fff3b8" strokeWidth="5" />
        </g>
        <g className={styles.face}>
          <g transform="translate(100 90)">
            <Eyes mood={mood} />
            <Mouth mood={mood} />
          </g>
        </g>
      </g>
      {(waving || holding) && (
        <g className={holding ? undefined : styles.wave}>
          <path d="M132 130Q162 130 172 92" strokeWidth="6" />
          <circle cx="173" cy="84" r="11" fill="#ffc53d" strokeWidth="5" />
        </g>
      )}
    </svg>
  );
}
