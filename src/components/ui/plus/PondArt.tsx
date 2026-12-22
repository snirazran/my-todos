import type { CSSProperties } from 'react';
import styles from './PlusExamples.module.css';

export function WaterLily({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 100" className={className} aria-hidden>
      <ellipse cx="64" cy="81" rx="61" ry="16" fill="none" stroke="#f0fff2" strokeWidth="2.5" opacity=".58" />
      <ellipse cx="64" cy="78" rx="53" ry="14" fill="#184c4e" opacity=".26" />
      <path fill="#498844" d="M9 70a55 15 0 1 1 110 0v5c0 7-17 13-41 14l-16-9-10 9C27 88 9 82 9 75Z" />
      <path fill="#aada5b" d="M9 70a55 15 0 1 1 110 0c0 8-17 14-41 15l-16-9-10 9C27 84 9 78 9 70Z" />
      <path d="M21 66q8-5 21-5" stroke="#dafa87" strokeWidth="4" strokeLinecap="round" fill="none" />
      <ellipse cx="64" cy="70" rx="26" ry="6" fill="#639b39" opacity=".64" />
      <g className={styles.petals}>
        <path fill="#ed6494" d="M64 70Q25 66 18 40q23 0 36 14L64 24l10 30q13-14 36-14-7 26-46 30" />
        <path fill="#ff90b6" d="M62 66Q34 56 34 20q20 6 30 24 10-18 30-24 1 36-28 46" />
        <path fill="#ffd5dc" d="M64 63Q35 42 64 5q29 37 0 58" />
        <ellipse cx="64" cy="50" rx="18" ry="13" fill="#ffb833" />
        <path d="M55 46q8-6 17 0" stroke="#fff39c" strokeLinecap="round" fill="none" strokeWidth="6" />
        <path fill="#ff9db3" d="M64 71Q27 71 18 43q25 0 46 16 21-16 46-16Q101 71 64 71" />
        <path fill="#fff0e8" d="M64 69Q41 58 36 39q16 1 28 15 12-14 28-15-5 19-28 30" />
        <path fill="#ffacc5" d="M64 70Q47 64 64 43q17 21 0 27" />
      </g>
    </svg>
  );
}

export function LilyPadArt() {
  return (
    <svg viewBox="0 0 128 38" aria-hidden>
      <ellipse cx="64" cy="22" rx="61" ry="15" fill="none" stroke="#f0fff2" strokeWidth="2.5" opacity=".58" />
      <path fill="#498844" d="M9 14a55 13 0 1 1 110 0v5c0 7-17 12-41 13l-16-8-10 8C27 31 9 26 9 19Z" />
      <path fill="#aada5b" d="M9 14a55 13 0 1 1 110 0c0 7-17 12-41 13l-16-8-10 8C27 26 9 21 9 14Z" />
      <path d="M21 11q8-4 21-5" stroke="#dafa87" strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Sparkles() {
  return (
    <svg className={styles.glints} viewBox="0 0 100 100" aria-hidden>
      <path d="M15 14q2 10 10 12-9 2-10 12-2-10-10-12 8-2 10-12M79 58q2 13 13 15-11 2-13 15-2-13-12-15 10-2 12-15" fill="#fff9ba" stroke="#ec9c23" strokeWidth="1.6" />
      <path d="M73 1q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10M24 74q1 6 7 7-6 1-7 8-1-7-8-8 7-1 8-7" fill="#fff" />
    </svg>
  );
}

// The particles belong to the pond and disappear with the preview, without
// dispatching a real reward or changing the player's inventory.
export function Splash({ hearts = false }: { hearts?: boolean }) {
  return (
    <div className={styles.splash} aria-hidden>
      {Array.from({ length: hearts ? 9 : 18 }, (_, i) => {
        const a = Math.PI * (1.07 + .86 * (i % 9) / 8);
        const r = i < 9 ? 40 : 31;
        return (
          <i key={i} data-hearts={hearts} style={{
            '--dx': Math.cos(a) * r + 'cqw',
            '--dy': Math.sin(a) * r + 'cqw',
            '--spin': (i % 2 ? 1 : -1) * (hearts ? 25 : 210 + i * 4) + 'deg',
            animationDelay: ((i * 37) % 130) + 'ms',
          } as CSSProperties}>{hearts ? '♥' : i % 3 === 0 ? '✦' : ''}</i>
        );
      })}
    </div>
  );
}
