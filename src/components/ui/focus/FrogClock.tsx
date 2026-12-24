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
