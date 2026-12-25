import type { CompanionProp as PropName } from '@/lib/companion/flight';

const INK = '#0b0b0b';

export function PropArt({ name }: { name: PropName }) {
  if (name === 'plane') {
    return (
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <path d="M296 176L74 214L96 258Z" fill="#bcd9ee" />
        <path d="M296 176L-46 158L30 206Z" fill="#fff" />
        <path d="M296 176L30 206L74 214Z" fill="#e4f1fa" />
      </g>
    );
  }
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M173 84Q172 30 146-22" stroke="#6d8f3c" strokeWidth="7" />
      <g transform="translate(146 -22) rotate(-10)">
        <path d="M-92-40Q-104-62-84-74Q-86-98-60-98Q-48-122-24-110Q0-130 24-110Q48-122 60-98Q86-98 84-74Q104-62 92-40Q74-24 58-36Q42-20 24-34Q0-20-24-34Q-42-20-58-36Q-74-24-92-40Z" fill="#fffdf3" stroke={INK} strokeWidth="6" />
        <path d="M0 0L-66-56M0 0L-36-72M0 0V-80M0 0L36-72M0 0L66-56" stroke="#cbbf8e" strokeWidth="4.5" />
        <ellipse rx="8" ry="11" fill="#9a6b35" stroke={INK} strokeWidth="5" />
      </g>
    </g>
  );
}

export function CompanionProp({ name, flip }: { name: PropName; flip: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 200 200" fill="none" width="100%" height="100%"
      style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <g transform={flip ? 'translate(200 0) scale(-1 1)' : undefined}><PropArt name={name} /></g>
    </svg>
  );
}
