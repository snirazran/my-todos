import { PondLotus } from './PondLotus';
import styles from './PondBloom.module.css';

export function PondBloom({ phase }: {
  phase: 'ready' | 'inhale' | 'exhale' | 'rest' | 'caught';
}) {
  const open = phase === 'inhale' || phase === 'caught';
  return (
    <svg
      viewBox="0 0 300 168"
      aria-hidden="true"
      className={styles.flower}
      data-phase={phase}
      data-expanded={open}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className={styles.ripples}>
        <ellipse cx="150" cy="124" rx="119" ry="29" fill="#8adbd9" opacity=".35" />
        <path d="M42 120Q54 107 91 106M54 135Q79 149 144 148M164 148h8M195 145Q244 143 258 126M251 117l-8-4"
          stroke="#59c4c4" strokeWidth="3" />
      </g>
      <path fill="#92d255" stroke="#25432c" strokeWidth="3.5"
        d="M176 139C109 144 69 133 69 120C69 97 231 97 231 120Q231 130 194 136L164 126Z" />
      <path d="M82 119q4-4 17-6m111 14 7-3" stroke="#eaffaf" strokeWidth="4" />
      <g transform="translate(150 118)">
        <g className={styles.bud}>
          <PondLotus open={open} />
        </g>
        {phase === 'caught' && (
          <path className={styles.heart} stroke="#94324e" strokeWidth="3" fill="#ff7088"
            d="M0-81C-39-104-11-119 0-105C11-119 39-104 0-81Z" />
        )}
      </g>
    </svg>
  );
}
