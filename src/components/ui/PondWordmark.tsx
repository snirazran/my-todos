type Props = {
  className?: string;
  pupilsClassName?: string;
  frogClassName?: string;
  curved?: boolean;
  plus?: boolean;
  outline?: string;
};

export function PondWordmark({ className, pupilsClassName, frogClassName, plus = false, curved = plus, outline }: Props) {
  // Rotate each letter along the same shallow arc, keeping the eyes on the O.
  const arc = (x: number) => {
    if (!curved) return;
    const dx = x - 158;
    return `translate(0 ${dx * dx / 1250}) rotate(${Math.atan(dx / 625) * 180 / Math.PI} ${x} 38)`;
  };
  const letters = (
    <>
      <path transform={arc(21)} d="M8 52V12h27M8 32h21" />
      <path transform={arc(52)} d="M45 52V24m0 14q3-15 15-15" />
      <g transform={arc(135)}>
        <circle cx="135" cy="38" r="15" />
        <path d="M150 24v27c0 19-15 24-28 15" />
      </g>
      <path transform={arc(175)} d="M168 52V24m0 14q3-15 15-15" />
      <path transform={arc(211)} d="M197 37h29c0-18-26-20-29-2-3 17 14 23 27 15" />
      <path transform={arc(253)} d="M265 26c-8-6-24-4-24 4 0 10 25 5 25 15 0 9-16 12-27 4" />
      <path transform={arc(294)} d="M306 26c-8-6-24-4-24 4 0 10 25 5 25 15 0 9-16 12-27 4" />
    </>
  );
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const viewBox = plus ? '-5 -36 414 121' : curved ? '-5 0 326 85' : '0 0 316 77';
  return (
    <svg role="img" aria-label={plus ? 'Frogress Plus' : 'Frogress'} viewBox={viewBox} className={className}>
      {outline && (
        <g stroke={outline} strokeWidth="25" {...line}>
          {letters}
          <g transform={arc(90)}>
            <circle cx="90" cy="38" r="15" />
            <path d="M80 22h20" strokeWidth="34" />
          </g>
        </g>
      )}
      <g stroke="currentColor" strokeWidth="10.5" {...line}>
        {letters}
        <g transform={arc(90)} stroke="currentColor" className={frogClassName}>
          <circle cx="90" cy="38" r="15" />
          <g stroke="none" fill="currentColor">
            <circle cx="80" cy="22" r="10" /><circle cx="100" cy="22" r="10" />
            <circle cx="80" cy="22" r="6" fill="white" />
            <circle cx="80" cy="23" r="3.4" fill="#14382e" className={pupilsClassName} />
            <g data-right-eye="">
              <circle cx="100" cy="22" r="6" fill="white" />
              <circle cx="100" cy="23" r="3.4" fill="#14382e" className={pupilsClassName} />
            </g>
            <path data-wink="" d="M94 24q6-7 12 0" fill="none" stroke="#14382e" strokeWidth="3.5" opacity="0" />
          </g>
        </g>
      </g>
      {plus && (
        <g transform="translate(294 -32) rotate(9)">
          <rect y="5" width="108" height="48" rx="17" fill="#cf8214" />
          <rect width="108" height="48" rx="17" fill="#ffda57" />
          <path d="M8 16Q10 6 22 6h12" fill="none" stroke="#fff1a0" strokeWidth="4" strokeLinecap="round" />
          <g fill="none" stroke="#523309" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 35V14h7a6.5 6.5 0 0 1 0 13h-7" />
            <path d="M38 14v21h12" />
            <path d="M57 14v13a8 8 0 0 0 16 0V14" />
            <path d="M94 16c-5-4-13-2-13 3 0 7 14 3 14 11 0 5-8 7-14 3" />
          </g>
        </g>
      )}
    </svg>
  );
}
