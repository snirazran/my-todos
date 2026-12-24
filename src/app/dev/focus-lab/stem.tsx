const INK = '#203b26';

export type LeafSpot = { m: number; y: number; on: boolean; side: 1 | -1; s?: number };

export function LotusStem({ x, top, bottom, lit, leaves, t, bend }: { x: number; top: number; bottom: number; lit: number; leaves: LeafSpot[]; t: number; bend: (y: number) => number }) {
  const from = Math.max(top, -40), to = Math.min(bottom, 900);
  if (to <= from) return null;
  const line = (a: number, b: number) => {
    const n = Math.max(1, Math.ceil((b - a) / 14));
    return Array.from({ length: n + 1 }, (_, i) => { const y = a + ((b - a) * i) / n; return `${i ? 'L' : 'M'}${(x + bend(y)).toFixed(1)} ${y.toFixed(1)}`; }).join('');
  };
  const all = line(from, to);
  const green = lit > from ? line(from, Math.min(lit, to)) : '';
  const shown = leaves.filter((l) => l.y > -70 && l.y < 930);
  const stalk = (side: number, k: number) => `M0 13Q${side * 1.5} 3 ${side * 13} ${-3 + k}`;
  const at = (l: LeafSpot) => `translate(${x + bend(l.y)} ${l.y})`;
  const sway = (l: LeafSpot) => Math.sin(t * 1.5 + l.m * 1.3) * 1.6;
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={all} stroke={INK} strokeWidth="13" />
      {shown.map((l) => <path key={l.m} transform={at(l)} d={stalk(l.side, sway(l))} stroke={INK} strokeWidth="10.4" />)}
      <path d={all} stroke="#5fb3a6" strokeWidth="7.8" />
      {green && <path d={green} stroke="#8fd457" strokeWidth="7.8" />}
      {shown.map((l) => <path key={l.m} transform={at(l)} d={stalk(l.side, sway(l))} stroke={l.on ? '#8fd457' : '#5fb3a6'} strokeWidth="5.2" />)}
      {green && <path d={green} stroke="#d0f58f" strokeWidth="2" transform="translate(-1.8 0)" opacity=".9" />}
      {shown.map((l) => (
        <g key={l.m} transform={`${at(l)} translate(${l.side * 11} ${-2 + sway(l)}) scale(${l.side * (l.s ?? 1)} ${l.s ?? 1}) rotate(${sway(l) * 2})`}>
          <path d="M0 0C2-14 14-23 38-23C38-4 26 9 9 7C4 6 1 4 0 0Z" fill={l.on ? '#a9e35f' : '#7cc7b9'} stroke={INK} strokeWidth="2.6" />
          <path d="M9 6.2C25 7 34-3 36-17C29-9 20-3 3 1C4 4 6 6 9 6.2Z" fill={l.on ? '#7fc74a' : '#63b1a4'} />
          <path d="M1 0Q17-3 30-16" stroke={l.on ? '#4f8f35' : '#3f8a80'} strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}
