'use client';
import { GradeBadge, gradeAt } from './GradeBadge';

const TRACKS = [['Task Master', 'tasks_done'], ['Collector', 'outfits_owned'], ['Trader', 'trades_made'], ['Deep Focus', 'focus_minutes']] as const;
const LEVELS = [12, 13, 14, 15, 18, 21, 24, 27, 40];

export function Badges() {
  return (
    <div id="badges" className="w-[1500px] bg-white px-8 pb-8 pt-10 text-[#14322a]">
      {TRACKS.map(([name, metric], row) => (
        <div key={metric} className="flex items-end gap-9 pb-11">
          <span className="w-[140px] pb-9 text-[21px] font-black">{name}</span>
          {LEVELS.map((level) => (
            <span key={level} className="relative flex w-[104px] flex-col items-center">
              {row === 0 && <span className="mb-6 text-[17px] font-black">{gradeAt(level).name}</span>}
              <GradeBadge metric={metric} level={level} className="size-[104px]" />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
