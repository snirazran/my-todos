'use client';
import { Check, ChevronDown } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { FrogClock } from './art3';
import { clamp, lerp, out, seg } from './art';

const GOALS = ['Write the essay', 'Read 10 pages', 'Reply to Dana about the trip', 'Study for the math exam', 'Clean the kitchen', 'Plan the week'];
const LIP = 'border border-[#d9e6d5] bg-white shadow-[0_3px_0_#d9e6d5]';
export const CARD_TOP = 98;
const SHUT = 74;
const OPEN = 726;

function Dot({ on }: { on: boolean }) {
  return on
    ? <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#3f7d3c] text-white"><Check size={20} strokeWidth={4} /></span>
    : <span className="size-8 shrink-0 rounded-full border-[3px] border-[#cfdccb]" />;
}

export function GrowingPicker({ open, title, chosen, pressed, down, clock, ghost }: { open: number; title: string; chosen: string; pressed: string; down: boolean; clock: React.ReactNode; ghost: number }) {
  const show = (i: number) => out(seg(open, 0.16 + i * 0.075, 0.5 + i * 0.075));
  const rise = (i: number) => ({ opacity: show(i), transform: `translateY(${(1 - show(i)) * -18}px)` });
  return (
    <>
      <div className="absolute inset-0 bg-[#0d2c22]" style={{ opacity: clamp(open) * 0.42 }} />
      <div className="absolute inset-x-4 overflow-hidden border border-[#d5e2d1] bg-white text-[#14322a] shadow-[0_4px_0_#d5e2d1]" style={{ top: CARD_TOP, height: lerp(SHUT, OPEN, open), borderRadius: lerp(24, 30, clamp(open)), transform: down ? 'scale(.975)' : undefined }}>
        <div className="flex h-[72px] items-center pl-[116px] pr-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold text-[#4d6b5a]">Focus on</span>
            <span className="relative block h-[27px] text-[21px] font-black leading-tight">
              <span className="absolute inset-0 truncate" style={{ opacity: clamp(1 - ghost * 2.2), transform: `translateY(${ghost * -10}px)` }}>Pick a goal</span>
              <span className="absolute inset-0 truncate" style={{ opacity: clamp(ghost * 2.2 - 1.2), transform: `translateY(${(1 - ghost) * 12}px)` }}>{title}</span>
            </span>
          </span>
          <span className="grid size-10 place-items-center rounded-full bg-[#e3f4d8]" style={{ transform: `rotate(${clamp(open) * 180}deg)` }}><ChevronDown size={22} strokeWidth={3.4} /></span>
        </div>
        {open > 0.02 && (
          <div className="absolute inset-x-3 bottom-auto top-[80px]" style={{ height: OPEN - 80 }}>
            <div className="flex rounded-[18px] bg-[#e6efe2] p-1 text-[16px] font-extrabold" style={rise(0)}>
              <span className="flex h-11 flex-1 items-center justify-center rounded-[15px] bg-white shadow-[0_2px_0_#c6d8c1]">Today&apos;s goals</span>
              <span className="flex h-11 flex-1 items-center justify-center text-[#4d6b5a]">Areas and tags</span>
            </div>
            <div className="mt-3 flex flex-col gap-[9px]">
              {GOALS.map((text, i) => {
                const on = chosen === text;
                return (
                  <div key={text} style={rise(i + 1)}>
                    <div className={`flex h-[66px] items-center gap-3 rounded-[21px] px-3 ${on ? 'border-2 border-[#3f7d3c] bg-[#e3f4d8]' : LIP}`} style={{ transform: pressed === text ? 'scale(.97)' : undefined }}>
                      <span className="rounded-[15px] bg-white"><GoalArt text={text} /></span><span className="min-w-0 flex-1 text-[17px] font-extrabold leading-tight">{text}</span><Dot on={on} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="absolute inset-x-0 bottom-[14px]" style={rise(7)}>
              <div className="flex h-[68px] items-center gap-3 rounded-[21px] bg-[#eef6ea] px-3">
                <FrogClock minutes={15} className="size-[50px]" />
                <span className="flex-1"><span className="block text-[17px] font-black leading-tight">Just focus</span><span className="block text-[14px] font-bold text-[#4d6b5a]">No goal, only the timer</span></span>
                <Dot on={false} />
              </div>
            </div>
          </div>
        )}
      </div>
      {clock}
    </>
  );
}
