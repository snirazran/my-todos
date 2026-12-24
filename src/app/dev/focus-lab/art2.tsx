import { PondLotus } from '@/components/ui/PondLotus';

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

export function Blades({ x, y, h, sway, opacity = 0.3 }: { x: number; y: number; h: number; sway: number; opacity?: number }) {
  const k = sway * 9;
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke="#14606f" opacity={opacity} strokeLinecap="round">
      <path strokeWidth="17" d={`M-20 0Q${-32} ${-h * 0.35} ${-22 + k} ${-h * 0.66}`} />
      <path strokeWidth="19" d={`M0 0Q${8} ${-h * 0.5} ${-2 + k * 1.3} ${-h}`} />
      <path strokeWidth="16" d={`M20 0Q${34} ${-h * 0.3} ${25 + k} ${-h * 0.5}`} />
    </g>
  );
}

export function StemLeaf({ x, y, on, flip = false }: { x: number; y: number; on: boolean; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`} stroke={on ? INK : '#1f6a72'} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <path fill={on ? '#b1e764' : '#6cc0b4'} d="M0 0Q8-20 32-16Q29 6 0 0Z" />
      <path fill="none" strokeWidth="2" d="M4-2Q14-9 22-11" />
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
