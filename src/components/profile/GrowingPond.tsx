import type { CSSProperties, ReactNode } from 'react';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { Icon } from '@/components/ui/Icon';
import { StreakFlame } from '@/components/ui/TaskAdornments';
import { LILY_LADDER_ART } from '@/components/leap/LeapRail';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { dateLabel } from '@/lib/insights/patterns';
import type { PondCell, ProfileStory } from '@/lib/profile/profile';
import { cn } from '@/lib/utils';
import { ProfileCard } from './ProfileCard';
import styles from './Profile.module.css';
import { useSeen } from './useSeen';

const CELL = 20;
const TOP = 24;
const SIDE = 14;
const PAD_RADIUS = [0, 5.6, 7.4, 9.2];
const PAD_FILL = ['', '#8ecb55', '#a3d95a', '#bdea6b'];
const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

function drift(cell: PondCell, salt: number) {
  const seed = Math.sin((cell.week * 7 + cell.day + 1) * 12.9898 * salt) * 43758.5453;
  return seed - Math.floor(seed) - 0.5;
}

function position(cell: PondCell) {
  return {
    x: SIDE + (cell.week + 0.5) * CELL + drift(cell, 1) * 3.4,
    y: TOP + (cell.day + 0.5) * CELL + drift(cell, 2) * 3.4,
  };
}

function Pad({ cell }: { cell: PondCell }) {
  const { x, y } = position(cell);
  if (!cell.size) return <circle cx={x} cy={y} r="2.1" fill="none" stroke="#d6f5e4" strokeWidth="1.1" opacity=".42" />;
  const r = PAD_RADIUS[cell.size];
  return (
    <g transform={`translate(${x} ${y}) rotate(${Math.round(drift(cell, 3) * 300)})`}>
      <circle r={r + 1.8} fill="#0b4a48" opacity=".22" />
      <g className={styles.pad} style={{ '--delay': `${cell.week * 34 + cell.day * 12}ms` } as CSSProperties}>
        <path d={`M0 0L${r * 0.94} ${-r * 0.34}A${r} ${r} 0 1 0 ${r * 0.94} ${r * 0.34}Z`}
          fill={PAD_FILL[cell.size]} stroke="#2c5a2b" strokeWidth="1.1" strokeLinejoin="round" />
        {cell.bloom && (
          <g stroke="#9c3f62" strokeWidth=".8">
            {[0, 60, 120, 180, 240, 300].map((turn) => (
              <ellipse key={turn} cy="-3.9" rx="2.5" ry="3.8" fill="#ff9dbd" transform={`rotate(${turn})`} />
            ))}
            <circle r="2.3" fill="#ffcf4d" stroke="none" />
          </g>
        )}
      </g>
    </g>
  );
}

function PondMap({ story }: { story: ProfileStory }) {
  const { ref, seen } = useSeen<HTMLDivElement>();
  const { indices } = useWardrobeIndices(true);
  const { pond, today } = story;
  const width = SIDE * 2 + pond.weeks * CELL;
  const height = TOP + 7 * CELL + 10;
  const now = pond.cells.find((cell) => cell.date === today);
  const here = now && position(now);
  return (
    <div ref={ref} data-seen={seen} role="img" className={styles.pond}
      aria-label={`${pond.cells.filter((cell) => cell.size).length} lily pads for the days you got something done lately`}>
      <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="relative block w-full">
        {pond.months.map(({ week, label }) => (
          <text key={week} x={SIDE + week * CELL + 3} y="16" fill="#f2ffe9" fontSize="11" fontWeight="800">{label}</text>
        ))}
        {pond.cells.map((cell) => <Pad key={cell.date} cell={cell} />)}
      </svg>
      {here && (
        <span aria-hidden className={styles.here} style={{ left: `${(here.x / width) * 100}%`, top: `${(here.y / height) * 100}%` }}>
          <FrogSnapshot indices={indices} width="100%" height="100%" visualOffsetY={0} oversample={2} />
        </span>
      )}
    </div>
  );
}

function Record({ art, value, label }: { art: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-primary/[0.08]">{art}</span>
      <div className="flex min-w-0 flex-col-reverse">
        <dt className="text-xs font-semibold leading-tight text-muted-foreground">{label}</dt>
        <dd className="text-[15px] font-black leading-tight tracking-tight [overflow-wrap:anywhere]">{value}</dd>
      </div>
    </div>
  );
}

const days = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'day' : 'days'}`;

export function GrowingPond({ story, longestStreak }: { story: ProfileStory; longestStreak?: number }) {
  const { pond, topTag, bestLeague } = story;
  const records = [
    longestStreak && longestStreak > 1 && {
      art: <StreakFlame className="scale-150 text-orange-500" />, value: days(longestStreak), label: 'Longest streak',
    },
    pond.bestDay && {
      art: <Icon name="planner" className="size-7" />, value: `${pond.bestDay.tasks} tasks`, label: `Best day, ${dateLabel(pond.bestDay.date)}`,
    },
    pond.bestWeekday !== null && {
      art: <Icon name="date" className="size-7" />, value: WEEKDAYS[pond.bestWeekday], label: 'Strongest day',
    },
    topTag && {
      art: <span className="size-5 rounded-full" style={{ background: topTag.color }} />,
      value: <bdi>{topTag.name}</bdi>, label: `${topTag.tasks.toLocaleString()} ${topTag.tasks === 1 ? 'task' : 'tasks'} done`,
    },
    bestLeague && {
      // eslint-disable-next-line @next/next/no-img-element
      art: <img src={LILY_LADDER_ART[Math.min(bestLeague.index, LILY_LADDER_ART.length - 1)]} alt="" className="size-10 object-contain" />,
      value: bestLeague.label, label: 'Best league',
    },
  ].filter((record) => !!record);
  return (
    <ProfileCard title="Your pond" aside={pond.daysShown > 0 ? days(pond.daysShown) : undefined}>
      <PondMap story={story} />
      <div className="p-4 pt-3.5">
        {pond.growth ? (
          <p className="text-pretty text-[17px] font-black leading-snug tracking-tight">
            You finish <span className="text-primary">{pond.growth.now} tasks a day</span> now. In your first month it was {pond.growth.before}.
          </p>
        ) : (
          <p className="text-pretty text-[17px] font-black leading-snug tracking-tight">
            {pond.daysShown > 1
              ? <>You showed up on <span className="text-primary">{days(pond.daysShown)}</span>.</>
              : pond.daysShown === 1 ? 'Your first lily pad is in.' : 'Your first lily pad grows here.'}
          </p>
        )}
        <p className="mt-1 text-[13px] font-semibold leading-snug text-muted-foreground">
          {pond.daysShown > 0
            ? 'Every day you get something done grows a pad. Big days bloom.'
            : 'Finish a task today and watch it open.'}
        </p>
        {records.length > 0 && (
          <dl className={cn('mt-4 grid grid-cols-2 gap-x-3 gap-y-3.5 border-t border-border/60 pt-4', records.length % 2 === 1 && '[&>:last-child]:col-span-2')}>
            {records.map((record) => <Record key={record.label} {...record} />)}
          </dl>
        )}
      </div>
    </ProfileCard>
  );
}
