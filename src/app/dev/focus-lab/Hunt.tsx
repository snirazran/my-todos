'use client';
import Frog from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FlyMark } from '@/components/ui/FlyAmount';
import { ChevronDown, Pause } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { INK, Lotus, Pad, SmallPad, wavy } from './art';

const FLIES = [[62, 372], [126, 318], [262, 330], [322, 396]];

export function Hunt({ step }: { step: number }) {
  const dusk = step === 1;
  const sky = dusk ? '#f9d9b8' : '#fdfbef';
  const w = 236;
  const cx = 200;
  const feet = 540;
  const mouth = { x: cx + 1, y: feet - w * 1.125 * 0.262 };
  const shown = step === 0 ? [] : step === 1 ? FLIES.slice(0, 3) : FLIES;
  const loop = `M${mouth.x} ${mouth.y}C150 420 20 440 62 372S104 306 126 318S210 286 262 330S330 340 322 396`;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: sky, color: '#14392b' }}>
      <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
        <circle cx={dusk ? 330 : 346} cy={dusk ? 400 : 262} r="34" fill={dusk ? '#ff9f6b' : '#ffd866'} />
        <path fill="#fff" opacity={dusk ? 0.6 : 1} d="M20 250q30-26 62-8q26-34 66-8q30-10 44 16z" />
        <path d={`${wavy(486, 0, 5)}V900H-10Z`} fill={dusk ? '#8fd0cf' : '#b9ede8'} />
        <path d={wavy(489, 0, 5)} fill="none" stroke="#fff" strokeWidth="6" />
        <path d={`${wavy(620, 1, 5)}V900H-10Z`} fill={dusk ? '#6bb9bd' : '#86d9d6'} />
        <g transform="translate(346 512)">
          <path fill="#66b953" stroke={INK} strokeWidth="3.5" d="M-9 1Q-12-44-39-65Q-5-60-2-15Q2-46 22-51Q6-30 4 1Z" />
        </g>
        <SmallPad x={54} y={514} s={1} />
        <Lotus x={54} y={508} s={1.2} open={step === 0 ? 0.05 : step === 1 ? 0.55 : 1} />
        <Pad x={cx} y={feet + 5} s={0.78} />
        <path d="M66 586q60 22 130 20q80 0 140-24" fill="none" stroke="#fff" strokeWidth="4" />
      </svg>
      <div className="absolute" style={{ left: cx - w / 2, top: feet - w * 1.125 * 0.8177 + 6 }}>
        <Frog width={w} height={Math.round(w * 1.125)} indices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }} visualOffsetY={0} ignoreIdlePause pokeable={false} mouthOpen={step === 2} />
      </div>
      {step === 2 && (
        <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round" fill="none">
          <path d={loop} stroke="#f9586a" strokeWidth="12" />
        </svg>
      )}
      {shown.map(([x, y], i) => (
        <span key={i} className="absolute" style={{ left: x - 23, top: y - 23 }}><Fly size={46} interactive={false} alwaysPlay ignoreIdlePause oversample={1.5} /></span>
      ))}
      <div className="absolute inset-x-0 top-[58px] text-center">
        {step === 0 && <span className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-[#203b26] bg-white px-4 text-[17px] font-extrabold"><Icon name="clock" className="size-6" />Write the essay<ChevronDown size={18} strokeWidth={3} /></span>}
        {step === 1 && <p className="text-[17px] font-bold">Write the essay</p>}
        <p className="mt-2 text-[78px] font-black leading-none tabular-nums tracking-tight">{step === 0 ? '45:00' : step === 1 ? '16:40' : 'x4'}</p>
        {step === 2 && <p className="mt-1 text-[20px] font-extrabold">In one lick</p>}
      </div>
      {step === 0 && (
        <div className="absolute inset-x-5 bottom-[34px]">
          <div className="mb-5 flex gap-2.5">{[5, 15, 25, 45].map((m) => <span key={m} className={`grid h-[58px] flex-1 place-items-center rounded-[18px] border-[3px] border-[#203b26] text-[20px] font-black ${m === 45 ? 'bg-[#b1e764]' : 'bg-white'}`}>{m}</span>)}</div>
          <div className="grid h-[60px] place-items-center rounded-[20px] border-[3px] border-[#203b26] bg-[#4f9a45] text-[21px] font-black text-white shadow-[0_5px_0_#203b26]">Start</div>
        </div>
      )}
      {step === 1 && <span className="absolute bottom-[46px] left-1/2 grid size-[62px] -translate-x-1/2 place-items-center rounded-full border-[3px] border-[#203b26] bg-white"><Pause size={25} fill="currentColor" strokeWidth={0} /></span>}
      {step === 2 && (
        <div className="absolute inset-x-5 bottom-[34px]">
          <div className="grid h-[60px] place-items-center rounded-[20px] border-[3px] border-[#203b26] bg-[#4f9a45] text-[21px] font-black text-white shadow-[0_5px_0_#203b26]"><span className="flex items-center gap-2">Collect<span className="flex items-center rounded-full bg-white pl-1 pr-3 text-[18px] text-[#14392b]"><FlyMark size={28} />+4</span></span></div>
        </div>
      )}
    </div>
  );
}
