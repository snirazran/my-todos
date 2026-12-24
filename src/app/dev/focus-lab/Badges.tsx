'use client';
import { AchievementBadge, badgeGrade } from '@/components/quests/AchievementBadge';

const STAR = 'M12 1.8l3 6.4 7 .9-5.1 4.8 1.3 7L12 17.500l-6.200 3.400 1.300-7L2 9.100l7-.9Z';

function Stars({ n }: { n: number }) {
  return (
    <span className="absolute inset-x-0 -top-[26px] flex justify-center">
      {Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 24 24" className="size-8" style={{ marginTop: n === 3 && i === 1 ? -5 : 0 }}><path d={STAR} fill="#ffd13f" stroke="#a76313" strokeWidth="2" strokeLinejoin="round" /></svg>)}
    </span>
  );
}

export function Badges() {
  return (
    <div id="badges" className="flex w-[860px] flex-col gap-4 bg-white p-6 text-[#14322a]">
      {[false, true].map((fresh) => (
        <div key={String(fresh)} className="flex justify-between">
          {[11, 12, 13, 14, 15].map((level) => (
            <span key={level} className="flex w-[150px] flex-col items-center gap-2 pt-8">
              <span className="relative"><AchievementBadge metric="focus_minutes" level={fresh ? Math.min(12, level) : level} className="size-[118px]" />{fresh && level > 12 && <><Stars n={level - 12} /><span className="absolute bottom-[16px] left-1/2 grid h-[21px] w-[42px] -translate-x-1/2 place-items-center rounded-full bg-[#456fb7] text-[20px] font-extrabold text-white">{level}</span></>}</span>
              <span className="text-[18px] font-black">{fresh && level > 12 ? `Diamond ${level - 11}` : badgeGrade(level).name}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
