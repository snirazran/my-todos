'use client';
import { Check, X } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { taskArt } from '@/components/ui/buddy/taskArt';
import { FrogClock } from './art3';

const GOALS = ['Write the essay', 'Read 10 pages', 'Reply to Dana about the trip', 'Study for the math exam', 'Clean the kitchen', 'Plan the week'];
const AREAS: [string, string, string][] = [['Learning', '4 h this week', 'Read a book'], ['Health', '1 h this week', 'Workout'], ['Home', '35 min this week', 'Clean the kitchen'], ['Creative', 'Not yet this week', 'Paint']];
const TAGS: [string, string][] = [['school', '#f0616d'], ['work', '#5b7cf0'], ['reading', '#f2a33a'], ['side project', '#35b28b']];
const LIP = 'border border-[#d9e6d5] bg-white shadow-[0_4px_0_#d9e6d5]';

function Dot({ on }: { on: boolean }) {
  return on
    ? <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#3f7d3c] text-white"><Check size={20} strokeWidth={4} /></span>
    : <span className="size-8 shrink-0 rounded-full border-[3px] border-[#cfdccb]" />;
}

export function Picker({ tab = 'goals', chosen = '', pressed = '', minutes = 15 }: { tab?: 'goals' | 'areas'; chosen?: string; pressed?: string; minutes?: number }) {
  return (
    <div className="flex h-full flex-col rounded-t-[32px] bg-[#f2f7ef] text-[#14322a]">
      <div className="px-5 pt-3">
        <span className="mx-auto block h-1.5 w-12 rounded-full bg-[#14322a]/15" />
        <div className="mt-3 flex items-center justify-between">
          <h2 className="text-[25px] font-black leading-none tracking-tight">Focus on what?</h2>
          <span className="grid size-11 place-items-center rounded-full bg-white"><X size={22} strokeWidth={3} /></span>
        </div>
        <div className="mt-4 flex rounded-[18px] bg-[#dfeadb] p-1 text-[16px] font-extrabold">
          {([['goals', "Today's goals"], ['areas', 'Areas and tags']] as const).map(([id, label]) => (
            <span key={id} className={`flex h-11 flex-1 items-center justify-center rounded-[15px] ${tab === id ? 'bg-white shadow-[0_2px_0_#c6d8c1]' : 'text-[#4d6b5a]'}`}>{label}</span>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-5 pt-4">
        {tab === 'goals' ? (
          <div className="flex flex-col gap-2.5">
            {GOALS.map((text) => {
              const on = chosen === text;
              return (
                <div key={text} className={`flex min-h-[68px] items-center gap-3 rounded-[22px] px-3.5 ${on ? 'border-2 border-[#3f7d3c] bg-[#e3f4d8]' : LIP}`} style={{ transform: pressed === text ? 'scale(.97)' : undefined }}>
                  <span className="rounded-[15px] bg-white"><GoalArt text={text} /></span><span className="min-w-0 flex-1 text-[17px] font-extrabold leading-tight">{text}</span><Dot on={on} />
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {AREAS.map(([name, time, art]) => {
                const look = taskArt(art);
                return (
                  <div key={name} className={`relative rounded-[24px] p-3.5 ${chosen === name ? 'border-2 border-[#3f7d3c] bg-[#e3f4d8]' : LIP}`}>
                    <span className="flex h-[58px] items-center justify-center rounded-[16px] [&>span]:!bg-transparent [&>span]:scale-[1.35]" style={{ background: `color-mix(in srgb, ${look.color} 18%, #fff)` }}><GoalArt text={art} /></span>
                    {chosen === name && <span className="absolute right-2 top-2"><Dot on /></span>}
                    <p className="mt-2.5 text-[18px] font-black leading-tight">{name}</p><p className="text-[14px] font-bold text-[#4d6b5a]">{time}</p>
                  </div>
                );
              })}
            </div>
            <h3 className="mb-2.5 mt-5 text-[17px] font-black">Tags</h3>
            <div className="flex flex-wrap gap-2.5">
              {TAGS.map(([name, color]) => <span key={name} className={`flex h-12 items-center gap-2 rounded-full px-4 text-[16px] font-extrabold ${LIP}`}><span className="size-3.5 rounded-full" style={{ background: color }} />{name}</span>)}
            </div>
          </>
        )}
      </div>
      <div className="relative bg-[#f2f7ef] px-5 pb-7 pt-3 before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-[#f2f7ef]">
        <div className={`flex h-[72px] items-center gap-3 rounded-[22px] px-3 ${LIP}`}>
          <FrogClock minutes={minutes} className="-mt-3 size-[66px]" />
          <span className="flex-1"><span className="block text-[18px] font-black leading-tight">Just focus</span><span className="block text-[14px] font-bold text-[#4d6b5a]">No goal, only the timer</span></span>
          <Dot on={chosen === 'open'} />
        </div>
      </div>
    </div>
  );
}
