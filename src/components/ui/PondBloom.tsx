import { useId, type CSSProperties } from 'react';
import styles from './PondBloom.module.css';

export function PondBloom({ phase }: {
  phase: 'ready' | 'inhale' | 'exhale' | 'rest' | 'caught';
}) {
  const id = useId().replace(/:/g, '');
  const fill = (color: string) => `url(#${id}-${color})`;
  const layers = [
    { count: 10, size: 1, turn: 0, tone: 'rose' },
    { count: 10, size: .81, turn: 18, tone: 'peach' },
    { count: 8, size: .57, turn: 0, tone: 'cream' },
  ];
  return (
    <svg
      viewBox="0 0 300 168"
      aria-hidden="true"
      className={styles.flower}
      data-phase={phase}
      fill="none"
    >
      <defs>
        {[
          ['rose', '#fff0d2', '#ff928c', '#ed4e7c'],
          ['peach', '#ffde78', '#ffb285', '#ff738f'],
          ['cream', '#ffaf36', '#ffe694', '#fff8dc'],
          ['leaf', '#47884a', '#90c847', '#d7ed64'],
        ].map(([key, base, middle, tip]) => (
          <linearGradient key={key} id={id + '-' + key} x1="0" x2="0" y1="1" y2="0">
            <stop stopColor={base} />
            <stop offset=".6" stopColor={middle} />
            <stop offset="1" stopColor={tip} />
          </linearGradient>
        ))}
        <radialGradient id={id + '-sun'}>
          <stop stopColor="#ffe580" stopOpacity=".7" />
          <stop offset="1" stopColor="#ffe580" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform="translate(150 84)">
        <ellipse rx="143" ry="84" fill={fill('sun')} />
        <g className={styles.ripples} strokeLinecap="round">
          {[0, 1, 2].map(i => (
            <ellipse
              key={i} rx={83 + i * 24} ry={35 + i * 9}
              stroke="#49b8a5" strokeWidth={2.5 - i * .5} opacity={.5 - i * .12}
              strokeDasharray="55 8 20 12 80 11"
            />
          ))}
          {[-1, 1].map(side => (
            <g key={side} transform={`scale(${side} 1) translate(78 10) rotate(${side * 15 - 24})`}>
              <path d="M2 12C-18 5-25-16-12-31 7-51 32-41 32-41S39-13 22 3C17 8 10 11 2 12Z" fill={fill('leaf')} />
              <path d="M1 11Q8-10 28-36" stroke="#fffac2" strokeWidth="2" opacity=".58" />
              <circle cx="17" cy="-8" r="4" fill="#ebffd7" opacity=".75" />
              <circle cx="16" cy="-9" r="1.7" fill="white" />
            </g>
          ))}
        </g>
        {layers.map(({ count, size, turn, tone }, layer) => (
          <g key={tone} transform={`rotate(${turn}) scale(${size})`}>
            <g className={styles.petals} data-layer={layer}>
              {Array.from({ length: count }, (_, i) => (
                <g key={i} transform={`rotate(${i * 360 / count})`}>
                  <path d="M0 2C-30-20-23-51 0-76 23-51 30-20 0 2Z"
                    fill={fill(tone)} stroke="#fff4de" strokeOpacity=".78" strokeWidth="1.4" />
                  <path d="M0-72Q-19-45-9-26Q-12-45 0-72Z" fill="white" opacity=".45" />
                  <path d="M0-67Q17-34 0-4Q5-33 0-67Z" fill="#db4256" opacity=".12" />
                </g>
              ))}
            </g>
          </g>
        ))}
        <circle r="21" fill="#ffb42d" stroke="#fff6cc" strokeWidth="3" />
        <circle r="16" fill="#ffcf4e" />
        <path d="M0 12C-3 9-15 2-12-6-10-12-3-12 0-7 3-12 10-12 12-6 15 2 3 9 0 12Z" fill="#fffaf0" />
        {[[-95,-32,1],[89,-47,.85],[108,18,.65],[-76,47,.55],[66,60,.42],[-117,1,.45]].map(([x,y,scale], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${scale})`}>
            <path className={styles.glint} style={{ '--i': i } as CSSProperties}
              d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12" fill="#ffb320" />
          </g>
        ))}
      </g>
    </svg>
  );
}
