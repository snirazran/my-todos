import type { CSSProperties } from 'react';
import styles from './FirstPond.module.css';

export function FirstPond({ style }: { style?: CSSProperties }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 select-none lg:right-1/2" style={style}>
      <div className={styles.lily}>
        <img src="/pond/first-lily.webp" width={1200} height={800} alt="" fetchPriority="high" draggable={false} />
        {[0, 1, 2].map((i) => (
          <svg key={i} viewBox="0 0 24 24" className={styles.glint}>
            <path d="M12 0C13.5 9 15 10.5 24 12C15 13.5 13.5 15 12 24C10.5 15 9 13.5 0 12C9 10.5 10.5 9 12 0Z" fill="currentColor" />
          </svg>
        ))}
      </div>
    </div>
  );
}

export function PondWordmark() {
  return (
    <svg role="img" aria-label="Frogress" viewBox="0 0 304 80" className="w-[230px] max-w-[62vw] overflow-visible short:w-[178px] md:w-[290px]">
      <path id="first-pond-arc" d="M 2 70 Q 152 34 302 70" fill="none" />
      <text
        fontSize="61"
        strokeLinejoin="round"
        textAnchor="middle"
        strokeWidth="10"
        stroke="hsl(var(--foreground))"
        className="font-display"
        fill="hsl(var(--foreground))"
      >
        <textPath href="#first-pond-arc" startOffset="50%">Frogress</textPath>
      </text>
      <text fontSize="61" textAnchor="middle" className="font-display fill-[#bbef73] dark:fill-[#195538]" transform="translate(0 -3)">
        <textPath href="#first-pond-arc" startOffset="50%">Frogress</textPath>
      </text>
    </svg>
  );
}
