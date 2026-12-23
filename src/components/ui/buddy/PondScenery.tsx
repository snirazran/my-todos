import type { ReactNode } from 'react';
import type { PondScene } from '@/lib/buddy/scenes';
import styles from './BuddyPond.module.css';

const INK = '#203b26';

function Place({ x, y, turn = 0, size = 1, children }: { x: number; y: number; turn?: number; size?: number; children: ReactNode }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>{children}</g>;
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
      <path d="M-8 3Q-4 0 1 1Q3-3.5 6-3.5Q9.5-3 8.5 .5Q7 4 2 4H-7Q-9 4-8 3Z" fill="#ffd9a0" stroke={INK} strokeWidth="1.3" />
      <circle cx="-1.5" cy="-3" r="5.2" fill="#ff9f6e" stroke={INK} strokeWidth="1.3" />
      <path d="M-1.5-3Q0-4.5-1.5-5.3Q-4.3-5-3.8-2.3Q-2.5 .2 .5-1" fill="none" stroke="#a84f2b" strokeWidth="1.2" />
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

type Scenery = { onPad: ReactNode; ripples?: ReactNode };

const scenery: Record<PondScene, Scenery> = {
  day: {
    onPad: <><Dew x={14} y={47} /><Dew x={21} y={51.5} size={0.7} /><Dew x={134} y={46} size={0.9} /></>,
  },
  sunset: {
    onPad: <Ladybug x={17} y={49} />,
  },
  night: {
    onPad: <><Firefly x={135} y={43} /><Firefly x={13} y={47} size={0.7} /></>,
  },
  rain: {
    onPad: (
      <g stroke="#fff" strokeWidth="1.7">
        <path d="M13 47V44M9 48L7 45.5M17 48L19 45.5M134 45V42M130 46L128 43.5M138 46L140 43.5" />
      </g>
    ),
    ripples: <g strokeWidth="1.5"><ellipse cx="28" cy="59.5" rx="8" ry="2.2" /><ellipse cx="98" cy="59.5" rx="13" ry="3.2" /><path d="M94 59.5h8" /></g>,
  },
  blossom: {
    onPad: <><Petal x={14} y={47} turn={20} /><Petal x={22} y={52} turn={-30} /><Flower x={136} y={46.5} size={0.66} /></>,
  },
  snow: {
    onPad: (
      <g fill="#fff" stroke="#6f9db5" strokeWidth="1.2">
        <path d="M2.5 46Q1 40 8 39Q11 34 17 36Q22 39 18 43Q15 46 11 46Q8 51 2.5 46Z" />
        <path d="M143.5 46Q145 40 138 39Q135 35 130 37Q126 40 130 43Q133 46 136 46Q139 50 143.5 46Z" />
        <path d="M20 54Q24 51 29 54Q33 55 31 57.5Q25 58 20 56Z" />
      </g>
    ),
  },
  autumn: {
    onPad: <><Leaf x={136} y={46.5} turn={35} size={0.62} fill="#f2673f" /><Leaf x={16} y={49} turn={-50} size={0.6} fill="#ffb13d" /></>,
  },
  lavender: {
    onPad: <Snail x={18} y={49.5} />,
  },
};

const line = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function PondBackdrop({ scene }: { scene: PondScene }) {
  return (
    <>
      <svg className={styles.shore} viewBox="0 0 360 64" preserveAspectRatio="none">
        <path className={styles.bank} d="M0 12C28 3 62 4 98 8S168 15 206 9S292 1 360 10V64H0Z" />
        <path className={styles.surface} d="M0 16C28 7 62 8 98 12S168 19 206 13S292 5 360 14V64H0Z" />
        <path className={styles.deep} d="M0 50C34 43 70 45 108 50S186 56 232 49S318 43 360 50V64H0Z" />
      </svg>
      <svg className={styles.ripples} viewBox="0 0 220 64" fill="none" {...line}>
        {scenery[scene].ripples ?? <path d="M22 60h11M84 60h20m7 0h4" />}
      </svg>
    </>
  );
}

export function PadDetails({ scene }: { scene: PondScene }) {
  return <svg className={styles.details} viewBox="0 0 146 66" {...line}>{scenery[scene].onPad}</svg>;
}
