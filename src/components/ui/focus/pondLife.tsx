import { PondLotus } from '@/components/ui/PondLotus';
import { aimControl, bowSideFor, lightSide, tongueFrame, tongueShape, tongueTiming, TONGUE_EDGE, TONGUE_EDGE_WIDTH, TONGUE_GLOSS, type Pt } from '@/lib/tongueMotion';

const INK = '#203b26';

export function LilyPad({ x, y, s, px = 2.7, plain = false }: { x: number; y: number; s: number; px?: number; plain?: boolean }) {
  const w = px / s;
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) translate(-250 -120)`} strokeLinecap="round" strokeLinejoin="round">
      <g stroke={INK} strokeWidth={w}>
        <path fill="#65ae47" d="M76 121H424V131C424 148 393 164 345 171L284 150L309 175C202 188 76 163 76 131Z" />
        <path fill="#b1e764" d="M309 165C199 178 76 154 76 121C76 89 167 75 250 75C338 75 424 93 424 121Q424 145 345 161L284 140Z" />
      </g>
      <path fill="#87ca50" d="M250 118L117 144L123 147ZM250 118L179 160L190 162ZM250 118L383 148L393 144Z" />
      {!plain && <ellipse cx="250" cy="127" rx="121" ry="22" fill="#528a30" opacity=".32" />}
      <path fill="none" stroke="#efffa8" strokeWidth={(px * 1.1) / s} d={plain ? 'M96 114Q108 104 134 98' : 'M90 118Q95 110 116 105M97 129l-3-2M354 150Q381 145 396 136'} />
      {!plain && [[112, 135, 1], [128, 143, 0.56], [394, 122, 0.9]].map(([dx, dy, ds]) => (
        <g key={dx} transform={`translate(${dx} ${dy}) scale(${ds})`}>
          <ellipse cx="1" cy="3" rx="10" ry="5" fill="#659d3f" />
          <path fill="#adf4e8" stroke="#316357" strokeWidth="2.5" d="M-9 0C-9-11 9-11 9 0C9 8-9 8-9 0Z" />
          <circle cx="-3" cy="-3" r="3" fill="white" />
        </g>
      ))}
    </g>
  );
}

export function LotusOnPad({ x, y, open, sway }: { x: number; y: number; open: number; sway: number }) {
  return (
    <g>
      <LilyPad x={x} y={y} s={0.29} px={2.5} plain />
      <g transform={`translate(${x} ${y + 1}) rotate(${sway}) scale(.86)`} style={{ '--bloom-time': '0ms' } as React.CSSProperties}>
        <PondLotus open={open} />
      </g>
    </g>
  );
}

export function PondFish({ x, y, s = 1, flip = false, skin = ['#ffb765', '#ffd9a3', '#7a431c'], wag = 0 }: { x: number; y: number; s?: number; flip?: boolean; skin?: string[]; wag?: number }) {
  const [body, belly, ink] = skin;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} stroke={ink} strokeWidth={2.5 / s} strokeLinejoin="round" strokeLinecap="round">
      <path fill={body} transform={`translate(-23 1) scale(${1 - 0.35 * Math.abs(wag)} 1)`} d="M5 0Q-4-17-17-15Q-21-13-18-6Q-15 0-18 6Q-21 14-17 16Q-4 17 5 0Z" />
      <path fill={body} d="M-8-15Q0-27 13-23Q12-17 8-13Z" />
      <path fill={body} d="M-27 1Q-14-18 8-18Q32-17 33 1Q31 18 8 18Q-13 18-27 1Z" />
      <path fill={belly} stroke="none" d="M-19 7Q4 12 31 6Q26 16 8 16Q-9 16-19 7Z" />
      <ellipse cx="19" cy="-3" rx="4.2" ry="4.9" fill="#0b0b0b" stroke="none" />
      <circle cx="20.6" cy="-5" r="1.5" fill="#fff" stroke="none" />
      <ellipse cx="13" cy="5" rx="4" ry="2.6" fill="#ff9c9c" stroke="none" />
      <path fill={body} d={`M0 6Q-9 ${9 + wag * 4}-8 ${15 + wag * 4}Q1 15 6 8Z`} />
    </g>
  );
}

export function Blades({ x, y, h, sway, color, opacity = 0.3 }: { x: number; y: number; h: number; sway: number; color: string; opacity?: number }) {
  const k = sway * 9;
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke={color} opacity={opacity} strokeLinecap="round">
      <path strokeWidth="17" d={`M-20 0Q${-32} ${-h * 0.35} ${-22 + k} ${-h * 0.66}`} />
      <path strokeWidth="19" d={`M0 0Q${8} ${-h * 0.5} ${-2 + k * 1.3} ${-h}`} />
      <path strokeWidth="16" d={`M20 0Q${34} ${-h * 0.3} ${25 + k} ${-h * 0.5}`} />
    </g>
  );
}

export function Bubble({ x, y, r, t }: { x: number; y: number; r: number; t: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${1 + 0.01 * Math.sin(t * 2.4)} ${1 - 0.01 * Math.sin(t * 2.4)})`} fill="none" strokeLinecap="round">
      <circle r={r} fill="#eafffb" fillOpacity=".16" stroke="#1d5c66" strokeWidth="2.7" />
      <path d={`M${-r * 0.8} ${-r * 0.36}A${r * 0.877} ${r * 0.877} 0 0 1 ${-r * 0.47} ${-r * 0.74}`} stroke="#fff" strokeWidth="8" />
      <circle cx={-r * 0.86} cy={-r * 0.14} r="4" fill="#fff" />
    </g>
  );
}

export type LeafSpot = { m: number; y: number; on: boolean; side: 1 | -1; s?: number; grow?: number };

export function LotusStem({ x, top, bottom, lit, leaves, t, bend, height }: { height: number; x: number; top: number; bottom: number; lit: number; leaves: LeafSpot[]; t: number; bend: (y: number) => number }) {
  const from = Math.max(top, -40), to = Math.min(bottom, height + 60);
  if (to <= from) return null;
  const line = (a: number, b: number) => {
    const n = Math.max(1, Math.ceil((b - a) / 14));
    return Array.from({ length: n + 1 }, (_, i) => { const y = a + ((b - a) * i) / n; return `${i ? 'L' : 'M'}${(x + bend(y)).toFixed(1)} ${y.toFixed(1)}`; }).join('');
  };
  const all = line(from, to);
  const green = lit > from ? line(from, Math.min(lit, to)) : '';
  const shown = leaves.filter((l) => l.y > -70 && l.y < height + 90);
  const stalk = (side: number, k: number) => `M0 13Q${side * 1.5} 3 ${side * 13} ${-3 + k}`;
  const at = (l: LeafSpot) => `translate(${x + bend(l.y)} ${l.y}) scale(${l.grow ?? 1})`;
  const sway = (l: LeafSpot) => Math.sin(t * 1.5 + l.m * 1.3) * 1.6;
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={all} stroke={INK} strokeWidth="13" />
      {shown.map((l) => <path key={`${l.m}:${l.side}`} transform={at(l)} d={stalk(l.side, sway(l))} stroke={INK} strokeWidth="10.4" />)}
      <path d={all} stroke="#5fb3a6" strokeWidth="7.8" />
      {green && <path d={green} stroke="#8fd457" strokeWidth="7.8" />}
      {shown.map((l) => <path key={`${l.m}:${l.side}`} transform={at(l)} d={stalk(l.side, sway(l))} stroke={l.on ? '#8fd457' : '#5fb3a6'} strokeWidth="5.2" />)}
      {green && <path d={green} stroke="#d0f58f" strokeWidth="2" transform="translate(-1.8 0)" opacity=".9" />}
      {shown.map((l) => (
        <g key={`${l.m}:${l.side}`} transform={`${at(l)} translate(${l.side * 11} ${-2 + sway(l)}) scale(${l.side * (l.s ?? 1)} ${l.s ?? 1}) rotate(${sway(l) * 2})`}>
          <path d="M0 0C2-14 14-23 38-23C38-4 26 9 9 7C4 6 1 4 0 0Z" fill={l.on ? '#a9e35f' : '#7cc7b9'} stroke={INK} strokeWidth="2.6" />
          <path d="M9 6.2C25 7 34-3 36-17C29-9 20-3 3 1C4 4 6 6 9 6.2Z" fill={l.on ? '#7fc74a' : '#63b1a4'} />
          <path d="M1 0Q17-3 30-16" stroke={l.on ? '#4f8f35' : '#3f8a80'} strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}

export function lickLength(from: Pt, to: Pt) {
  return tongueTiming(Math.hypot(to.x - from.x, to.y - from.y)).total / 1000;
}

export function lickAt(from: Pt, to: Pt, since: number) {
  const phase = tongueTiming(Math.hypot(to.x - from.x, to.y - from.y));
  const v = Math.min(1, Math.max(0, (since * 1000) / phase.total));
  const frame = tongueFrame(v, phase, { follow: true });
  const shape = tongueShape(from, aimControl(from, to, bowSideFor(from, to)), to, frame.reach, { ...frame, side: lightSide(from, to) });
  return { shape, hit: v >= phase.hitAt, done: v >= 1 };
}

export function Tongue({ shape }: { shape: ReturnType<typeof tongueShape> }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs><linearGradient id="dive-tongue" x1="0" x2="1"><stop stopColor="#ff6b6b" /><stop offset="1" stopColor="#f43f5e" /></linearGradient></defs>
      <path d={shape.body} fill="url(#dive-tongue)" stroke={TONGUE_EDGE} strokeWidth={TONGUE_EDGE_WIDTH} />
      <path d={shape.gloss} fill="none" stroke={TONGUE_GLOSS} strokeWidth={shape.glossWidth} />
    </g>
  );
}

function Face({ x, y, s = 1, gap = 12 }: { x: number; y: number; s?: number; gap?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke="none">
      {[-gap / 2, gap / 2].map((ex) => <g key={ex}><ellipse cx={ex} rx="3.6" ry="4.3" fill="#0b0b0b" /><circle cx={ex + 1.2} cy="-1.7" r="1.3" fill="#fff" /></g>)}
      <path d="M-2.6 5.200q2.6 2.6 5.2 0" fill="none" stroke="#0b0b0b" strokeWidth="1.7" />
    </g>
  );
}

export function StemSnail({ x, y, t }: { x: number; y: number; t: number }) {
  const w = Math.sin(t * 2.2);
  return (
    <g transform={`translate(${x} ${y}) rotate(-90) scale(.82 -.82)`} stroke="#4a3560" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path fill="none" d={`M35-14Q${36 + w * 2}-26 ${31 + w * 3}-31M42-12Q${46 + w * 2}-23 ${51 + w * 3}-26`} />
      <path fill="#ffe2b8" d={`M${-36 - w * 2} 0Q-18-8 10-6Q20-8 24-15Q34-24 44-15Q50-4 38 0Z`} />
      <path fill="#b79af2" d="M-26-5Q-34-38-5-41Q24-39 17-5Q-5 0-26-5Z" />
      <path fill="#dccbff" stroke="none" d="M-20-17Q-19-34-6-37Q-13-28-13-15Z" />
      <path fill="none" d="M-17-9Q-19-28-4-29Q9-27 7-15Q4-7-4-10Q-9-14-4-18" />
      <circle cx="37" cy="-11" r="2.8" fill="#0b0b0b" stroke="none" /><ellipse cx="32" cy="-5" rx="3" ry="2" fill="#ff9c9c" stroke="none" />
    </g>
  );
}

export function ClamLid({ x, y, open, s = 1 }: { x: number; y: number; open: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${-s} ${s})`} stroke="#7a2f4d" strokeWidth={2.7 / s} strokeLinejoin="round" strokeLinecap="round">
      <g transform={`rotate(${-68 * open} -38 -2)`}>
        <path fill="#ffa9bf" d="M-43 0Q-48-24-26-31Q-14-44 0-40Q15-45 26-31Q47-25 43 0Z" />
        {open > 0.05 && <path fill="#ffe3ea" stroke="none" d={`M-36-3Q-34-${16 * open + 3} 0-${18 * open + 3}Q34-${16 * open + 3} 36-3Z`} />}
        <path fill="none" stroke="#ffd6e0" d="M-18-15Q-19-24-14-31M0-15V-33M18-15Q19-24 14-31" />
      </g>
    </g>
  );
}

export function ClamBase({ x, y, s = 1, asleep = false }: { x: number; y: number; s?: number; asleep?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke="#7a2f4d" strokeWidth={2.7 / s} strokeLinejoin="round" strokeLinecap="round">
      <path fill="#ee7f9c" d="M-44-3Q0 6 44-3Q48 20 25 24Q0 31-25 24Q-48 20-44-3Z" />
      {asleep ? <path fill="none" stroke="#0b0b0b" d="M-14 10q4 4 8 0M6 10q4 4 8 0" /> : <Face x={0} y={11} s={1.05} gap={20} />}
      <ellipse cx="-20" cy="15" rx="4" ry="2.6" fill="#ffc0cd" stroke="none" /><ellipse cx="20" cy="15" rx="4" ry="2.6" fill="#ffc0cd" stroke="none" />
    </g>
  );
}

export function Tadpole({ x, y, a = 0, s = 1, wag }: { x: number; y: number; a?: number; s?: number; wag: number }) {
  const flip = Math.cos((a * Math.PI) / 180) < 0 ? -1 : 1;
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s} ${s * flip})`} stroke={INK} strokeWidth={2.4 / s} strokeLinejoin="round" strokeLinecap="round">
      <path fill="#7cc653" d={`M-8-6Q-20-5-30 ${wag * 8}Q-40 ${wag * 13}-46 ${wag * 5}Q-38 ${wag * 9 + 8}-28 ${wag * 9 + 6}Q-18 8-8 7Z`} />
      <ellipse rx="15" ry="12.5" fill="#92d86b" />
      <circle cx="5" cy="-3" r="3.2" fill="#0b0b0b" stroke="none" /><circle cx="6.2" cy="-4.4" r="1.1" fill="#fff" stroke="none" />
      <ellipse cx="2" cy="4" rx="2.6" ry="1.7" fill="#ff9c9c" stroke="none" />
    </g>
  );
}

export function Turtle({ x, y, s = 1, t }: { x: number; y: number; s?: number; t: number }) {
  const f = Math.sin(t * 2.4) * 14;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke="#274a3c" strokeWidth={2.7 / s} strokeLinejoin="round" strokeLinecap="round">
      <path fill="#a5d6a0" transform={`rotate(${f} -34 14)`} d="M-30 10Q-52 14-60 30Q-42 36-24 20Z" />
      <path fill="#a5d6a0" d="M48 2Q56-22 78-20Q96-16 93 2Q88 18 66 15Q54 14 48 2Z" />
      <path fill="#a5d6a0" d="M-52 6l-16 4 12 7Z" />
      <path fill="#f3dfa8" d="M-54 8Q0 34 56 8Q50 26 0 27Q-46 26-54 8Z" />
      <path fill="#5f9f74" d="M-58 10Q-54-42 0-44Q54-42 60 10Q0 24-58 10Z" />
      <path fill="#86c08f" stroke="none" d="M-42-8Q-32-34-6-37Q-24-22-28-6Z" />
      <path fill="none" stroke="#3f7a58" d="M-20-38Q-12-14-18 14M20-38Q12-14 18 14M-54-8Q0 4 55-8" />
      <path fill="#a5d6a0" transform={`rotate(${-f} 28 14)`} d="M18 12Q22 40 6 52Q38 50 44 12Z" />
      <circle cx="80" cy="-6" r="4" fill="#0b0b0b" stroke="none" /><circle cx="81.5" cy="-7.6" r="1.4" fill="#fff" stroke="none" />
      <ellipse cx="73" cy="2" rx="4" ry="2.6" fill="#ff9c9c" stroke="none" /><path fill="none" strokeWidth="2" d="M85 3q3 2 5-1" />
    </g>
  );
}

export function Catfish({ x, y, s = 1, t }: { x: number; y: number; s?: number; t: number }) {
  const w = Math.sin(t * 1.8);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke="#4b3166" strokeWidth={2.7 / s} strokeLinejoin="round" strokeLinecap="round">
      <path fill="#b59be0" d={`M-62 0Q-88 ${-24 + w * 8}-102 ${-20 + w * 10}Q-92 ${w * 8}-102 ${22 + w * 10}Q-84 ${22 + w * 6}-62 6Z`} />
      <path fill="#b59be0" d="M-16-32Q-4-56 22-50Q18-40 20-32Z" />
      <path fill="#cbb5f0" d="M-70 2Q-40-38 18-38Q78-36 80 4Q74 38 16 38Q-42 36-70 2Z" />
      <path fill="#efe4ff" stroke="none" d="M-52 14Q10 26 76 12Q66 35 16 35Q-34 33-52 14Z" />
      <path fill="none" d={`M70 10Q92 ${16 + w * 5} 100 ${4 + w * 7}M66 16Q82 ${32 + w * 5} 98 ${30 + w * 7}`} />
      <path fill="none" stroke="#0b0b0b" d="M38-8q7 6 14 0" /><ellipse cx="42" cy="6" rx="6" ry="3.6" fill="#ff9c9c" stroke="none" />
      <path fill="none" d="M58 12q8 5 15 0" />
      <path fill="#b59be0" d={`M4 14Q-14 ${24 + w * 5}-12 ${38 + w * 5}Q8 34 16 20Z`} />
    </g>
  );
}

export function LanternFish({ x, y, s = 1, t }: { x: number; y: number; s?: number; t: number }) {
  const w = Math.sin(t * 3);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke="#141d44" strokeWidth={2.7 / s} strokeLinejoin="round" strokeLinecap="round">
      <circle cx="62" cy={-44 + w * 2} r="40" fill="#fff0a0" opacity=".16" stroke="none" /><circle cx="62" cy={-44 + w * 2} r="22" fill="#fff0a0" opacity=".3" stroke="none" />
      <path fill="none" stroke="#6f86e0" d={`M14-32Q26-66 58 ${-50 + w * 2}`} />
      <circle cx="62" cy={-44 + w * 2} r="9" fill="#fff3ab" stroke="#c79a2e" />
      <path fill="#6f86e0" d={`M-36 0Q-58 ${-18 + w * 5}-68 ${-12 + w * 6}Q-60 ${w * 4}-68 ${16 + w * 6}Q-56 20-36 6Z`} />
      <path fill="#8ea4f5" d="M-42 2Q-26-36 14-35Q52-31 52 4Q48 36 10 36Q-26 34-42 2Z" />
      <path fill="#d8e0ff" stroke="none" d="M-28 14Q10 26 49 13Q42 33 10 33Q-16 32-28 14Z" />
      <Face x={30} y={-6} s={1.5} gap={14} />
      <ellipse cx="12" cy="4" rx="5" ry="3" fill="#ff9ec0" stroke="none" /><ellipse cx="46" cy="4" rx="4" ry="3" fill="#ff9ec0" stroke="none" />
      <path fill="#6f86e0" d={`M-2 12Q-16 ${20 + w * 5}-14 ${32 + w * 5}Q4 28 8 17Z`} />
    </g>
  );
}

export function GlowLight({ x, y, r, t, color }: { x: number; y: number; r: number; t: number; color: string }) {
  return (
    <g transform={`translate(${x + Math.sin(t * 0.9 + y * 0.01) * 5} ${y})`} fill={color}>
      <circle r={r * 2.6} opacity=".18" /><circle r={r * 1.7} opacity=".25" />
      <circle r={r} stroke="#fff" strokeOpacity=".75" strokeWidth="2.5" />
    </g>
  );
}

export function PondFloor({ y, width, height, t, fill, top }: { y: number; width: number; height: number; t: number; fill: string; top: string }) {
  if (y > height + 80) return null;
  const tiles = Array.from({ length: Math.ceil((width + 20) / 380) }, (_, i) => i * 380 - 10);
  return (
    <g transform={`translate(0 ${y})`}>
      {tiles.map((x0) => [[24, 70], [128, 40], [272, 34], [372, 92]].map(([x, h]) => <path key={x0 + x} transform={`translate(${x0 + x} 14)`} d={`M-10 0Q-18 ${-h * 0.5} ${-10 + Math.sin(t + x) * 4} ${-h * 0.7}M2 0Q8 ${-h * 0.5} ${2 + Math.sin(t + x) * 6} ${-h}M13 0Q20 ${-h * 0.4} ${15 + Math.sin(t + x) * 4} ${-h * 0.55}`} fill="none" stroke="#43a08e" strokeWidth="8" strokeLinecap="round" />))}
      <path d={`${tiles.map((x) => `${x < 0 ? 'M' : 'L'}${x} 10Q${x + 70}-6 ${x + 150} 7T${x + 300} 5T${x + 380} 10`).join('')}V${height}H-10Z`} fill={top} />
      <path d={`${tiles.map((x) => `${x < 0 ? 'M' : 'L'}${x} 42Q${x + 90} 26 ${x + 190} 43T${x + 380} 42`).join('')}V${height}H-10Z`} fill={fill} />
      <g stroke="#143f50" strokeWidth="2.5" fill="#7fb6b8">
        {tiles.map((x) => <g key={x} transform={`translate(${x + 10} 0)`}><path d="M150 20q3-18 21-17q17 1 18 17Z" /><path d="M182 21q2-10 12-10q11 0 12 10Z" fill="#a7cfc9" /><path d="M66 24q2-12 14-12q12 1 13 12Z" fill="#a7cfc9" /></g>)}
      </g>
    </g>
  );
}
