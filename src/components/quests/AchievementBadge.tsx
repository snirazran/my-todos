import { useId } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { MilestoneMetric } from '@/lib/quests/milestones';

const EMBLEM = {
  tasks_done: 'planner',
  outfits_owned: 'wardrobe',
  trades_made: 'shuffle',
  focus_minutes: 'clock',
} as const;

// Light enamel, cut edge and shaded rim.
const GRADES = [
  ['Bronze', '#ffe5bb', '#e99852', '#934320'],
  ['Silver', '#f2f8ff', '#b6cbdc', '#516c8a'],
  ['Gold', '#fff5bf', '#ffca40', '#ae640d'],
  ['Jade', '#cefbe4', '#58d7a0', '#116d58'],
  ['Sapphire', '#d9efff', '#62b4ff', '#2557ac'],
  ['Rose', '#ffe2ee', '#ff92b9', '#ad376a'],
  ['Amethyst', '#eee4ff', '#b599fc', '#6c40ae'],
  ['Amber', '#fff2d1', '#ff9948', '#b54116'],
  ['Turquoise', '#d7fffb', '#40d4db', '#087885'],
  ['Ruby', '#ffe4de', '#fb6869', '#a22c45'],
  ['Emerald', '#eaffc7', '#83d349', '#28723f'],
  ['Diamond', '#ffffff', '#92e0ff', '#4670b5'],
] as const;

const SHIELD = 'M50 6 Q57 6 85 18 Q90 20 89 27 L85 54 Q82 76 54 89 Q50 91 46 89 Q18 76 15 54 L11 27 Q10 20 15 18 Q43 6 50 6Z';
const STAR = 'M0-10Q1.6-9.6 3-4.2 8.6-4 9.8-2.8 9.4-1.3 5 2.2 6.8 7.6 6 9 4.3 9.1 0 6-4.3 9.1-6 9-6.8 7.6-5 2.2-9.4-1.3-9.8-2.8-8.6-4-3-4.2-1.6-9.6 0-10Z';
const STARS_PER_GRADE = 3;
const HIGH = [
  { name: 'Diamond', light: '#ffffff', face: ['#d9f5ff', '#92e0ff', '#4670b5'], rim: '#4670b5' },
  { name: 'Sun', light: '#fff6cf', face: ['#fff0a0', '#ffb52f', '#e8701c'], rim: '#b04a12' },
  { name: 'Moon', light: '#f3f2ff', face: ['#eef0ff', '#aab2f8', '#5d64c4'], rim: '#434a99' },
  { name: 'Aurora', light: '#eafff7', face: ['#a8ffd9', '#5ed3d8', '#8a5ce6'], rim: '#4b3a9c' },
  { name: 'Galaxy', light: '#3d3285', face: ['#ffa6e4', '#9a62f5', '#4229a8'], rim: '#281a63' },
  { name: 'Legend', light: '#fffdf2', face: ['#ff9fb6', '#ffd75e', '#68d6a5'], rim: '#a5620d' },
];

const FIT: Record<number, string> = {
  1: 'translateY(2%) scale(.9)',
  2: 'translateY(4%) scale(.9)',
  4: 'translateY(4%) scale(.86)',
  5: 'translateY(9%) scale(.82)',
};

export function badgeGrade(level: number) {
  const index = Math.max(0, level - 1);
  if (index < GRADES.length) {
    const [name, light, face, rim] = GRADES[index];
    return { name, light, face, rim, tier: -1, stars: 0 };
  }
  const past = index - GRADES.length;
  const tier = Math.min(HIGH.length - 1, Math.floor(past / STARS_PER_GRADE));
  const { name, light, face, rim } = HIGH[tier];
  return { name, light, face: face[1], rim, tier, stars: tier === HIGH.length - 1 ? 0 : (past % STARS_PER_GRADE) + 1 };
}

function Behind({ tier }: { tier: number }) {
  if (tier === 1) return (
    <g fill="#ffc53a" stroke="#b04a12" strokeWidth="2.4" strokeLinejoin="round">
      {Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5} 50 47)`} d={i % 2 ? 'M43 6L50-6 57 6Z' : 'M42 6L50-12 58 6Z'} />)}
      <circle cx="50" cy="47" r="43" />
    </g>
  );
  if (tier === 2) return (
    <g strokeLinejoin="round" stroke="#434a99" strokeWidth="2.6">
      <path fill="#ffe89a" d="M7 2Q-16 46 12 80Q50 114 88 80Q116 46 93 2Q92 34 74 60Q50 80 26 60Q8 34 7 2Z" />
      {[[-6, 8, 0.6], [106, 8, 0.6]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d={STAR} fill="#fff6cf" strokeWidth="5" />)}
    </g>
  );
  if (tier === 3) return (
    <g strokeLinejoin="round" strokeLinecap="round" stroke="#4b3a9c" strokeWidth="2.4">
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path fill="#b58cff" d="M24 70Q-4 62-6 34Q-2 38 2 36Q-6 18 4 0Q10 26 26 34Z" />
          <path fill="#6fe3d2" d="M26 74Q6 66 2 44Q6 47 10 45Q5 28 13 14Q18 34 30 42Z" />
          <path fill="#c6ffe6" d="M28 74Q14 68 11 52Q15 54 18 52Q15 40 20 30Q24 44 32 50Z" />
        </g>
      ))}
    </g>
  );
  if (tier === 4) return (
    <g fill="none" stroke="#281a63" strokeLinecap="round">
      <g transform="rotate(-18 50 48)"><ellipse cx="50" cy="48" rx="62" ry="19" strokeWidth="9" /><ellipse cx="50" cy="48" rx="62" ry="19" strokeWidth="4.6" stroke="#ffcf5c" /></g>
    </g>
  );
  return (
    <g strokeLinejoin="round" stroke={tier === 5 ? '#a5620d' : '#aa6816'} strokeWidth="2.4" fill="#ffdf7c">
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
          {tier === 5
            ? <><path d="M22 60Q-10 58-18 30Q-12 34-8 32Q-20 16-16-2Q-10 4-6 4Q-10-6-4-14Q4 14 26 26Z" /><path fill="#fff3bd" d="M22 62Q2 58-3 40Q2 42 6 39Q-1 26 2 14Q10 28 26 38Z" /></>
            : <path d="M19 42 2 32q1 11 8 16l-6-1q3 11 17 13" />}
        </g>
      ))}
    </g>
  );
}

export function AchievementBadge({ metric, level, className, fit = false }: { metric: MilestoneMetric; level: number; className: string; fit?: boolean }) {
  const id = useId().replace(/:/g, '');
  const { light, face: enamel, rim, tier, stars } = badgeGrade(level);
  const face = tier >= 0 ? HIGH[tier].face : [light, enamel, rim];
  const top = stars === 1 ? [[50, 5, 1.15, 0]] : stars === 2 ? [[37, 8, 1, -9], [63, 8, 1, 9]] : stars === 3 ? [[27, 12, 0.95, -14], [73, 12, 0.95, 14], [50, 4, 1.15, 0]] : [];
  return (
    <span aria-hidden className={`relative block shrink-0 drop-shadow-[0_3px_1px_rgba(29,47,33,0.13)] ${className}`}>
      <span className="absolute inset-0" style={fit ? { transform: FIT[tier] } : undefined}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full overflow-visible">
          <defs><linearGradient id={id} x1={tier === 5 ? '0' : '0.2'} x2={tier === 5 ? '1' : '0.4'} y2="1"><stop stopColor={face[0]} /><stop offset=".48" stopColor={face[1]} /><stop offset="1" stopColor={face[2]} /></linearGradient></defs>
          {(tier >= 0 || level >= 4) && <Behind tier={tier} />}
          {[false, true].map((flip) => <path key={String(flip)} transform={flip ? 'translate(100 0) scale(-1 1)' : undefined} d="M26 60 4 85l15-1 3 12 22-24" fill={face[1]} stroke={rim} strokeWidth="3" strokeLinejoin="round" />)}
          <path d={SHIELD} transform="translate(0 3)" fill={rim} stroke={rim} strokeWidth="4" />
          <path d={SHIELD} fill={`url(#${id})`} stroke={rim} strokeWidth="3" />
          <path d={SHIELD} transform="translate(7 6) scale(.86)" fill={light} stroke={rim} strokeWidth="2" />
          {tier === 4 && <g fill="#fff">{[[24, 30, 1.6], [77, 29, 1.2], [30, 58, 1.2], [73, 56, 1.8], [21, 44, 1], [80, 43, 1]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>}
          {tier === 4 && <g transform="rotate(-18 50 48)" fill="none" strokeLinecap="round"><path d="M-12 48A62 19 0 0 0 8 62M112 48A62 19 0 0 1 92 62" stroke="#281a63" strokeWidth="9" /><path d="M-12 48A62 19 0 0 0 8 62M112 48A62 19 0 0 1 92 62" stroke="#ffcf5c" strokeWidth="4.6" /></g>}
          <path d="M21 25 49 15 79 25" fill="none" stroke="white" strokeOpacity={tier === 4 ? 0.35 : 0.8} strokeWidth="3" strokeLinecap="round" />
          {tier < 0 && level >= 8 && <path d="m36 4 8 5 6-8 6 8 8-5-3 11H39Z" fill="#ffdc58" stroke="#a76313" strokeWidth="2" strokeLinejoin="round" />}
          {tier === 5 && <g stroke="#a5620d" strokeWidth="2.2" strokeLinejoin="round"><path d="M28-6 40 3 50-14 60 3 72-6 68 14Q50 19 32 14Z" fill="#ffd13f" /><circle cx="50" cy="8" r="3.4" fill="#ff7c93" /><circle cx="28" cy="-7" r="2.6" fill="#8fe6ff" /><circle cx="50" cy="-15" r="3" fill="#ff7c93" /><circle cx="72" cy="-7" r="2.6" fill="#8fe6ff" /></g>}
          <rect x="28" y="67" width="44" height="26" rx="11" fill={rim} stroke={tier === 4 ? '#d9c8ff' : light} strokeWidth="2" />
          <text x="50" y="86" fontSize={level >= 100 ? 13 : 17} fontWeight="900" fill="white" textAnchor="middle">{level}</text>
          {top.map(([x, y, s, r]) => <path key={x} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} d={STAR} fill="#ffd544" stroke="#9c5a10" strokeWidth={2 / s} strokeLinejoin="round" />)}
        </svg>
        <Icon name={EMBLEM[metric]} className="absolute left-[26%] top-[19%] size-[48%]" />
      </span>
    </span>
  );
}
