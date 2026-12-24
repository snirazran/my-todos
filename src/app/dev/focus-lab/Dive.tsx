'use client';
import { useRef } from 'react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FlyMark } from '@/components/ui/FlyAmount';
import { ChevronDown, Pause, Coffee, Waves } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { Bubbles, Clam, Fish, INK, Leaf, Lotus, Pad, SmallPad, Snail, Weed, back, clamp, ease, lerp, out, seg, wavy } from './art';

const BANDS: [number, string, string][] = [
  [0, '#b9ede8', '#d9f8f4'],
  [4, '#86d9d6', '#a8e7e3'],
  [10, '#58bcc2', '#7ad0d2'],
  [17, '#3a98a8', '#57b0bb'],
  [24, '#2b7a90', '#4594a5'],
  [36, '#235f7d', '#39799290'],
];
const STOPS = [5, 15, 25, 45];

export function Dive({ t, minutes = 25 }: { t: number; minutes?: number }) {
  const frog = useRef<FrogHandle | null>(null);
  const pick = lerp(15, minutes, ease(seg(t, 1, 2.1)));
  const go = ease(seg(t, 3, 4.1));
  const k = lerp(9, 96, go);
  const sink = seg(t, 3.9, 14.4);
  const down = minutes * (sink < 1 ? lerp(sink * sink * 0.9 + sink * 0.1, 1 - (1 - sink) ** 2, sink) : 1);
  const up = ease(seg(t, 17.3, 19.4));
  const depth = down * (1 - up);
  const under = clamp(depth / 1.6);
  const surface = lerp(268, 372, seg(t, 3, 3.9) < 1 ? ease(seg(t, 3, 3.9)) : 1);
  const frogY = lerp(surface - 4, 452, under);
  const cam = depth * k - (frogY - surface);
  const y = (m: number) => surface + m * k - cam;
  const setup = 1 - seg(t, 2.95, 3.35);
  const hud = seg(t, 4.6, 5.2) * (1 - seg(t, 14.5, 15));
  const shell = seg(t, 3.25, 3.75) * (1 - seg(t, 19.3, 19.42));
  const bloom = lerp(0.04, 1, back(seg(t, 19.6, 20.6)));
  const landed = seg(t, 19.6, 20);
  const left = Math.round((minutes - down) * 60);
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const bed = y(minutes) + 128;
  const clam = out(seg(t, 14.9, 15.6)) * (1 - seg(t, 17, 17.4));
  const got = ease(seg(t, 15.7, 16.6));
  const w = 214;
  const fs = lerp(0.916, 1, go);
  const deep = seg(t, 4.3, 4.9);
  const G = lerp(74, 42, under);
  const inkMix = Math.round(clamp((depth - 9.5) / 2.5) * 100);
  const hudColor = `color-mix(in srgb, #fff ${inkMix}%, #143c3a)`;
  const cx = 224;
  const bob = Math.sin(t * 1.7) * 4 * under;
  const feet = frogY + bob;
  const squash = Math.sin(landed * Math.PI) * 0.06;
  const flies = [[94, 168], [132, 214]].map(([fx, fy], i) => ({ x: fx + Math.sin(t * 1.9 + i * 2) * 9, y: fy + Math.cos(t * 2.3 + i) * 7, at: 21 + i * 1.05 }));
  const card = back(seg(t, 23.2, 23.8));
  const eaten = flies.filter((f) => t > f.at + 0.42).length;
  const mouth = { x: cx + 1, y: feet - w * 1.125 * 0.262 };
  const lick = flies.find((f) => t >= f.at && t < f.at + 0.42);
  const reach = lick ? Math.sin(seg(t, lick.at, lick.at + 0.42) * Math.PI) ** 0.7 : 0;
  const back2 = lick ? t > lick.at + 0.21 : false;
  const tip = lick ? { x: lerp(mouth.x, lick.x, reach), y: lerp(mouth.y, lick.y, reach) } : null;
  const snailAt = { x: lerp(120, cx + 2, got), y: lerp(bed - 22, feet - 88, got) - Math.sin(got * Math.PI) * 70 };
  const onSurface = seg(t, 19.4, 19.8);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#fdfbef' }}>
      <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
        <g opacity={1 - 0.999 * clamp((under - 0.6) * 4)}>
          <path fill="#fff" d={`M-20 ${surface - cam - 96}q30-26 62-8q26-34 66-8q30-10 44 16z`} />
          <path fill="#fff" d={`M282 ${surface - cam - 150}q24-22 50-6q24-28 54-4q26-8 36 14z`} />
        </g>
        {BANDS.map(([m, c, hi], i) => (
          <g key={m}>
            <path d={`${wavy(y(m), t * 1.2 + i, i ? 5 : 4)}V2000H-10Z`} fill={c} />
            <path d={wavy(y(m) + 3, t * 1.2 + i, i ? 5 : 4)} fill="none" stroke={i ? hi : '#fff'} strokeWidth={i ? 5 : 6} />
          </g>
        ))}
        <g opacity={deep}>
          <Weed x={352} y={y(6.2) + 60} h={150} sway={Math.sin(t)} c="#5cc0a4" ink="#2b7d80" />
          <Weed x={372} y={y(13) + 60} h={210} sway={Math.sin(t + 1)} c="#3fae9e" ink="#236c78" />
          <Weed x={362} y={y(19.6) + 60} h={190} sway={Math.sin(t + 2)} c="#2f9a98" ink="#1b5a70" />
          {[0, 1, 2].map((i) => <Fish key={i} x={-70 + ((t - 6.4) * 74 + i * 58) } y={y(6.7) + (i % 2) * 44 + 40} s={0.72} wag={Math.sin(t * 9 + i)} />)}
          <Fish x={470 - (t - 8.6) * 78} y={y(14.2) - 90} s={1.25} flip a="#ff8f9e" b="#ffd0d3" wag={Math.sin(t * 7)} />
          {[0, 1, 2, 3].map((i) => <Fish key={i} x={-120 + (t - 10.8) * 88 + i * 46} y={y(20.6) + Math.sin(i * 2) * 34 - 60} s={0.58} a="#ffe07a" b="#fff3c0" wag={Math.sin(t * 9 + i)} />)}
        </g>
        <path d={`M${G} ${y(0) + 6}V${Math.max(y(0) + 6, y(t > 4.2 ? minutes : 45) + 100)}`} stroke={INK} strokeWidth="13" />
        <path d={`M${G} ${y(0) + 6}V${Math.max(y(0) + 6, y(t > 4.2 ? minutes : 45) + 100)}`} stroke="#5fb5a4" strokeWidth="6.5" />
        <path d={`M${G} ${y(0) + 6}V${Math.max(y(0) + 6, y(setup > 0.01 ? pick : down))}`} stroke="#8fd457" strokeWidth="6.5" />
        {(setup > 0.5 ? STOPS : [5, 10, 15, 20, 25]).map((m, i) => {
          const on = setup > 0.5 ? m <= pick + 0.2 : m <= down + 0.05;
          return (
            <g key={m}>
              <Leaf x={G} y={y(m)} on={on} s={setup > 0.5 ? 0.8 : 1.2} />
              {setup <= 0.5 && <text x={G - 15} y={y(m) + 6} textAnchor="end" opacity={seg(t, 4, 4.6)} fill={m < 10 ? '#143c3a' : '#fff'} fontWeight="800" fontSize="17" className="font-sans">{m}</text>}
            </g>
          );
        })}
        {deep > 0 && bed < 1000 && (
          <g>
            <Weed x={330} y={bed + 16} h={170} sway={Math.sin(t)} c="#2f9a98" ink="#174a60" />
            <Weed x={26} y={bed + 16} h={120} sway={Math.sin(t + 1)} c="#46b39d" ink="#174a60" />
            <path d={`M-10 ${bed + 4}Q80 ${bed - 16} 180 ${bed + 2}T400 ${bed - 6}V1200H-10Z`} fill="#f0d9a4" stroke="#174a60" strokeWidth="3.5" />
            <path d={`M30 ${bed + 34}h26m14 6h8M236 ${bed + 30}h34m14-6h8M150 ${bed + 58}h22`} stroke="#d5b676" strokeWidth="4.5" />
            <Clam x={126} y={bed - 8} s={1.15} open={clam} />
          </g>
        )}
        {under >= 1 && depth > 2.6 && <Bubbles t={t} x={cx} y={feet - 60} n={6} spread={84} rise={190} />}
        <g opacity={1 - clamp((under - 0.7) * 4)}>
          <SmallPad x={G - 4} y={y(0) + 4} s={1.02} />
          <Lotus x={G - 4} y={y(0) - 2} s={1.18} open={t > 19 ? bloom : 0.04} />
          <path d={`M${cx - 122} ${surface - cam + 34}q60 22 120 20q70 0 126-22`} fill="none" stroke="#fff" strokeWidth="4" />
        </g>
        {t > 19.3 && t < 20.6 && [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const p = seg(t, 19.3, 20.3); const a = -Math.PI * (0.14 + i * 0.12);
          return <path key={i} transform={`translate(${cx + Math.cos(a) * 130 * out(p)} ${surface - cam + 6 + Math.sin(a) * 130 * out(p) + 190 * p * p}) scale(${1 - p})`} d="M0-11Q9 2 0 8Q-9 2 0-11Z" fill="#b9ede8" stroke="#3a98a8" strokeWidth="2.6" />;
        })}
        {t > 3.8 && t < 5 && [0, 1, 2, 3, 4].map((i) => {
          const p = seg(t, 3.95, 4.8); const a = -Math.PI * (0.2 + i * 0.15);
          return p > 0 && p < 1 ? <path key={i} transform={`translate(${cx + Math.cos(a) * 110 * out(p)} ${y(0) + Math.sin(a) * 90 * out(p) + 120 * p * p}) scale(${1 - p})`} d="M0-11Q9 2 0 8Q-9 2 0-11Z" fill="#b9ede8" stroke="#3a98a8" strokeWidth="2.6" /> : null;
        })}
        <g transform={`translate(${cx} ${feet + lerp(5, 3, shell) + squash * 60}) scale(${lerp(0.62, 0.45, clamp(shell))})`}><Pad x={0} y={0} /></g>
      </svg>

      <div className="absolute" style={{ left: cx - w / 2, top: feet - w * 1.125 * 0.8177 + 6, width: w, transform: `scale(${fs * (1 + squash)}, ${fs * (1 - squash)})`, transformOrigin: '50% 81.77%' }}>
        <Frog ref={frog} width={w} height={Math.round(w * 1.125)} indices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }} ignoreIdlePause pokeable={false} visualOffsetY={0} mouthOpen={flies.some((f) => t > f.at - 0.1 && t < f.at + 0.46)} oversample={1.1} />
      </div>

      <svg viewBox="0 0 390 844" className="pointer-events-none absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
        {shell > 0 && (
          <g transform={`translate(${cx} ${feet - 40}) scale(${back(shell) * (1 + 0.012 * Math.sin(t * 3))} ${back(shell) * (1 - 0.012 * Math.sin(t * 3))})`}>
            <circle r="112" fill="#fff" opacity=".1" />
            <circle r="112" fill="none" stroke="#17404a" strokeWidth="3" />
            <circle r="108" fill="none" stroke="#fff" strokeWidth="5" opacity=".85" />
            <path d="M-88-40A97 97 0 0 1-52-81" fill="none" stroke="#fff" strokeWidth="11" />
            <circle cx="-93" cy="-17" r="5.5" fill="#fff" />
            <path d="M52 82A97 97 0 0 0 84 48" fill="none" stroke="#fff" strokeWidth="7" opacity=".8" />
          </g>
        )}
        {t > 15.2 && got < 1 && <Snail x={snailAt.x} y={snailAt.y} s={lerp(0.5, 0.74, seg(t, 15.2, 15.9))} />}
        {got >= 1 && <Snail x={cx + 2} y={feet - 88 - squash * -70} s={0.74} />}
        {tip && <path d={`M${mouth.x} ${mouth.y}L${tip.x} ${tip.y}`} stroke="#f9586a" strokeWidth="11" />}
      </svg>
      {t > 18.4 && flies.map((f, i) => t < f.at + 0.42 && (
        <span key={i} className="absolute" style={{ left: (lick === f && back2 && tip ? tip.x : f.x) - 21, top: (lick === f && back2 && tip ? tip.y : f.y - cam * (1 - onSurface)) - 21 }}>
          <Fly size={42} interactive={false} alwaysPlay ignoreIdlePause oversample={1.5} />
        </span>
      ))}

      {setup > 0 && (
        <div className="absolute inset-0" style={{ opacity: setup, color: '#14392b' }}>
          <div className="absolute inset-x-0 top-[58px] flex justify-center">
            <span className="flex h-12 items-center gap-2 rounded-full border-2 border-[#203b26] bg-white px-4 text-[17px] font-extrabold"><Icon name="clock" className="size-6" />Write the essay<ChevronDown size={18} strokeWidth={3} /></span>
          </div>
          {STOPS.map((m) => Math.abs(pick - m) > 3 && (
            <span key={m} className="absolute text-[17px] font-extrabold" style={{ left: 114, top: y(m) - 22, color: m > 15 ? '#fff' : '#14392b' }}>{m}</span>
          ))}
          <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
            <Fish x={338} y={y(5)} s={0.62} />
            <Fish x={338} y={y(15) - 6} s={0.74} flip a="#ff8f9e" b="#ffd0d3" />
            <Clam x={338} y={y(25) + 4} s={0.72} />
            <g opacity=".45" style={{ filter: 'brightness(0)' }}><Snail x={336} y={y(45) - 16} s={0.8} /></g>
          </svg>
          <div className="absolute inset-x-0" style={{ top: y(pick) - 29 }}>
            <span className="absolute left-[78px] right-0 top-[28px] border-t-[3px] border-dashed border-white/90" />
            <span className="absolute left-[116px] flex h-[58px] items-center rounded-full border-[3px] border-[#203b26] bg-[#b1e764] px-6 text-[27px] font-black tabular-nums shadow-[0_5px_0_#203b26]">{Math.round(pick)}<span className="ml-1.5 text-[17px] font-extrabold">min</span></span>
            {t > 0.4 && t < 2.5 && <span className="absolute left-[238px] top-[14px] size-11 rounded-full border-[3px] border-white bg-[#203b26]/45" />}
          </div>
          <div className="absolute inset-x-5 bottom-[34px]">
            <div className="flex h-[60px] items-center justify-center rounded-[20px] border-[3px] border-[#203b26] bg-[#4f9a45] text-[21px] font-black text-white" style={{ boxShadow: t > 2.65 && t < 2.95 ? 'none' : '0 5px 0 #203b26', transform: t > 2.65 && t < 2.95 ? 'translateY(5px)' : 'none' }}>Dive</div>
          </div>
        </div>
      )}

      {hud > 0 && (
        <div className="absolute inset-0" style={{ opacity: hud, color: hudColor }}>
          <div className="absolute left-[58px] right-0 top-[92px] text-center">
            <p className="text-[17px] font-bold">Write the essay</p>
            <p className="mt-1 text-[84px] font-black leading-none tabular-nums tracking-tight">{clock}</p>
          </div>
          <span className="absolute bottom-[46px] left-1/2 grid size-[62px] -translate-x-1/2 place-items-center rounded-full border-[3px] border-current"><Pause size={25} fill="currentColor" strokeWidth={0} /></span>
        </div>
      )}

      {t > 21 && t < 23.4 && eaten > 0 && (
        <span className="absolute right-5 top-[56px] flex items-center gap-1 rounded-full border-2 border-[#203b26] bg-white py-1 pl-2 pr-4 text-[20px] font-black text-[#14392b]"><FlyMark size={30} />+{eaten}</span>
      )}
      {card > 0 && (
        <div className="absolute inset-x-4 bottom-[30px] rounded-[28px] border-[3px] border-[#203b26] bg-[#fffdf4] p-5 text-[#14392b]" style={{ transform: `translateY(${(1 - card) * 380}px)` }}>
          <div className="flex items-center gap-4">
            <span className="grid h-[84px] w-[96px] shrink-0 place-items-center rounded-[20px] bg-[#cfeeee]"><svg viewBox="-46 -40 98 66" className="w-[82px]" strokeLinecap="round" strokeLinejoin="round"><Snail x={0} y={0} /></svg></span>
            <div>
              <p className="text-[14px] font-bold text-[#4a6a5a]">New in your pond</p>
              <p className="text-[24px] font-black leading-tight">Violet snail</p>
              <p className="mt-1 flex items-center gap-1 text-[16px] font-extrabold">25 min<span className="mx-1 text-[#9db3a6]">|</span><FlyMark size={24} />+2</p>
            </div>
          </div>
          <div className="mt-5 flex gap-3">
            <span className="flex h-[54px] flex-1 items-center justify-center gap-2 rounded-[18px] border-[3px] border-[#203b26] bg-white text-[17px] font-black shadow-[0_4px_0_#203b26]"><Coffee size={20} strokeWidth={2.8} />Break</span>
            <span className="flex h-[54px] flex-[1.25] items-center justify-center gap-2 rounded-[18px] border-[3px] border-[#203b26] bg-[#4f9a45] text-[17px] font-black text-white shadow-[0_4px_0_#203b26]"><Waves size={20} strokeWidth={2.8} />Dive again</span>
          </div>
        </div>
      )}
    </div>
  );
}
