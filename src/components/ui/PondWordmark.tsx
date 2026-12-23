import { useId } from 'react';

type Props = {
  className?: string;
  plus?: boolean;
};

export function PondWordmark({ className, plus = false }: Props) {
  const arcId = useId();
  return (
    <svg
      role="img"
      aria-label={plus ? 'Frogress Plus' : 'Frogress'}
      viewBox={plus ? '-5 -36 414 121' : '-5 0 326 85'}
      className={className}
      overflow="visible"
    >
      <path id={arcId} d="M -94 103 Q 158 1 410 103" fill="none" />
      <text
        fill="currentColor"
        fontSize="68"
        fontWeight="800"
        textAnchor="middle"
        style={{
          fontFamily:
            '"Arial Rounded MT Bold", "Avenir Next Rounded", ui-rounded, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        <textPath href={`#${arcId}`} startOffset="50%">
          Frogress
        </textPath>
      </text>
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
