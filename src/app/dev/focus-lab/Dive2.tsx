'use client';
import Frog from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FlyMark } from '@/components/ui/FlyAmount';
import { AchievementBadge } from '@/components/quests/AchievementBadge';
import { CTA_BASE } from '@/components/ui/FocusDisplay';
import { ChevronDown, Coffee, Pause } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { back, clamp, ease, lerp, out, seg, wavy } from './art';
import { Blades, Bubble, LilyPad, LotusOnPad, PondFish, StemLeaf } from './art2';

const BANDS: [number, string][] = [
  [0, '#c4f0ed'], [5, '#9be3df'], [11, '#6fcdcd'], [17, '#3a9aa6'], [24, '#2a7c8e'], [34, '#23657c'],
];
const PINK = ['#ff9db1', '#ffd3da', '#8a3350'];
const GOLD = ['#ffd867', '#fff0b5', '#85591a'];
const STOPS = [5, 15, 25, 45];
const MIN = 25;
const W = 190;
const H = Math.round(W * 1.125);
const R = 114;
const WHITE = 'border border-[#d5e2d1] bg-white shadow-[0_4px_0_#d5e2d1]';
const GREEN = 'bg-[#3f7d3c] text-white';

export function Dive2({ t, badge = true }: { t: number; badge?: boolean }) {
  const pick = lerp(15, MIN, ease(seg(t, 1, 2.1)));
  const go = ease(seg(t, 3, 4.2));
  const k = lerp(8.6, 92, go);
  const sink = seg(t, 4.1, 14.4);
  const down = MIN * lerp(sink * sink * 0.9 + sink * 0.1, 1 - (1 - sink) ** 2, sink);
  const up = ease(seg(t, 16.9, 19.1));
  const depth = down * (1 - up);
  const under = clamp(depth / 1.6);
  const surface = lerp(286, 380, ease(seg(t, 3, 4)));
  const frogY = lerp(surface, 470, under);
  const cam = depth * k - (frogY - surface);
  const y = (m: number) => surface + m * k - cam;
  const setup = 1 - seg(t, 2.95, 3.3);
  const hud = seg(t, 4.8, 5.4) * (1 - seg(t, 14.5, 15));
  const deep = seg(t, 4.4, 5);
  const cx = lerp(243, 224, under);
  const sx = lerp(60, 42, under);
  const bob = Math.sin(t * 1.6) * 3.5 * under;
  const land = Math.sin(seg(t, 19.25, 19.75) * Math.PI);
  const feet = frogY + bob + land * 5;
  const puff = seg(t, 3.3, 3.9) * (1 - seg(t, 19.1, 19.22));
  const bloom = lerp(0.04, 1, back(seg(t, 19.5, 20.6)));
  const left = Math.round((MIN - down) * 60);
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const hudColor = `color-mix(in srgb, #fff ${Math.round(clamp((depth - 19.6) / 1.2) * 100)}%, #14432f)`;
  const mouth = { x: cx + 1, y: feet - H * 0.228 };
  const hang = { x: sx + 31, y: y(MIN) + 26 };
  const flies = [[96, 176], [142, 212]].map(([fx, fy], i) => ({ x: fx + Math.sin(t * 1.9 + i * 2) * 8, y: fy + Math.cos(t * 2.3 + i) * 6, at: 21.2 + i * 1.1 }));
  const licks = [...(badge ? [{ ...hang, at: 15.1 }] : []), ...flies];
  const lick = licks.find((l) => t >= l.at && t < l.at + 0.44);
  const p = lick ? seg(t, lick.at, lick.at + 0.44) : 0;
  const reach = p < 0.42 ? out(p / 0.42) : 1 - ease((p - 0.42) / 0.58);
  const tip = lick && reach > 0.1 ? { x: lerp(mouth.x, lick.x, reach), y: lerp(mouth.y, lick.y, reach) } : null;
  const eaten = flies.filter((f) => t > f.at + 0.44).length;
  const settle = ease(seg(t, 15.5, 15.95));
  const badgeSize = 56;
  const hold = { x: cx, y: feet - 10 };
  const badgeAt = t < 15.1 + 0.44 * 0.42 ? hang : t < 15.54 && tip ? tip : { x: lerp(mouth.x, hold.x, settle), y: lerp(mouth.y, hold.y, settle) };
  const card = back(seg(t, 23.4, 24));
  const stemEnd = 1000;
  const curve = (x: number) => `M${x} ${y(0) + 8}V${stemEnd}`;
  const calm = (v: number) => (hud > 0 ? clamp((v - 236) / 60) : 1);
  const splash = (from: number, n: number) => Array.from({ length: n }, (_, i) => {
    const q = seg(t, from, from + 0.75);
    if (q <= 0 || q >= 1) return null;
    const a = -Math.PI * (0.16 + (0.68 * i) / (n - 1));
    return <path key={from + i} transform={`translate(${cx + Math.cos(a) * 118 * out(q)} ${y(0) + 6 + Math.sin(a) * 86 * out(q) + 110 * q * q}) scale(${1 - q * 0.7})`} d="M0-10Q9 2 0 7Q-9 2 0-10Z" fill="#c4f0ed" stroke="#2f7f86" strokeWidth="2.5" />;
  });

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#fdfdf6', color: '#14432f' }}>
      <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
        {BANDS.map(([m, c], i) => <path key={m} d={`${wavy(y(m), t * 1.1 + i, i ? 6 : 3)}V2400H-10Z`} fill={c} />)}
        <g opacity={deep}>
          <Blades x={352} y={y(7.6)} h={150} sway={Math.sin(t)} opacity={0.16} />
          <Blades x={350} y={y(15.4)} h={190} sway={Math.sin(t + 1)} opacity={0.2} />
          <Blades x={358} y={y(24.2)} h={210} sway={Math.sin(t + 2)} opacity={0.26} />
        </g>
        <path d={curve(sx)} stroke="#203b26" strokeWidth="12.4" />
        <path d={curve(sx)} stroke="#6cc0b4" strokeWidth="7" />
        <path d={`M${sx} ${y(0) + 8}V${Math.max(y(0) + 8, y(setup > 0.01 ? pick : down))}`} stroke="#9bdc5f" strokeWidth="7" />
        {(setup > 0.5 ? STOPS : [5, 10, 15, 20, 25]).map((m, i) => (
          <StemLeaf key={m} x={sx + (setup <= 0.5 && i % 2 && m !== MIN ? -4 : 4)} y={y(m) + 4} flip={setup <= 0.5 && i % 2 === 1 && m !== MIN} on={m <= (setup > 0.5 ? pick : down) + 0.2} />
        ))}
        <g opacity={deep}>
          <g opacity={calm(y(7.6))}>{[0, 1, 2].map((i) => <PondFish key={i} x={-60 + (t - 6.4) * 62 + i * 60} y={y(7.6) + (i % 2) * 40} s={0.8} wag={Math.sin(t * 8 + i)} />)}</g>
          <g opacity={calm(y(15.2))}><PondFish x={450 - (t - 9) * 66} y={y(15.2)} s={1.2} flip skin={PINK} wag={Math.sin(t * 6)} /></g>
          <g opacity={calm(y(21.8))}>{[0, 1, 2].map((i) => <PondFish key={i} x={-70 + (t - 11.6) * 74 + i * 52} y={y(21.8) + ((i * 2) % 3) * 24} s={0.66} skin={GOLD} wag={Math.sin(t * 8 + i)} />)}</g>
          {t > 19 && <PondFish x={-50 + (t - 19.4) * 58} y={520 + Math.sin(t) * 5} s={0.9} wag={Math.sin(t * 6)} />}
        </g>
        {under >= 1 && depth > 2 && Array.from({ length: 5 }, (_, i) => {
          const q = (t * 0.3 + i * 0.618) % 1;
          return <circle key={i} cx={cx - 70 + ((i * 53) % 140) + Math.sin(t * 2 + i) * 4} cy={feet - 40 - R * 0.86 - q * 70} r={(3 + (i % 3) * 1.6) * Math.min(1, q * 5)} fill="#eafffb" fillOpacity=".3" stroke="#fff" strokeWidth="2" opacity={q > 0.8 ? (1 - q) * 5 : 1} />;
        })}
        <LotusOnPad x={sx} y={y(0) + 2} open={t > 19 ? bloom : 0.04} sway={Math.sin(t * 1.3) * 2.5} />
        <LilyPad x={cx} y={feet + 4} s={0.56} />
        <g fill="none" stroke="#fff" strokeWidth="3.6" opacity={1 - under}>
          <path d={`M${cx - 104} ${y(0) + 32}q46 24 104 24q48 0 90-18M${cx - 60} ${y(0) + 72}h34m10 0h5M${sx - 34} ${y(0) + 25}q14 9 26 11`} />
        </g>
        {splash(4.05, 5)}{splash(19.2, 7)}
      </svg>

      <div className="absolute" style={{ left: cx - W / 2, top: feet - H * 0.8177 + 5 }}>
        <Frog width={W} height={H} indices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }} visualOffsetY={0} ignoreIdlePause pokeable={false} mouthOpen={licks.some((l) => t > l.at - 0.12 && t < l.at + 0.5)} oversample={1.2} />
      </div>

      <svg viewBox="0 0 390 844" className="pointer-events-none absolute inset-0 h-full w-full" strokeLinecap="round">
        {puff > 0 && <Bubble x={cx} y={feet - 34} r={R * back(puff)} t={t} />}
        {tip && <path d={`M${mouth.x} ${mouth.y}L${tip.x} ${tip.y}`} stroke="#f9586a" strokeWidth="10" />}
      </svg>
      {badge && t > 4.4 && (
        <span className="absolute" style={{ left: badgeAt.x - badgeSize / 2, top: badgeAt.y - badgeSize / 2, opacity: deep, transform: `rotate(${t < 15.1 ? Math.sin(t * 1.8) * 5 : 0}deg)` }}>
          <AchievementBadge metric="focus_minutes" level={4} className="size-[56px]" />
        </span>
      )}
      {t > 18.4 && flies.map((f, i) => t < f.at + 0.44 && (
        <span key={i} className="absolute" style={{ left: (lick === flies[i] && p > 0.42 && tip ? tip.x : f.x) - 23, top: (lick === flies[i] && p > 0.42 && tip ? tip.y : f.y - cam) - 23 }}>
          <Fly size={46} interactive={false} alwaysPlay ignoreIdlePause oversample={1.5} />
        </span>
      ))}

      {setup > 0 && (
        <div className="absolute inset-0" style={{ opacity: setup }}>
          <div className="absolute inset-x-0 top-[60px] flex justify-center">
            <span className={`flex h-12 items-center gap-2 rounded-full px-4 text-[17px] font-extrabold ${WHITE}`}><Icon name="clock" className="size-6" />Write the essay<ChevronDown size={18} strokeWidth={3} /></span>
          </div>
          {STOPS.map((m) => Math.abs(pick - m) > 3.2 && (
            <span key={m} className="absolute text-[17px] font-extrabold" style={{ left: 112, top: y(m) - 15, color: m > 15 ? '#fff' : undefined }}>{m}</span>
          ))}
          <span className={`absolute flex h-[54px] items-center rounded-full px-5 text-[26px] font-black tabular-nums ${WHITE}`} style={{ left: 104, top: y(pick) - 30 }}>{Math.round(pick)}<span className="ml-1.5 text-[17px] font-extrabold">min</span></span>
          {t > 0.4 && t < 2.5 && <span className="absolute size-10 rounded-full border-[3px] border-white bg-[#14432f]/40" style={{ left: 222, top: y(pick) - 18 }} />}
          {badge && (
            <span className="absolute flex flex-col items-center" style={{ left: 286, top: y(MIN) - 44 }}>
              <AchievementBadge metric="focus_minutes" level={4} className={`size-[70px] ${pick > 24.5 ? '' : 'opacity-90'}`} />
              <span className="mt-0.5 text-[13px] font-extrabold text-white">Next badge</span>
            </span>
          )}
          <div className="absolute inset-x-5 bottom-[36px]">
            <div className={`${CTA_BASE} !h-[60px] !text-[20px] ${GREEN}`} style={{ boxShadow: t > 2.65 && t < 2.95 ? 'none' : '0 5px 0 #1f4d2a', transform: t > 2.65 && t < 2.95 ? 'translateY(5px)' : undefined }}>Dive</div>
          </div>
        </div>
      )}

      {hud > 0 && (
        <div className="absolute inset-0" style={{ opacity: hud, color: hudColor }}>
          <div className="absolute left-[54px] right-0 top-[96px] text-center">
            <p className="text-[17px] font-bold">Write the essay</p>
            <p className="mt-1 text-[82px] font-black leading-none tabular-nums tracking-tight">{clock}</p>
          </div>
          <span className="absolute bottom-[46px] left-1/2 grid size-[60px] -translate-x-1/2 place-items-center rounded-full bg-white/95 text-[#14432f]"><Pause size={24} fill="currentColor" strokeWidth={0} /></span>
        </div>
      )}

      {eaten > 0 && (
        <span className={`absolute right-5 top-[56px] flex h-11 items-center gap-1 rounded-full pl-2 pr-4 text-[19px] font-black ${WHITE}`}><FlyMark size={30} />+{eaten}</span>
      )}
      {card > 0 && (
        <div className="absolute inset-x-4 bottom-[30px] rounded-[28px] bg-white p-5 shadow-[0_5px_0_#7fc4c0]" style={{ transform: `translateY(${(1 - card) * 360}px)` }}>
          {badge ? (
            <div className="flex items-center gap-4">
              <AchievementBadge metric="focus_minutes" level={4} className="size-[92px]" />
              <div className="min-w-0 flex-1">
                <p className="text-[23px] font-black leading-tight">Jade badge</p>
                <p className="text-[15px] font-bold text-[#4d6b5a]">90 focus minutes</p>
                <p className="mt-2 text-[14px] font-extrabold text-[#2f7d3a]">Next badge in 30 min</p>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[23px] font-black leading-tight">25 minutes down</p>
              <span className="mt-3 flex items-center gap-3"><span className="block h-3 flex-1 overflow-hidden rounded-full bg-[#dfeadb]"><span className="block h-full w-[62%] rounded-full bg-[#5fae45]" /></span><AchievementBadge metric="focus_minutes" level={5} className="size-[46px]" /></span>
              <p className="text-[13px] font-bold text-[#4d6b5a]">Next badge in 11 min</p>
            </div>
          )}
          <div className="mt-5 flex gap-3">
            <span className={`flex h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl text-[17px] font-black ${WHITE}`}><Coffee size={20} strokeWidth={2.8} />Break</span>
            <span className={`flex h-[54px] flex-[1.2] items-center justify-center rounded-2xl text-[17px] font-black shadow-[0_4px_0_#1f4d2a] ${GREEN}`}>Dive again</span>
          </div>
        </div>
      )}
    </div>
  );
}
