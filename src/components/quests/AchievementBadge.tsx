import { useId } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { MilestoneMetric } from '@/lib/quests/milestones';

const EMBLEM = {
  tasks_done: 'planner',
  outfits_owned: 'wardrobe',
  trades_made: 'shuffle',
  focus_minutes: 'clock',
} as const;

// Light enamel, cut edge and shaded rim. Repeating tracks continue after Diamond.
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

export function badgeGrade(level: number) {
  const index = Math.max(0, level - 1);
  const [name, light, face, rim] = GRADES[index % GRADES.length];
  const cycle = Math.floor(index / GRADES.length);
  return { name: cycle ? `${name} ${cycle + 1}` : name, light, face, rim };
}

export function AchievementBadge({ metric, level, className }: {
  metric: MilestoneMetric;
  level: number;
  className: string;
}) {
  const id = useId().replace(/:/g, '');
  const { light, face, rim } = badgeGrade(level);
  const shield = 'M50 6 Q57 6 85 18 Q90 20 89 27 L85 54 Q82 76 54 89 Q50 91 46 89 Q18 76 15 54 L11 27 Q10 20 15 18 Q43 6 50 6Z';
  return (
    <span aria-hidden className={`relative block shrink-0 drop-shadow-[0_3px_1px_rgba(29,47,33,0.13)] ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={light} />
            <stop offset=".46" stopColor={face} />
            <stop offset="1" stopColor={rim} />
          </linearGradient>
        </defs>
        {[false, true].map((flip) => (
          <g key={String(flip)} transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
            <path d="M26 60 4 85l15-1 3 12 22-24" fill={face} stroke={rim} strokeWidth="3" strokeLinejoin="round" />
            {level >= 4 && (
              <path d="M19 42 2 32q1 11 8 16l-6-1q3 11 17 13" fill="#ffdf7c" stroke="#aa6816" strokeWidth="2.4" strokeLinejoin="round" />
            )}
          </g>
        ))}
        <path d={shield} transform="translate(0 3)" fill={rim} stroke={rim} strokeWidth="4" />
        <path d={shield} fill={`url(#${id})`} stroke={rim} strokeWidth="3" />
        <path d={shield} transform="translate(7 6) scale(.86)" fill={light} stroke={rim} strokeWidth="2" />
        <path d="M21 25 49 15 79 25" fill="none" stroke="white" strokeOpacity=".8" strokeWidth="3" strokeLinecap="round" />
        {level >= 8 && (
          <path d="m36 4 8 5 6-8 6 8 8-5-3 11H39Z" fill="#ffdc58" stroke="#a76313" strokeWidth="2" strokeLinejoin="round" />
        )}
        <rect x="28" y="67" width="44" height="26" rx="11" fill={rim} stroke={light} strokeWidth="2" />
        <text x="50" y="86" fontSize={level >= 100 ? 13 : 17} fontWeight="900" fill="white" textAnchor="middle">{level}</text>
      </svg>
      <Icon name={EMBLEM[metric]} className="absolute left-[26%] top-[19%] size-[48%]" />
    </span>
  );
}
