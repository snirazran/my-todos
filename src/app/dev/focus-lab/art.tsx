import { PondLotus } from '@/components/ui/PondLotus';

export const INK = '#203b26';
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const out = (x: number) => 1 - (1 - x) ** 3;
export const back = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2);
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;

export function Lotus({ x, y, s = 1, open, rot = 0 }: { x: number; y: number; s?: number; open: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} style={{ '--bloom-time': '0ms' } as React.CSSProperties}>
      <PondLotus open={open} />
    </g>
  );
}

export function Pad({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) translate(-250 -120)`} strokeLinecap="round" strokeLinejoin="round">
      <g stroke={INK} strokeWidth="4.5">
        <path fill="#65ae47" d="M76 121H424V131C424 148 393 164 345 171L284 150L309 175C202 188 76 163 76 131Z" />
        <path fill="#b1e764" d="M309 165C199 178 76 154 76 121C76 89 167 75 250 75C338 75 424 93 424 121Q424 145 345 161L284 140Z" />
        <path fill="none" strokeWidth="3" d="M345 161v10m-36-6v10" />
      </g>
      <path fill="#87ca50" d="M250 118L117 144L123 147ZM250 118L179 160L190 162ZM250 118L383 148L393 144Z" />
      <ellipse cx="250" cy="127" rx="121" ry="22" fill="#528a30" opacity=".32" />
      <path fill="none" stroke="#efffa8" strokeWidth="6" d="M90 118Q95 110 116 105M97 129l-3-2M354 150Q381 145 396 136" />
    </g>
  );
}

export function SmallPad({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${s})`} fill="#88ce5c" stroke={INK} strokeWidth="3.5" strokeLinejoin="round"
      d="M-13 12C-77 9-68-17-4-16C68-16 76 11 5 13L-3 6Z" />
  );
}

export function Fish({ x, y, s = 1, flip = false, a = '#ffb25c', b = '#ffd9a0', wag = 0, ink = '#17404a' }: { x: number; y: number; s?: number; flip?: boolean; a?: string; b?: string; wag?: number; ink?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} stroke={ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
      <path fill={a} transform={`translate(-26 0) scale(${1 - 0.3 * Math.abs(wag)} 1)`} d="M4 0Q-10-20-24-17Q-18-5-20 0Q-18 7-24 18Q-9 19 4 0Z" />
      <path fill={a} d="M-6-15Q2-30 16-24Q14-17 10-13Z" />
      <path fill={a} d="M-30 0Q-14-20 10-19Q34-17 38 1Q32 18 8 19Q-14 18-30 0Z" />
      <path fill={b} stroke="none" d="M-22 4Q0 9 36 3Q29 16 8 17Q-10 16-22 4Z" />
      <path fill="none" d="M10-10Q4 0 10 10" />
      <circle cx="24" cy="-4" r="3.6" fill={ink} stroke="none" />
      <circle cx="25.2" cy="-5.4" r="1.3" fill="#fff" stroke="none" />
      <path fill={a} d={`M-2 5Q-14 ${10 + wag * 5}-12 ${17 + wag * 4}Q0 17 6 8Z`} />
    </g>
  );
}

export function Snail({ x, y, s = 1, ink = '#3a2a4a' }: { x: number; y: number; s?: number; ink?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={ink} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
      <path fill="#ffe2b8" d="M-34 16Q-16 8 12 9Q22 8 22-6Q23-19 34-18Q45-16 43-2Q41 17 20 18H-30Q-38 19-34 16Z" />
      <path fill="none" d="M31-18Q30-28 25-31M39-17Q42-27 47-29" />
      <circle cx="25" cy="-32" r="2.6" fill={ink} /><circle cx="47" cy="-30" r="2.6" fill={ink} />
      <path fill="#b79af2" d="M-29 9Q-33-26-5-29Q21-28 17 9Z" />
      <path fill="#dccbff" stroke="none" d="M-21-8Q-17-24-5-25Q-13-19-14-7Z" />
      <path fill="none" d="M-19 8Q-20-14-4-15Q9-13 7 0Q4 8-4 5Q-9 1-4-4" />
      <circle cx="35" cy="-7" r="2.4" fill={ink} stroke="none" />
      <path fill="none" strokeWidth="2.6" d="M32 1Q36 4 39 0" />
      <ellipse cx="29" cy="0" rx="3" ry="2" fill="#ff9d9d" stroke="none" />
    </g>
  );
}

export function Clam({ x, y, s = 1, open = 0, ink = '#4a2440' }: { x: number; y: number; s?: number; open?: number; ink?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={ink} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <g transform={`rotate(${-52 * open} -38 0)`}>
        <path fill="#ff9fb8" d="M-42 0Q-46-26-24-32Q-14-44 0-40Q16-46 26-32Q46-26 42 0Z" />
        <path fill="none" stroke="#ffd0db" d="M-18-6Q-20-22-14-30M0-6V-33M18-6Q20-22 15-30" />
      </g>
      <path fill="#e9718f" d="M-44 0H44Q46 20 24 23Q0 30-24 23Q-46 20-44 0Z" />
      <path fill="none" stroke="#ffb4c5" d="M-16 7Q-15 15-11 18M2 7V20M19 7Q18 15 14 18" />
    </g>
  );
}

export function Weed({ x, y, h, sway = 0, c = '#2f9a86', ink = '#14495a' }: { x: number; y: number; h: number; sway?: number; c?: string; ink?: string }) {
  const k = sway * 14;
  return (
    <g transform={`translate(${x} ${y})`} fill={c} stroke={ink} strokeWidth="3.2" strokeLinejoin="round">
      <path d={`M-20 0Q${-34 + k} ${-h * 0.4} ${-22 + k} ${-h * 0.72}Q${-6 + k * 0.6} ${-h * 0.4}-6 0Z`} />
      <path d={`M8 0Q${26 + k} ${-h * 0.34} ${26 + k * 1.2} ${-h * 0.62}Q${4 + k * 0.7} ${-h * 0.36}-4 0Z`} />
      <path d={`M-10 0Q${-16 + k} ${-h * 0.5} ${2 + k * 1.4} ${-h}Q${16 + k} ${-h * 0.45} 10 0Z`} />
    </g>
  );
}

export function Leaf({ x, y, flip = false, on = true, s = 1 }: { x: number; y: number; flip?: boolean; on?: boolean; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} stroke={on ? INK : '#2a6f78'} strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round">
      <path fill={on ? '#a1db64' : '#5fb5a4'} d="M0 0Q8-22 32-17Q28 5 0 0Z" />
      <path fill="none" strokeWidth="2.4" d="M3-2Q13-11 23-13" />
    </g>
  );
}

export function Bubbles({ t, x, y, n = 6, spread = 60, rise = 300 }: { t: number; x: number; y: number; n?: number; spread?: number; rise?: number }) {
  return (
    <g fill="#ffffff" fillOpacity=".22" stroke="#fff" strokeOpacity=".75" strokeWidth="2.2">
      {Array.from({ length: n }, (_, i) => {
        const p = (t * 0.22 + i * 0.618) % 1;
        const r = 3 + ((i * 7) % 5) * 1.5;
        return <circle key={i} cx={x + Math.sin(i * 2.4) * spread + Math.sin(t * 2 + i) * 5} cy={y - p * rise} r={r * Math.min(1, p * 6)} opacity={p > 0.85 ? (1 - p) / 0.15 : 1} />;
      })}
    </g>
  );
}

export function wavy(y: number, phase: number, amp = 6, w = 390) {
  let d = `M-10 ${y}`;
  for (let x = -10; x <= w + 10; x += 40) d += `Q${x + 20} ${y + (Math.round((x + 10) / 40) % 2 ? amp : -amp) * Math.cos(phase)} ${x + 40} ${y}`;
  return d;
}
