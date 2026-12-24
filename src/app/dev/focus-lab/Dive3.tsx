'use client';
import Frog from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import { FlyMark } from '@/components/ui/FlyAmount';
import { AchievementBadge } from '@/components/quests/AchievementBadge';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { CTA_BASE } from '@/components/ui/FocusDisplay';
import { ChevronDown, ChevronsUpDown, Coffee, Pause, SlidersHorizontal, Volume2, X } from 'lucide-react';
import { back, clamp, ease, lerp, out, seg, wavy } from './art';
import { Blades, Bubble, LilyPad, LotusOnPad, PondFish, StemLeaf } from './art2';
import { Catfish, ClamBase, ClamLid, FrogClock, GlowLight, LanternFish, PondFloor, StemSnail, Tadpole, Tongue, Turtle, lickAt, lickLength } from './art3';
import { Picker } from './Picker';

type Zone = { bands: [number, string][]; floor: [string, string]; weed: string; glow?: string };
export const ZONES: Zone[] = [
  { bands: [[0, '#c4f0ed'], [5, '#9be3df'], [11, '#6fcdcd'], [17, '#3a9aa6'], [24, '#2a7c8e'], [36, '#23657c']], floor: ['#1b5468', '#2b7280'], weed: '#14606f' },
  { bands: [[0, '#ffe9b8'], [5, '#f9cf8f'], [11, '#b9cf8c'], [17, '#4f9a80'], [24, '#2f7a70'], [36, '#22605f']], floor: ['#1c4f4a', '#2f7265'], weed: '#1b5a50', glow: '#ffd76a' },
  { bands: [[0, '#ffd3dd'], [5, '#f3b3cf'], [11, '#c79ada'], [17, '#8a77c9'], [24, '#6a5bb0'], [36, '#51458f']], floor: ['#3f3676', '#5a4d99'], weed: '#43397e', glow: '#ffb3d4' },
  { bands: [[0, '#8fa6ea'], [5, '#6a82d6'], [11, '#4a60b8'], [17, '#33479a'], [24, '#26377f'], [36, '#1b2966']], floor: ['#131d4d', '#22316f'], weed: '#1a2660', glow: '#8ff0e0' },
];
const PINK = ['#ff9db1', '#ffd3da', '#8a3350'];
const GOLD = ['#ffd867', '#fff0b5', '#85591a'];
const PRESETS = [5, 15, 25, 45];
const MIN = 25;
const W = 190;
const H = Math.round(W * 1.125);
const R = 114;
const WHITE = 'border border-[#d5e2d1] bg-white shadow-[0_4px_0_#d5e2d1]';
const GREEN = 'bg-[#3f7d3c] text-white';
const GO = 8.3;
const DOWN = GO + 1.2;
const LAND = DOWN + 13.4;
const CLAM = { x: 322, m: MIN + 1.52 };
const LICK = LAND + 1.1;
const RISE = LICK + 1.9;
const TOP = RISE + 2.3;
const FLY1 = TOP + 2.1;
const CARD = FLY1 + 2.2;
export const END = CARD + 2.8;

const tap = (t: number, at: number) => t > at && t < at + 0.22;

export function Dive3({ t, badge = true, zone = 0 }: { t: number; badge?: boolean; zone?: number }) {
  const look = ZONES[zone];
  const pick = lerp(lerp(15, 45, out(seg(t, 5, 5.45))), MIN, ease(seg(t, 6.2, 7.2)));
  const go = ease(seg(t, GO, GO + 1.2));
  const k = lerp(4.4, 92, go);
  const sink = seg(t, DOWN, LAND);
  const down = MIN * lerp(sink * sink * 0.9 + sink * 0.1, 1 - (1 - sink) ** 2, sink);
  const depth = down * (1 - ease(seg(t, RISE, TOP)));
  const under = clamp(depth / 1.6);
  const surface = lerp(334, 380, ease(seg(t, GO, GO + 1)));
  const frogY = lerp(surface, 470, under);
  const cam = depth * k - (frogY - surface);
  const y = (m: number) => surface + m * k - cam;
  const setup = 1 - seg(t, GO - 0.05, GO + 0.3);
  const deep = seg(t, DOWN + 0.3, DOWN + 0.9);
  const hud = seg(t, DOWN + 0.7, DOWN + 1.3) * (1 - seg(t, LAND + 0.1, LAND + 0.6));
  const cx = lerp(243, 224, under);
  const sx = lerp(60, 42, under);
  const size = lerp(0.86, 1, go);
  const bob = Math.sin(t * 1.6) * 3.5 * under;
  const feet = frogY + bob + Math.sin(seg(t, TOP + 0.15, TOP + 0.65) * Math.PI) * 5;
  const puff = seg(t, GO + 0.3, GO + 0.9) * (1 - seg(t, TOP, TOP + 0.12));
  const left = Math.round((MIN - down) * 60);
  const clock = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  const white = zone === 3 ? 1 : clamp((depth - 20.2) / 0.5);
  const hudColor = `color-mix(in srgb, #fff ${Math.round(white * 100)}%, #14432f)`;
  const mouth = { x: cx + 1, y: feet - H * 0.228 };
  const clamY = y(CLAM.m);
  const yawn = badge ? back(seg(t, LAND + 0.15, LAND + 0.8)) * (1 - ease(seg(t, LICK + 0.9, LICK + 1.4))) : 0;
  const pearl = { x: CLAM.x - 2, y: clamY - lerp(12, 34, yawn) };
  const flies = [[96, 176], [142, 212]].map(([fx, fy], i) => ({ x: fx + Math.sin(t * 1.9 + i * 2) * 8, y: fy + Math.cos(t * 2.3 + i) * 6, at: FLY1 + i * 1.1 }));
  const licks = [...(badge ? [{ ...pearl, at: LICK }] : []), ...flies].map((l) => ({ ...l, to: { x: l.x, y: l.y }, end: l.at + lickLength(mouth, l) }));
  const lick = licks.find((l) => t >= l.at && t < l.end);
  const tongue = lick ? lickAt(mouth, lick.to, t - lick.at) : null;
  const eaten = licks.slice(badge ? 1 : 0).filter((l) => t >= l.end).length;
  const badgeLick = badge ? licks[0] : null;
  const grabbed = !!badgeLick && (t >= badgeLick.end || (lick === badgeLick && !!tongue?.hit));
  const settle = badgeLick ? ease(seg(t, badgeLick.end, badgeLick.end + 0.4)) : 0;
  const badgeAt = !grabbed ? pearl : lick === badgeLick && tongue ? tongue.shape.tip : { x: lerp(mouth.x, cx, settle), y: lerp(mouth.y, feet - 8, settle) };
  const card = back(seg(t, CARD, CARD + 0.6));
  const goalY = surface + 50 + pick * 4.4;
  const sheet = out(seg(t, 1.75, 2.2)) * (1 - ease(seg(t, 3.75, 4.1)));
  const chosen = t > 3.35;
  const named = t > 4;
  const arrive = back(seg(t, 0.15, 0.75));
  const hop = Math.sin(seg(t, 4.05, 4.45) * Math.PI);
  const ring = t < 1.4 ? Math.sin(t * 34) * 9 * clamp((1.35 - t) * 2) * seg(t, 0.6, 0.75) : 0;
  const dialMinutes = t < 1.5 ? 15 * out(seg(t, 0.45, 1.2)) : pick;
  const swim = (at: number, dur: number, from: number, to: number, gap = 0, flip = false) => {
    const q = seg(t, at, at + dur);
    const x = lerp(-80 - gap, 470 + gap, q);
    return { x: flip ? 390 - x : x, y: lerp(from, to, q), on: q > 0 && q < 1 };
  };
  const a = swim(DOWN + 0.8, 5.8, 660, 590, 120);
  const b = swim(DOWN + 5, 5, 282, 262, 0, true);
  const c = swim(DOWN + 9.4, 5.4, 262, 236, 110);
  const e = swim(TOP + 0.6, 7, 560, 530);
  const tad = seg(t, DOWN + 3.6, DOWN + 9.6);
  const guest = swim(DOWN + 4.4, 6.6, 650, 620, 60, zone === 2);
  const splash = (from: number, n: number) => Array.from({ length: n }, (_, i) => {
    const q = seg(t, from, from + 0.75);
    if (q <= 0 || q >= 1) return null;
    const angle = -Math.PI * (0.16 + (0.68 * i) / (n - 1));
    return <path key={from + i} transform={`translate(${cx + Math.cos(angle) * 118 * out(q)} ${y(0) + 6 + Math.sin(angle) * 86 * out(q) + 110 * q * q}) scale(${1 - q * 0.7})`} d="M0-10Q9 2 0 7Q-9 2 0-10Z" fill="#c4f0ed" stroke="#2f7f86" strokeWidth="2.5" />;
  });

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#fdfdf6', color: '#14432f' }}>
      <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round" strokeLinejoin="round">
        {look.bands.map(([m, color], i) => <path key={m} d={`${wavy(y(m), t * 1.1 + i, i ? 6 : 3)}V2400H-10Z`} fill={color} />)}
        <g opacity={deep}>
          {[[7.6, 150, 0.16], [15.4, 190, 0.2], [23.4, 200, 0.26]].map(([m, h, o], i) => <Blades key={m} x={352} y={y(m)} h={h} sway={Math.sin(t + i)} opacity={o} />)}
          {look.glow && [[4.6, 356, 9], [8.6, 330, 6], [9.4, 14, 7], [12.6, 358, 11], [16.6, 372, 7], [18.4, 340, 10], [19.6, 90, 7], [22, 366, 8]].map(([m, x, r]) => <GlowLight key={m} x={x} y={y(m)} r={r} t={t} color={look.glow!} />)}
          {(zone ? 5 : 17) < depth && Array.from({ length: 14 }, (_, i) => (
            <circle key={i} cx={20 + ((i * 97) % 360)} cy={y((zone ? 6 : 19) + ((i * 2.7) % (zone ? 20 : 8)))} r={2 + (i % 3)} fill={look.glow ?? '#d6fff2'} opacity={0.35 + 0.35 * Math.sin(t * 2 + i * 1.7)} />
          ))}
          <PondFloor y={y(MIN + 1.45)} t={t} fill={look.floor[0]} top={look.floor[1]} />
          <ClamLid x={CLAM.x} y={clamY} open={Math.max(0, yawn)} />
        </g>
        <g opacity={sheet > 0.99 ? 0 : 1}>
          <path d={`M${sx} ${y(0) + 8}V${y(deep > 0 ? MIN + 1.6 : 60)}`} stroke="#203b26" strokeWidth="12.4" />
          <path d={`M${sx} ${y(0) + 8}V${y(deep > 0 ? MIN + 1.6 : 60)}`} stroke="#6cc0b4" strokeWidth="7" />
          <path d={`M${sx} ${y(0) + 8}V${setup > 0.01 ? Math.max(y(0) + 8, lerp(y(down), goalY, setup)) : Math.max(y(0) + 8, y(down))}`} stroke="#9bdc5f" strokeWidth="7" />
          {(setup > 0.5 ? PRESETS : [5, 10, 15, 20, 25]).map((m, i) => {
            const flip = setup <= 0.5 && i % 2 === 1;
            return <StemLeaf key={m} x={sx + (flip ? -4 : 4)} y={(setup > 0.5 ? surface + 50 + m * 4.4 : y(m)) + 4} flip={flip} on={m <= (setup > 0.5 ? pick : down) + 0.2} />;
          })}
        </g>
        <g opacity={deep}>
          <StemSnail x={sx + 6} y={y(8.1) - (t - DOWN) * 3} t={t} />
          <g>
            {a.on && [0, 1, 2].map((i) => <PondFish key={i} x={a.x - i * 62 + 60} y={a.y + (i % 2) * 40 + Math.sin(t * 2 + i) * 5} s={0.8} wag={Math.sin(t * 8 + i)} />)}
            {!zone && b.on && <PondFish x={b.x} y={b.y + Math.sin(t * 1.7) * 6} s={1.2} flip skin={PINK} wag={Math.sin(t * 6)} />}
            {c.on && [0, 1, 2, 3].map((i) => <PondFish key={i} x={c.x - i * 50 + 60} y={c.y + ((i * 2) % 3) * 20 + Math.sin(t * 2.4 + i) * 4} s={0.66} skin={GOLD} wag={Math.sin(t * 8 + i)} />)}
            {e.on && <PondFish x={e.x} y={e.y + Math.sin(t) * 5} s={0.9} wag={Math.sin(t * 6)} />}
            {zone === 1 && guest.on && <Turtle x={guest.x} y={guest.y} s={1.15} t={t} />}
            {zone === 2 && guest.on && <g transform={`translate(${2 * guest.x} 0) scale(-1 1)`}><Catfish x={guest.x} y={guest.y} s={1.1} t={t} /></g>}
            {zone === 3 && guest.on && <LanternFish x={guest.x} y={guest.y} s={1.1} t={t} />}
          </g>
        </g>
        {under >= 1 && depth > 2 && Array.from({ length: 5 }, (_, i) => {
          const q = (t * 0.3 + i * 0.618) % 1;
          return <circle key={i} cx={cx - 70 + ((i * 53) % 140) + Math.sin(t * 2 + i) * 4} cy={feet - 40 - R * 0.86 - q * 70} r={(3 + (i % 3) * 1.6) * Math.min(1, q * 5)} fill="#eafffb" fillOpacity=".3" stroke="#fff" strokeWidth="2" opacity={q > 0.8 ? (1 - q) * 5 : 1} />;
        })}
        <LotusOnPad x={sx} y={y(0) + 2} open={t > TOP ? lerp(0.04, 1, back(seg(t, TOP + 0.4, TOP + 1.5))) : 0.04} sway={Math.sin(t * 1.3) * 2.5} />
        <LilyPad x={cx} y={feet + 4} s={0.56 * size} />
        <g fill="none" stroke="#fff" strokeWidth="3.6" opacity={(1 - under) * clamp((t - GO) * 2)}>
          <path d={`M${cx - 104} ${y(0) + 32}q46 24 104 24q48 0 90-18M${cx - 60} ${y(0) + 72}h34m10 0h5M${sx - 34} ${y(0) + 25}q14 9 26 11`} />
        </g>
        {splash(DOWN, 5)}{splash(TOP + 0.1, 7)}
      </svg>

      <div className="absolute" style={{ left: cx - W / 2, top: feet - H * 0.8177 + 5, transform: `scale(${size})`, transformOrigin: '50% 81.8%' }}>
        <Frog width={W} height={H} indices={{ skin: 0, hat: 0, body: 0, hand_item: 0 }} visualOffsetY={0} ignoreIdlePause pokeable={false} mouthOpen={licks.some((l) => t > l.at - 0.12 && t < l.end + 0.06)} oversample={1.2} />
      </div>

      {badge && !grabbed && deep > 0 && depth > 14 && (
        <span className="absolute" style={{ left: badgeAt.x - 28, top: badgeAt.y - 28, opacity: clamp(yawn * 4), transform: `scale(${lerp(0.5, 1, clamp(yawn))}) rotate(${Math.sin(t * 1.8) * 5}deg)` }}>
          <AchievementBadge metric="focus_minutes" level={4} className="size-[56px]" />
        </span>
      )}
      <svg viewBox="0 0 390 844" className="pointer-events-none absolute inset-0 h-full w-full" strokeLinecap="round">
        <g opacity={deep}><ClamBase x={CLAM.x} y={clamY} asleep={yawn < 0.1} /></g>
        {!zone && tad > 0 && tad < 1 && Array.from({ length: 5 }, (_, i) => {
          const at = (q: number) => {
            const v = q * 1.5 - i * 0.09;
            if (v < 0.35) return { x: lerp(-60, cx - 138, v / 0.35), y: feet - 34 - (0.35 - v) * 420 };
            if (v < 0.95) { const g = Math.PI * (1 - (v - 0.35) / 0.6); return { x: cx + Math.cos(g) * 138, y: feet - 34 + Math.sin(g) * 138 }; }
            return { x: lerp(cx + 138, 470, (v - 0.95) / 0.35), y: feet - 34 - (v - 0.95) * 420 };
          };
          const p0 = at(tad), p1 = at(tad + 0.006);
          return <Tadpole key={i} x={p0.x} y={p0.y} a={(Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI} s={0.86} wag={Math.sin(t * 13 + i * 1.3)} />;
        })}
        {puff > 0 && <Bubble x={cx} y={feet - 34} r={R * back(puff)} t={t} />}
        {tongue && <Tongue shape={tongue.shape} />}
      </svg>
      {badge && grabbed && (
        <span className="absolute" style={{ left: badgeAt.x - 28, top: badgeAt.y - 28 }}><AchievementBadge metric="focus_minutes" level={4} className="size-[56px]" /></span>
      )}
      {t > TOP - 0.7 && flies.map((f, i) => {
        const own = licks[i + (badge ? 1 : 0)];
        if (t >= own.end - 0.03) return null;
        const caught = lick === own && tongue?.hit;
        const at = caught ? tongue!.shape.tip : { x: f.x, y: f.y - cam };
        return <span key={i} className="absolute" style={{ left: at.x - 23, top: at.y - 23 }}><Fly size={46} interactive={false} alwaysPlay ignoreIdlePause oversample={1.5} /></span>;
      })}

      {setup > 0 && (
        <div className="absolute inset-0" style={{ opacity: setup }}>
          <div className="absolute inset-x-4 top-3 flex justify-between">
            <span className="flex h-11 items-center gap-1.5 rounded-full bg-white px-3 text-[15px] font-extrabold shadow-[0_2px_0_#dfe8db]"><FlyMark size={26} />This week</span>
            <span className="flex gap-2.5">{[Volume2, X].map((Mark, i) => <span key={i} className="grid size-11 place-items-center rounded-full bg-white shadow-[0_2px_0_#dfe8db]"><Mark size={20} strokeWidth={2.8} /></span>)}</span>
          </div>
          <div className={`absolute inset-x-4 top-[98px] flex h-[74px] items-center rounded-[24px] pl-[116px] pr-3 ${WHITE}`} style={{ transform: tap(t, 1.5) ? 'scale(.97)' : undefined }}>
            <span className="min-w-0 flex-1"><span className="block text-[14px] font-bold text-[#4d6b5a]">Focus on</span><span className="block truncate text-[21px] font-black leading-tight">{named ? 'Write the essay' : 'Pick a goal'}</span></span>
            <span className="grid size-10 place-items-center rounded-full bg-[#e3f4d8]"><ChevronDown size={22} strokeWidth={3.4} /></span>
          </div>
          <div className="absolute left-[20px] top-[68px] size-[104px]" style={{ transform: `translateY(${(1 - arrive) * 60 - hop * 16}px) rotate(${ring}deg) scale(${Math.max(0, arrive)}, ${Math.max(0, arrive) * (1 + hop * 0.06)})`, transformOrigin: '50% 90%' }}>
            <FrogClock minutes={dialMinutes} blink={(t > 1.95 && t < 2.1) || (t > 4.4 && t < 4.52) || (t > 7.5 && t < 7.62)} className="size-full" />
          </div>
          <svg viewBox="0 0 390 844" className="absolute inset-0 h-full w-full" strokeLinecap="round">
            <path d={`M${cx} ${surface + 32}V${Math.max(surface + 32, goalY - 50)}`} stroke="#fff" strokeWidth="5" strokeDasharray="1 12" />
            <circle cx={cx} cy={goalY} r="42" fill="#fff" stroke="#203b26" strokeWidth="2.7" />
            <circle cx={cx + 52} cy={goalY} r="19" fill="#3f7d3c" stroke="#fff" strokeWidth="3" />
            {badge && <path d={`M${sx + 38} ${surface + 164}H${112}`} stroke="#fff" strokeWidth="4" strokeDasharray="1 9" />}
          </svg>
          <span className="absolute text-center" style={{ left: cx - 42, width: 84, top: goalY - 26 }}><span className="block text-[34px] font-black leading-[34px] tabular-nums">{Math.round(pick)}</span><span className="block text-[14px] font-extrabold leading-none">min</span></span>
          <ChevronsUpDown size={24} strokeWidth={3.2} color="#fff" className="absolute" style={{ left: cx + 40, top: goalY - 12 }} />
          {badge && (
            <span className="absolute flex w-[90px] flex-col items-center" style={{ left: 97, top: surface + 160 - 30, transform: `scale(${1 + 0.16 * Math.sin(seg(t, 7.1, 7.5) * Math.PI)})` }}>
              <AchievementBadge metric="focus_minutes" level={4} className="size-[58px]" />
              <span className="whitespace-nowrap rounded-full bg-white px-2.5 text-[13px] font-extrabold leading-[22px]">Next badge</span>
            </span>
          )}
          <div className="absolute inset-x-3 bottom-4 rounded-[28px] bg-gradient-to-b from-[#f6fbf2] to-[#dcefd4] p-3.5 pb-5 shadow-[0_4px_0_rgba(20,67,47,.18)]">
            <div className="flex gap-2">
              {PRESETS.map((m) => {
                const on = Math.round(pick) === m;
                return <span key={m} className={`flex h-[60px] flex-1 flex-col items-center justify-center rounded-[18px] ${on ? 'border-2 border-[#3f7d3c] bg-[#c9e8bd] text-[#2c682d]' : 'border border-[#d5e2d1] bg-white shadow-[0_3px_0_#d5e2d1]'}`} style={{ transform: m === 45 && tap(t, 4.85) ? 'translateY(3px)' : undefined }}><span className="text-[21px] font-black leading-none">{m}</span><span className="mt-1 text-[13px] font-extrabold leading-none">min</span></span>;
              })}
              <span className="flex h-[60px] flex-[1.15] flex-col items-center justify-center gap-1 rounded-[18px] border border-[#d5e2d1] bg-white shadow-[0_3px_0_#d5e2d1]"><SlidersHorizontal size={19} strokeWidth={2.8} /><span className="text-[13px] font-extrabold leading-none">Custom</span></span>
            </div>
            <div className={`${CTA_BASE} mt-3.5 !h-[60px] !text-[20px] ${GREEN}`} style={{ boxShadow: tap(t, GO - 0.35) ? 'none' : '0 5px 0 #1f4d2a', transform: tap(t, GO - 0.35) ? 'translateY(5px)' : undefined }}>
              Dive for {Math.round(pick)} min<span className="ml-1 flex h-9 items-center rounded-full bg-white pl-1.5 pr-3 text-[16px] font-black text-[#14432f]"><FlyMark size={26} />+{1 + Math.floor(Math.round(pick) / 15)}</span>
            </div>
          </div>
          {sheet > 0 && <div className="absolute inset-0 bg-[#0d2c22]" style={{ opacity: sheet * 0.45 }} />}
          {sheet > 0 && <div className="absolute inset-x-0 bottom-0 top-[56px]" style={{ transform: `translateY(${(1 - sheet) * 104}%)` }}><Picker chosen={chosen ? 'Write the essay' : ''} pressed={tap(t, 3.2) ? 'Write the essay' : ''} /></div>}
          {[[1.35, 1.75, 330, 135], [3.05, 3.5, 200, 232], [4.65, 5.1, 262, 685], [GO - 0.5, GO - 0.1, 195, 770]].map(([from, to, x, ty]) => t > from && t < to && <span key={from} className="absolute size-11 rounded-full border-[3px] border-white bg-[#14432f]/40" style={{ left: x - 22, top: ty - 22 }} />)}
          {t > 5.85 && t < 7.45 && <span className="absolute size-11 rounded-full border-[3px] border-white bg-[#14432f]/40" style={{ left: cx + 30, top: goalY - 14 }} />}
        </div>
      )}

      {hud > 0 && (
        <div className="absolute inset-0" style={{ opacity: hud, color: hudColor }}>
          <div className="absolute left-[54px] right-0 top-[84px] text-center">
            <p className="text-[18px] font-bold">Write the essay</p>
            <p className="mt-1 text-[82px] font-black leading-none tabular-nums tracking-tight">{clock}</p>
          </div>
          <span className="absolute bottom-[46px] left-1/2 grid size-[60px] -translate-x-1/2 place-items-center rounded-full bg-white/95 text-[#14432f]"><Pause size={24} fill="currentColor" strokeWidth={0} /></span>
        </div>
      )}

      {eaten > 0 && <span className={`absolute right-5 top-[56px] flex h-11 items-center gap-1 rounded-full pl-2 pr-4 text-[19px] font-black ${WHITE}`}><FlyMark size={30} />+{eaten}</span>}
      {card > 0 && (
        <div className="absolute inset-x-4 bottom-[30px] rounded-[28px] bg-white p-5 shadow-[0_5px_0_#7fc4c0]" style={{ transform: `translateY(${(1 - card) * 360}px)` }}>
          <div className="flex items-center gap-4">
            <AchievementBadge metric="focus_minutes" level={4} className="size-[92px]" />
            <div className="min-w-0 flex-1">
              <p className="text-[23px] font-black leading-tight">Jade badge</p>
              <p className="text-[15px] font-bold text-[#4d6b5a]">90 focus minutes</p>
              <p className="mt-2 text-[14px] font-extrabold text-[#2f7d3a]">Next badge in 30 min</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-[18px] bg-[#f2f7ef] px-3 py-2.5"><GoalArt text="Write the essay" /><span className="flex-1 text-[16px] font-extrabold">Write the essay</span><span className="text-[15px] font-bold text-[#4d6b5a]">Finished it?</span></div>
          <div className="mt-4 flex gap-3">
            <span className={`flex h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl text-[17px] font-black ${WHITE}`}><Coffee size={20} strokeWidth={2.8} />Break</span>
            <span className={`flex h-[54px] flex-[1.2] items-center justify-center rounded-2xl text-[17px] font-black shadow-[0_4px_0_#1f4d2a] ${GREEN}`}>Dive again</span>
          </div>
        </div>
      )}
    </div>
  );
}
