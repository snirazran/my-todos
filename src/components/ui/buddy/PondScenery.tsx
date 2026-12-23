import type { ReactNode } from 'react';
import type { PondScene } from '@/lib/buddy/scenes';
import { cn } from '@/lib/utils';
import styles from './BuddyPond.module.css';

const INK = '#203b26';

function Place({ x, y, turn = 0, size = 1, children }: { x: number; y: number; turn?: number; size?: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>{children}</g>;
}

function Cattail({ x, top, lean }: { x: number; top: number; lean: number }) {
  const tip = `M${x + lean} ${top + 5}L${x + lean * 0.8} ${top + 14}`;
  return (
    <>
      <path d={`M${x} 68Q${x} 44 ${x + lean} ${top}`} fill="none" stroke={INK} strokeWidth="3.6" />
      <path d={`M${x} 68Q${x} 44 ${x + lean} ${top}`} fill="none" stroke="#66b953" strokeWidth="1.4" />
      <path d={tip} stroke={INK} strokeWidth="7.6" />
      <path d={tip} stroke="#b06f3c" strokeWidth="4.4" />
    </>
  );
}

function Petal({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <Place x={x} y={y} turn={turn}>
      <path d="M-5 0Q-1-5 5-1Q2 5-5 0Z" fill="#ff9dbb" stroke="#c9557c" strokeWidth="1.1" />
    </Place>
  );
}

function Flower({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <Place x={x} y={y} size={size}>
      {[0, 72, 144, 216, 288].map((turn) => (
        <path key={turn} transform={`rotate(${turn})`} d="M0 0Q-5.5-5-1.5-8.5L0-7.3L1.5-8.5Q5.5-5 0 0Z" fill="#ffc2d4" stroke="#b8466c" strokeWidth="1.2" />
      ))}
      <circle r="2" fill="#ffcf4d" />
    </Place>
  );
}

function Leaf({ x, y, turn = 0, size = 1, fill }: { x: number; y: number; turn?: number; size?: number; fill: string }) {
  return (
    <Place x={x} y={y} turn={turn} size={size}>
      <path d="M0 9V5.5" stroke="#6b3216" strokeWidth="1.5" />
      <path d="M0 6L-6 6.5L-4.5 3L-8.5-1L-4.5-1.5L-4.5-5L-1.8-3.5L0-9L1.8-3.5L4.5-5L4.5-1.5L8.5-1L4.5 3L6 6.5Z" fill={fill} stroke="#6b3216" strokeWidth="1.3" />
    </Place>
  );
}

function Flake({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <Place x={x} y={y} size={size}>
      <path d="M0-5V5M-4.3-2.5L4.3 2.5M-4.3 2.5L4.3-2.5" stroke="#fff" strokeWidth="1.7" />
    </Place>
  );
}

function Star({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <Place x={x} y={y} size={size}>
      <path d="M0-1Q.12-.12 1 0Q.12.12 0 1Q-.12.12-1 0Q-.12-.12 0-1Z" fill="#fff" />
    </Place>
  );
}

function Firefly({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <Place x={x} y={y} size={size}>
      <circle r="8" fill="#ffe877" opacity=".16" />
      <circle r="4.8" fill="#ffe877" opacity=".28" />
      <circle r="2.2" fill="#fff3a6" />
    </Place>
  );
}

function Dew({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <Place x={x} y={y} size={size}>
      <path d="M-3.6 0C-3.6-4.4 3.6-4.4 3.6 0C3.6 3.2-3.6 3.2-3.6 0Z" fill="#c8faf0" stroke="#316357" strokeWidth="1.1" />
      <circle cx="-1.2" cy="-1" r="1" fill="#fff" />
    </Place>
  );
}

function Snail({ x, y }: { x: number; y: number }) {
  return (
    <Place x={x} y={y}>
      <path d="M4-1Q7-3 6.5-7M6.5-3Q9-4.5 9.5-7.5" fill="none" stroke={INK} strokeWidth="1.2" />
      <path d="M-8 3Q-4 0 1 1Q3-3.5 6-3.5Q9.5-3 8.500.5Q7 4 2 4H-7Q-9 4-8 3Z" fill="#ffd9a0" stroke={INK} strokeWidth="1.3" />
      <circle cx="-1.5" cy="-3" r="5.2" fill="#ff9f6e" stroke={INK} strokeWidth="1.3" />
      <path d="M-1.5-3Q0-4.5-1.5-5.3Q-4.3-5-3.8-2.3Q-2.500.200.5-1" fill="none" stroke="#a84f2b" strokeWidth="1.2" />
    </Place>
  );
}

function Ladybug({ x, y }: { x: number; y: number }) {
  return (
    <Place x={x} y={y}>
      <path d="M3-1.5Q7-2 6 2H2Z" fill={INK} />
      <path d="M-5.5 2Q-5-4.5 0-4.5Q4.5-4.5 5 2Z" fill="#ff5f4f" stroke={INK} strokeWidth="1.3" />
      <path d="M-.5-4.5V2" stroke={INK} strokeWidth="1" />
      <circle cx="-2.8" cy="-.5" r=".9" fill={INK} /><circle cx="2" cy="-1" r=".9" fill={INK} />
    </Place>
  );
}

type Scenery = { onPad: ReactNode; corner: ReactNode; drift: ReactNode; motion: 'hover' | 'glow'; ripples?: ReactNode };

const scenery: Record<PondScene, Scenery> = {
  day: {
    onPad: <><Dew x={14} y={47} /><Dew x={21} y={51.5} size={0.7} /><Dew x={134} y={46} size={0.9} /></>,
    corner: (
      <>
        <Cattail x={64} top={17} lean={-6} />
        <Cattail x={70} top={26} lean={5} />
        <path d="M57 68Q56 50 46 41Q62 45 65 68ZM67 68Q69 50 80 44Q75 54 74 68Z" fill="#7ccc58" stroke={INK} strokeWidth="1.7" />
      </>
    ),
    drift: (
      <Place x={26} y={34} turn={-18}>
        <path d="M-1-1Q-8-11-12-7Q-12-2-1-1ZM1-1Q2-12 7-11Q10-6 1-1Z" fill="#f4ffff" stroke={INK} strokeWidth="1.2" />
        <path d="M-12 2.5L3 0" stroke={INK} strokeWidth="4.6" /><path d="M-12 2.5L3 0" stroke="#4aa8e0" strokeWidth="2.2" />
        <circle cx="5" cy="-.5" r="3" fill="#4aa8e0" stroke={INK} strokeWidth="1.2" /><circle cx="6" cy="-1" r=".9" fill={INK} />
      </Place>
    ),
    motion: 'hover',
  },
  sunset: {
    onPad: <Ladybug x={17} y={49} />,
    corner: (
      <>
        <path d="M60 68Q60 48 52 36Q66 44 67 68ZM68 68Q69 44 80 34Q76 50 76 68ZM75 68Q78 54 88 50V68Z" fill="#e8875b" stroke="#8a3d22" strokeWidth="1.5" />
      </>
    ),
    drift: (
      <g strokeWidth="4">
        <path d="M19 21H57" stroke="#ff8a5a" />
        <path d="M20.5 27.5H55.5" stroke="#ff9c60" />
        <path d="M24.5 34H51.5" stroke="#ffb06a" />
        <path d="M32 40.5H44" stroke="#ffc67b" />
        <path d="M35 49H41M30 55H38" stroke="#ffd592" strokeWidth="2.5" />
      </g>
    ),
    motion: 'glow',
  },
  night: {
    onPad: <><Firefly x={135} y={43} /><Firefly x={13} y={47} size={0.7} /></>,
    corner: (
      <>
        <path d="M27 17A10 10 0 1 0 38 31A8.5 8.5 0 0 1 27 17Z" fill="#ffe58a" stroke="#1b2450" strokeWidth="1.5" />
        <Star x={45} y={21} size={4.5} /><Star x={14} y={26} size={3.5} />
        <path d="M58 68Q58 52 50 44Q64 48 65 68ZM66 68Q68 48 78 40Q74 54 74 68ZM74 68Q78 57 88 54V68Z" fill="#4f7fa8" stroke="#1b2450" strokeWidth="1.5" />
      </>
    ),
    drift: <><Firefly x={16} y={48} size={0.9} /><Firefly x={44} y={42} size={0.8} /><Firefly x={66} y={30} /></>,
    motion: 'glow',
  },
  rain: {
    onPad: (
      <g stroke="#fff" strokeWidth="1.7">
        <path d="M13 47V44M9 48L7 45.5M17 48L19 45.5M134 45V42M130 46L128 43.5M138 46L140 43.5" />
      </g>
    ),
    corner: (
      <>
        <path d="M66 68Q68 48 58 33" fill="none" stroke={INK} strokeWidth="4.2" /><path d="M66 68Q68 48 58 33" fill="none" stroke="#66b953" strokeWidth="1.7" />
        <path d="M32 39Q34 19 56 18Q78 18 84 38Q76 33 69 38Q63 32 56 38Q49 33 44 39Q38 34 32 39Z" fill="#7ccc58" stroke={INK} strokeWidth="1.7" />
        <path d="M56 19Q49 26 45 36M57 19Q57 28 56.5 35M59 19Q66 26 69 35" fill="none" stroke="#4d9a3f" strokeWidth="1.3" />
      </>
    ),
    drift: (
      <g fill="none" strokeWidth="2.2">
        <path d="M27 19L25 25M20 31L18 37M31 42L29 48M43 45L41 51M22 52L20 58" stroke="#6fa0cf" />
      </g>
    ),
    motion: 'glow',
    ripples: <g strokeWidth="1.5"><ellipse cx="28" cy="59.5" rx="8" ry="2.2" /><ellipse cx="98" cy="59.5" rx="13" ry="3.2" /><path d="M94 59.5h8" /></g>,
  },
  blossom: {
    onPad: <><Petal x={14} y={47} turn={20} /><Petal x={22} y={52} turn={-30} /><Flower x={136} y={46.5} size={0.66} /></>,
    corner: (
      <>
        <path d="M90 17Q68 18 56 25Q46 30 34 27M64 21Q62 32 50 38" fill="none" stroke="#5d2e26" strokeWidth="5.2" />
        <path d="M90 17Q68 18 56 25Q46 30 34 27M64 21Q62 32 50 38" fill="none" stroke="#b27053" strokeWidth="2.4" />
        <Flower x={33} y={27} size={0.95} /><Flower x={57} y={23} /><Flower x={49} y={39} size={0.85} /><Flower x={75} y={20} size={0.9} />
      </>
    ),
    drift: <><Petal x={20} y={46} turn={15} /><Petal x={38} y={56} turn={-25} /><Petal x={66} y={44} turn={40} /><Petal x={70} y={58} turn={-5} /></>,
    motion: 'hover',
  },
  snow: {
    onPad: (
      <g fill="#fff" stroke="#6f9db5" strokeWidth="1.2">
        <path d="M2.5 46Q1 40 8 39Q11 34 17 36Q22 39 18 43Q15 46 11 46Q8 51 2.5 46Z" />
        <path d="M143.5 46Q145 40 138 39Q135 35 130 37Q126 40 130 43Q133 46 136 46Q139 50 143.5 46Z" />
        <path d="M20 54Q24 51 29 54Q33 55 31 57.5Q25 58 20 56Z" />
      </g>
    ),
    corner: (
      <g stroke="#3f6f8c" strokeWidth="1.5" transform="translate(-4 0)">
        <path d="M30 55L42 49H74L84 54V59L73 64H43L30 60Z" fill="#a9d6ee" />
        <path d="M30 55L42 49H74L84 54L73 59H43Z" fill="#fff" />
        <circle cx="58" cy="45" r="9" fill="#fff" /><circle cx="58" cy="30" r="6.8" fill="#fff" />
        <path d="M50 42L42 37M43.5 41L42 37L39.5 37M66 42L74 38M72.5 42L74 38L76.5 38.5" fill="none" stroke="#7a4d30" strokeWidth="1.7" />
        <path d="M52 35.5Q58 39 64 35.5L64.5 38.5Q58 42 51.5 38.5ZM53 38.5L51 45L55 45.5L56 40Z" fill="#ff6f61" stroke="#9e3a34" strokeWidth="1.1" />
        <path d="M57.5 30.5L50.5 32L57.5 32.7Z" fill="#ff9d3f" stroke="#b8621a" strokeWidth=".9" />
        <g fill="#24394a" stroke="none"><circle cx="55" cy="28" r="1.1" /><circle cx="60.5" cy="28" r="1.1" /><circle cx="59" cy="45" r="1" /><circle cx="59" cy="49" r="1" /></g>
      </g>
    ),
    drift: <><Flake x={19} y={23} /><Flake x={32} y={35} size={0.75} /><Flake x={19} y={46} size={0.8} /><Flake x={74} y={24} size={0.75} /></>,
    motion: 'hover',
  },
  autumn: {
    onPad: <><Leaf x={136} y={46.5} turn={35} size={0.62} fill="#f2673f" /><Leaf x={16} y={49} turn={-50} size={0.6} fill="#ffb13d" /></>,
    corner: (
      <g stroke="#5a2f16" strokeWidth="1.6">
        <path d="M34 68Q44 56 64 55Q82 55 90 61V68Z" fill="#c9974a" />
        <path d="M54 57Q56 48 54 41H64Q62 48 65 57Q59 59 54 57Z" fill="#fff3da" />
        <path d="M43 42Q44 25 59 25Q74 25 75 42Q59 47 43 42Z" fill="#f2583e" />
        <g fill="#fff3da" stroke="none"><ellipse cx="52" cy="35" rx="2.6" ry="2.2" /><ellipse cx="62" cy="31" rx="3" ry="2.3" /><ellipse cx="68" cy="38.5" rx="2.2" ry="1.7" /></g>
        <path d="M73 58Q74 54 73 51H79Q78 54 79 58Z" fill="#fff3da" /><path d="M68 52Q69 43 76 43Q83 43 84 52Q76 54 68 52Z" fill="#ffa03d" />
      </g>
    ),
    drift: <><Leaf x={27} y={27} turn={-20} size={0.8} fill="#f2673f" /><Leaf x={25} y={53} turn={60} size={0.75} fill="#ffb13d" /></>,
    motion: 'hover',
  },
  lavender: {
    onPad: <Snail x={18} y={49.5} />,
    corner: (
      <g fill="none">
        <path d="M58 68Q58 50 50 38M66 68Q67 46 65 32M73 68Q74 52 81 41" stroke="#3b6b3c" strokeWidth="2.2" />
        <path d="M56 50L49.5 34M66.5 46L65 24M76 52L82 36" stroke="#4a2c80" strokeWidth="8.4" strokeDasharray="0 5.5" />
        <path d="M56 50L49.5 34M66.5 46L65 24M76 52L82 36" stroke="#a97bf0" strokeWidth="5.6" strokeDasharray="0 5.5" />
      </g>
    ),
    drift: (
      <Place x={25} y={32} turn={14}>
        <path d="M0 0Q-3-11-10-9Q-14-3 0 0ZM0 0Q3-11 10-9Q14-3 0 0Z" fill="#ffd95e" stroke="#4a2c80" strokeWidth="1.3" />
        <path d="M0 0Q-10 0-8 6Q-3 9 0 0ZM0 0Q10 0 8 6Q3 9 0 0Z" fill="#ffb84d" stroke="#4a2c80" strokeWidth="1.3" />
        <path d="M0-3V5" stroke="#4a2c80" strokeWidth="2.2" /><path d="M0-3L-2.5-7M0-3L2.5-7" stroke="#4a2c80" strokeWidth="1" />
      </Place>
    ),
    motion: 'hover',
  },
};

const line = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function PondBackdrop({ scene }: { scene: PondScene }) {
  const { corner, drift, motion, ripples } = scenery[scene];
  return (
    <>
      <svg className={styles.shore} viewBox="0 0 360 64" preserveAspectRatio="none">
        <path className={styles.bank} d="M0 12C28 3 62 4 98 8S168 15 206 9S292 1 360 10V64H0Z" />
        <path className={styles.surface} d="M0 16C28 7 62 8 98 12S168 19 206 13S292 5 360 14V64H0Z" />
        <path className={styles.deep} d="M0 50C34 43 70 45 108 50S186 56 232 49S318 43 360 50V64H0Z" />
      </svg>
      <svg className={styles.ripples} viewBox="0 0 220 64" fill="none" {...line}>
        {ripples ?? <path d="M22 60h11M84 60h20m7 0h4" />}
      </svg>
      <svg className={styles.corner} viewBox="0 0 84 66" {...line}>{corner}</svg>
      <svg className={cn(styles.corner, styles[motion])} viewBox="0 0 84 66" fill="none" {...line}>{drift}</svg>
    </>
  );
}

export function PadDetails({ scene }: { scene: PondScene }) {
  return <svg className={styles.details} viewBox="0 0 146 66" {...line}>{scenery[scene].onPad}</svg>;
}
