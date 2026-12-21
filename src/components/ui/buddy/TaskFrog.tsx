import { useId } from 'react';
import type { FrogLook } from './taskArt';

// Lit face and shaded edge, with the same visual weight as the emoji beside it.
const palette: Record<FrogLook, [string, string]> = {
  fly: ['#bbef6f', '#4fa737'],
  shades: ['#98ef87', '#29975d'],
  sprout: ['#9eefb3', '#31a976'],
  wizard: ['#d6bdff', '#9563d9'],
  bubble: ['#ffb3d2', '#eb608e'],
  party: ['#ffe978', '#f6a52e'],
  detective: ['#ffcf80', '#e18842'],
  toast: ['#a6eefb', '#369ec3'],
};

function Eyes({ look }: { look: FrogLook }) {
  if (look === 'shades') return (
    <g fill="#333654" strokeWidth="2">
      <path d="M8 25h20v5q0 8-10 8T8 30Zm28 0h20v5q0 8-10 8t-10-8ZM28 28q4-3 8 0" />
      <path d="m12 32 4-4m1 6 6-6m17 4 4-4m1 6 6-6" stroke="#a9ebfc" />
    </g>
  );
  if (look === 'sprout') return <path d="M12 30q5 7 10 0m20 0q5 7 10 0" />;
  if (look === 'party') return <path d="m14 26 7 5-7 4m36-9-7 5 7 4" />;
  if (look === 'detective') return (
    <g>
      <g fill="#effdff" strokeWidth="2.25">
        <circle cx="17" cy="30" r="10" /><circle cx="47" cy="30" r="10" />
        <path d="M27 30q5-4 10 0" />
      </g>
      <path d="M17 29v3m30-3v3" strokeWidth="5" />
      <path d="m9 19 11-3m24 0 11 3" strokeWidth="4" />
    </g>
  );
  return (
    <g stroke="none" fill="#342636">
      {[17, 47].map((x, i) => (
        <g key={x} transform={look === 'fly' ? 'translate(2 -3)' : undefined}>
          {look === 'wizard' && i === 1
            ? <path d="M42 31q5-7 10 0" fill="none" stroke="#342636" strokeWidth="3.5" />
            : <><ellipse cx={x} cy="30" rx="4.4" ry="5.1" /><circle cx={x - 1.3} cy="28" r="1.5" fill="white" /></>}
        </g>
      ))}
    </g>
  );
}

function Accessory({ look }: { look: FrogLook }) {
  switch (look) {
    case 'fly':
      return (
        <g>
          <path d="M27 37c2 3 6 3 10 0 0 15-10 16-10 0Z" fill="#ff7b90" stroke="#b23d56" strokeWidth="1.8" />
          <path d="M31 40v3" stroke="#ca425e" strokeWidth="2" />
          <path d="M33 12q-2-9 6-9M25 9l-4-2" strokeWidth="2" strokeDasharray="2 5" />
          <g transform="translate(48 8) rotate(18)" strokeWidth="2">
            <path d="M-2 3Q-13-2-8-6q5-3 8 6 4-10 9-6 4 6-8 9" fill="#c4f3ff" />
            <ellipse cy="3" rx="6" ry="4" fill="#414652" />
          </g>
        </g>
      );
    case 'shades':
      return (
        <path d="M48 1q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM16 5q1 5 5 6-4 1-5 6-1-5-5-6 4-1 5-6Z"
          fill="#ffdf52" stroke="#ac650c" strokeWidth="1.8" />
      );
    case 'sprout':
      return (
        <g strokeWidth="2.5">
          <path d="M32 21v-8M32 15Q20 18 17 6q13-3 15 9ZM32 13q1-12 16-11-1 12-16 11Z" fill="#8ce14e" />
          <path d="M51 12h8l-8 7h8" stroke="#486997" strokeWidth="2.6" />
          <ellipse cx="32" cy="38" rx="3.2" ry="2.6" fill="#593442" />
        </g>
      );
    case 'wizard':
      return (
        <g transform="rotate(-9 30 20)" stroke="#433a9b" strokeWidth="1.8">
          <path d="M20 21 29 5q1-3 5-3l10 4-8 2 7 13Z" fill="#6261d9" />
          <path d="M16 20q16-4 31 0l-1 5q-15-3-30 0Z" fill="#9998ff" />
          <path d="m31 8 1 3 4 1-3 2v3l-2-2-3 2 1-3-3-2 4-1Z" fill="#ffe264" stroke="none" />
        </g>
      );
    case 'bubble':
      return (
        <g strokeWidth="2">
          <circle cx="38" cy="44" r="13" fill="#ff8bc7" stroke="#d9488a" />
          <path d="M28 42q1-6 8-7" stroke="#ffeff9" strokeWidth="3.5" />
          <circle cx="43" cy="51" r="2" fill="#f2559d" stroke="none" />
        </g>
      );
    case 'party':
      return (
        <g stroke="#aa5835" strokeWidth="1.8">
          <path d="M21 21 35 3l7 20Z" fill="#ff7c74" />
          <path d="M28 15l9-2m-13 7 15-3" stroke="#fff08f" strokeWidth="3" />
          <circle cx="35" cy="5" r="3.5" fill="#ffdf48" />
          <path d="m5 9 3 3m45-6-1 4M17 6l1 2" stroke="#ef516b" strokeWidth="3.5" />
          <path d="M27 36q5 2 10 0-4 13-10 0Z" fill="#fb8189" />
        </g>
      );
    case 'detective':
      return <path d="M32 39c-7-6-9 6-14 2 0 7 10 8 14 3 4 5 14 4 14-3-5 4-7-8-14-2Z" fill="#4b2e2c" strokeWidth="2" />;
    case 'toast':
      return (
        <g transform="rotate(7 32 48)" stroke="#bc6a29" strokeWidth="1.8">
          <path d="M20 58V47q-9-10 5-11h14q14 1 5 11v11Z" fill="#ed9845" />
          <path d="M24 55V45q-7-6 3-6h10q10 0 3 6v10Z" stroke="none" fill="#ffebae" />
          <path d="m29 44 7-1 1 6-7 1Z" stroke="#e7a025" fill="#ffdb38" strokeWidth="1.5" />
        </g>
      );
  }
}

export function TaskFrog({ look }: { look: FrogLook }) {
  const id = useId();
  const [light, shade] = palette[look];
  const skin = `url(#${id})`;
  return (
    <svg aria-hidden viewBox="0 0 64 64" className="size-[1.1em]" fill="none" stroke="#413341" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <radialGradient id={id} cx="40%" cy="25%" r="80%">
          <stop stopColor={light} />
          <stop offset=".42" stopColor={light} />
          <stop offset="1" stopColor={shade} />
        </radialGradient>
      </defs>
      <path d="M7 52Q5 43 8 36C1 23 15 11 26 21q6-1 12 0c11-10 25 2 18 15q4 8 1 16Q32 60 7 52Z" fill={skin} stroke={shade} strokeWidth="1.3" />
      <path d="M13 53Q16 40 32 40t19 13Q32 58 13 53Z" fill="#fffce6" stroke="none" />
      <path d="M11 24q2-3 6-3m25 2q2-2 5-2" stroke="white" strokeOpacity=".55" strokeWidth="2.5" />
      <path d="M12 37h3m34 0h3" stroke="#ff938f" strokeWidth="3.6" />
      <Eyes look={look} />
      {(look === 'shades' || look === 'wizard') && <path d="M26 36q5 5 12-1" />}
      <Accessory look={look} />
      <path d="M4 55c-4-13 12-15 14-4 1 7-3 7-6 5-3 3-7 2-8-1Zm56 0c4-13-12-15-14-4-1 7 3 7 6 5 3 3 7 2 8-1Z" fill={skin} stroke={shade} strokeWidth="1.3" />
    </svg>
  );
}
