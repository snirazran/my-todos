'use client';
import { RoomPreview } from '@/components/room/RoomPreview';
import { DEFAULT_ROOM_LOOK, roomAssetUrl, type RoomLook } from '@/lib/room/catalog';
import { ChevronDown, Pause, Check } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';

const PIECE = roomAssetUrl('shop/themes/seashell-cove/dresser.webp');
const PIECES: [string, string, number, number][] = [
  ['Shell dresser', PIECE, 100, 40],
  ['Star lamp', roomAssetUrl('shop/themes/stargazer/lamp.webp'), 50, 0],
  ['Wizard door', roomAssetUrl('shop/themes/wizard-school/door.webp'), 150, 0],
];

function Build({ p, size, src = PIECE }: { p: number; size: number; src?: string }) {
  const img = 'absolute inset-0 h-full w-full object-contain';
  return (
    <span className="relative block" style={{ width: size, height: size }}>
      <img src={src} alt="" className={img} style={{ filter: 'brightness(0) invert(1)', opacity: 0.34 }} />
      <img src={src} alt="" className={img} style={{ clipPath: `inset(${(1 - p) * 100}% 0 0 0)` }} />
    </span>
  );
}

export function Workshop({ step }: { step: number }) {
  const look: RoomLook = step === 2 ? { ...DEFAULT_ROOM_LOOK, dresser: { theme: 'seashell-cove' } } : DEFAULT_ROOM_LOOK;
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#123f3c] text-[#14392b]">
      <div className="absolute inset-x-0 top-0 h-[500px]"><RoomPreview look={look} spot={step === 2 ? 'room' : 'frog'} night={step === 1} frogIndices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }} className="h-full w-full" /></div>
      <div className="absolute inset-x-0 bottom-0 rounded-t-[34px]" style={{ top: 440, background: step === 1 ? '#17524d' : '#fffdf4' }}>
        {step === 0 && (
          <div className="px-5 pt-6">
            <span className="mx-auto flex h-12 w-fit items-center gap-2 rounded-full border-2 border-[#203b26] bg-white px-4 text-[17px] font-extrabold"><Icon name="clock" className="size-6" />Write the essay<ChevronDown size={18} strokeWidth={3} /></span>
            <div className="mt-5 flex gap-3">
              {PIECES.map(([name, src, total, done], i) => (
                <div key={name} className={`flex flex-1 flex-col items-center rounded-[22px] border-[3px] px-1 py-3 ${i === 0 ? 'border-[#203b26] bg-[#dff3c4]' : 'border-[#cfd9cb] bg-white'}`}>
                  <img src={src} alt="" className="size-[74px] object-contain" />
                  <p className="mt-2 text-[13px] font-extrabold">{name}</p>
                  <p className="text-[13px] font-bold text-[#4a6a5a]">{done}/{total} min</p>
                </div>
              ))}
            </div>
            <div className="mt-6 grid h-[60px] place-items-center rounded-[20px] border-[3px] border-[#203b26] bg-[#4f9a45] text-[21px] font-black text-white shadow-[0_5px_0_#203b26]">Build for 25 min</div>
          </div>
        )}
        {step === 1 && (
          <div className="flex flex-col items-center pt-5 text-white">
            <Build p={0.56} size={176} />
            <p className="mt-3 text-[64px] font-black leading-none tabular-nums tracking-tight">11:20</p>
            <span className="mt-6 grid size-[58px] place-items-center rounded-full border-[3px] border-white"><Pause size={24} fill="currentColor" strokeWidth={0} /></span>
          </div>
        )}
        {step === 2 && (
          <div className="px-5 pt-8 text-center">
            <p className="text-[30px] font-black leading-tight">Shell dresser is done</p>
            <p className="mt-2 text-[17px] font-bold text-[#4a6a5a]">100 min over 4 days</p>
            <div className="mt-5 flex justify-center gap-2">{['Mon', 'Tue', 'Thu', 'Today'].map((d) => <span key={d} className="flex items-center gap-1 rounded-full bg-[#dff3c4] px-3 py-1.5 text-[14px] font-extrabold"><Check size={15} strokeWidth={3.5} />{d}</span>)}</div>
            <div className="mt-9 grid h-[60px] place-items-center rounded-[20px] border-[3px] border-[#203b26] bg-[#4f9a45] text-[21px] font-black text-white shadow-[0_5px_0_#203b26]">Pick the next piece</div>
          </div>
        )}
      </div>
    </div>
  );
}
