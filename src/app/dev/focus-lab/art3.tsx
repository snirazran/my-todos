import { aimControl, bowSideFor, lightSide, tongueFrame, tongueShape, tongueTiming, TONGUE_EDGE, TONGUE_EDGE_WIDTH, TONGUE_GLOSS, type Pt } from '@/lib/tongueMotion';

const INK = '#203b26';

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
      <defs><linearGradient id="lab-tongue" x1="0" x2="1"><stop stopColor="#ff6b6b" /><stop offset="1" stopColor="#f43f5e" /></linearGradient></defs>
      <path d={shape.body} fill="url(#lab-tongue)" stroke={TONGUE_EDGE} strokeWidth={TONGUE_EDGE_WIDTH} />
      <path d={shape.gloss} fill="none" stroke={TONGUE_GLOSS} strokeWidth={shape.glossWidth} />
    </g>
  );
}

export function FrogClock({ minutes, blink = false, className }: { minutes: number; blink?: boolean; className?: string }) {
  const a = ((minutes * 6 - 90) * Math.PI) / 180;
  const at = (r: number) => `${68.5 + Math.cos(a) * r} ${76 + Math.sin(a) * r}`;
  return (
    <svg viewBox="12 4 113 124" className={className} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <g fill="#86bc4f" stroke="#1f621c" strokeWidth="5">
        <path d="M63 34V22H73V34Z" /><rect x="54" y="11" width="28" height="12" rx="6" />
        <circle cx="40" cy="40" r="17" /><circle cx="97" cy="40" r="17" /><circle cx="68.5" cy="75" r="47" />
      </g>
      <circle cx="42" cy="43" r="13" fill="#86bc4f" /><circle cx="95" cy="43" r="13" fill="#86bc4f" />
      {blink ? <path d="M33 41q7 6 14 0M90 41q7 6 14 0" fill="none" stroke="#1f621c" strokeWidth="4.5" /> : <>
        <circle cx="40" cy="40" r="7.5" fill="#1f621c" /><circle cx="97" cy="40" r="7.5" fill="#1f621c" />
        <circle cx="42.5" cy="37" r="2.6" fill="#fff" /><circle cx="99.5" cy="37" r="2.6" fill="#fff" />
      </>}
      <circle cx="68.5" cy="76" r="32" fill="#fff" stroke="#1f621c" strokeWidth="4.5" />
      {minutes > 0.2 && <path d={`M68.5 76V48.500A27.5 27.5 0 ${minutes > 30 ? 1 : 0} 1 ${at(27.5)}Z`} fill="#b9e58c" />}
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30} 68.5 76)`} d={`M68.5 51.500v${i % 3 ? 1 : 4}`} stroke="#1f621c" strokeWidth={i % 3 ? 2 : 3.2} />)}
      <path d={`M68.5 76L${at(19)}`} stroke="#1f621c" strokeWidth="5" /><circle cx="68.5" cy="76" r="5" fill="#1f621c" />
      <ellipse cx="31" cy="66" rx="5" ry="3.5" fill="#f4a3a3" opacity=".9" /><ellipse cx="106" cy="66" rx="5" ry="3.5" fill="#f4a3a3" opacity=".9" />
    </svg>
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

export function PondFloor({ y, t, fill = '#1b5468', top = '#2b7280' }: { y: number; t: number; fill?: string; top?: string }) {
  return (
    <g transform={`translate(0 ${y})`}>
      {[[14, 70], [118, 40], [262, 34], [380, 92]].map(([x, h]) => <path key={x} transform={`translate(${x} 14)`} d={`M-10 0Q-18 ${-h * 0.5} ${-10 + Math.sin(t + x) * 4} ${-h * 0.7}M2 0Q8 ${-h * 0.5} ${2 + Math.sin(t + x) * 6} ${-h}M13 0Q20 ${-h * 0.4} ${15 + Math.sin(t + x) * 4} ${-h * 0.55}`} fill="none" stroke="#43a08e" strokeWidth="8" strokeLinecap="round" />)}
      <path d="M-10 12Q60-8 140 8T290 6T400 2V900H-10Z" fill={top} />
      <path d="M-10 46Q80 26 180 44T400 34V900H-10Z" fill={fill} />
      <g stroke="#143f50" strokeWidth="2.5" fill="#7fb6b8">
        <path d="M150 20q3-18 21-17q17 1 18 17Z" /><path d="M182 21q2-10 12-10q11 0 12 10Z" fill="#a7cfc9" /><path d="M66 24q2-12 14-12q12 1 13 12Z" fill="#a7cfc9" />
      </g>
    </g>
  );
}
